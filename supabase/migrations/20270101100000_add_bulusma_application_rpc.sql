begin;

create function public.bulusma_basvuru_uygunlugu(
    hedef uuid
)
returns text
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
    kimlik uuid := auth.uid();
    oyuncu_rolu text;
    etkinlik public.bulusmalar%rowtype;
    onayli_persona boolean;
begin
    select coalesce(p.rol::text, 'ziyaretci')
    into oyuncu_rolu
    from public.profiles p
    where p.id = kimlik;

    oyuncu_rolu := coalesce(
        oyuncu_rolu, 'ziyaretci'
    );

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef
    and b.durum in (
        'yayinlandi',
        'gerceklesiyor',
        'tamamlandi',
        'iptal'
    )
    and (
        b.gizlilik_seviyesi = 'herkese_acik'
        or (
            b.gizlilik_seviyesi = 'oyun_arkadasi'
            and oyuncu_rolu in (
                'oyun_arkadasi', 'kabileli'
            )
        )
        or (
            b.gizlilik_seviyesi = 'kabileli'
            and oyuncu_rolu = 'kabileli'
        )
    );

    if not found then
        return 'bulusma_erisim_disinda';
    end if;

    if etkinlik.durum <> 'yayinlandi'
        or etkinlik.baslangic_at <= now()
    then
        return 'basvuru_kapali';
    end if;

    if kimlik is null then
        return 'oturum_gerekli';
    end if;

    if not exists (
        select 1
        from public.profiles p
        where p.id = kimlik
    ) then
        return 'oturum_gerekli';
    end if;

    if exists (
        select 1
        from public.bulusma_katilimlari bk
        where bk.bulusma_id = hedef
        and bk.kullanici_id = kimlik
    ) then
        return 'mevcut_basvuru';
    end if;

    if etkinlik.basvuru_baslangic_at > now() then
        return 'basvuru_baslamadi';
    end if;

    if etkinlik.basvuru_bitis_at <= now() then
        return 'basvuru_kapali';
    end if;

    if etkinlik.katilim_kosulu = 'kabileli'
        and oyuncu_rolu <> 'kabileli'
    then
        return 'kabileli_gerekli';
    end if;

    if etkinlik.katilim_kosulu = 'ilk_gecis' then

        if oyuncu_rolu = 'kabileli' then
            return 'ilk_gecis_gerekmiyor';
        end if;

        if exists (
            select 1
            from public.bulusma_katilimlari bk
            where bk.kullanici_id = kimlik
            and bk.ilk_gecis_tamamlandi
        ) then
            return 'ilk_gecis_tamamlanmis';
        end if;

    end if;

    -- E.2.7 tamamlanana kadar kapali.

    if etkinlik.katilim_kosulu = 'gecis_yapmis'
        and oyuncu_rolu <> 'kabileli'
    then
        return 'gecis_dogrulamasi_bekleniyor';
    end if;

    select exists (
        select 1
        from public.karakterler k
        where k.kullanici_id = kimlik
        and k.durum = 'tamamlandi'
    )
    into onayli_persona;

    if (
        etkinlik.ruh_gecidi_planli
        or etkinlik.katilim_kosulu = 'ilk_gecis'
    )
        and not onayli_persona
    then
        return 'persona_gerekli';
    end if;

    return 'uygun';
end;
$$;

revoke all on function
    public.bulusma_basvuru_uygunlugu(uuid)
    from public, anon, authenticated;


-- 2. BASVURU OLUSTURMA

create function public.bulusma_basvur(
    hedef uuid
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    kimlik uuid := auth.uid();
    uygunluk text;
    secilen_persona uuid;
    yeni_basvuru uuid;
    etkinlik public.bulusmalar%rowtype;
begin

    if kimlik is null then
        raise exception using
            errcode = '42501',
            message = 'oturum_gerekli';
    end if;

    -- Gorunurluk ve ilk uygunluk kontrolu.

    uygunluk :=
        public.bulusma_basvuru_uygunlugu(hedef);

    if uygunluk is distinct from 'uygun' then
        raise exception using
            errcode = 'PT409',
            message = uygunluk;
    end if;

    -- Bulusma bazinda islem kilidi.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'bulusma_erisim_disinda';
    end if;

    -- Hesap ve persona durumunu islem boyunca koru.

    perform 1
    from public.profiles p
    where p.id = kimlik
    for share;

    if not found then
        raise exception using
            errcode = '42501',
            message = 'oturum_gerekli';
    end if;

    select k.id
    into secilen_persona
    from public.karakterler k
    where k.kullanici_id = kimlik
    and k.durum = 'tamamlandi'
    for share;

    -- Kilitler alindiktan sonra yeniden kontrol.

    uygunluk :=
        public.bulusma_basvuru_uygunlugu(hedef);

    if uygunluk is distinct from 'uygun' then
        raise exception using
            errcode = 'PT409',
            message = uygunluk;
    end if;

    -- Kilit beklerken basvuru suresi dolmus olabilir.

    if etkinlik.baslangic_at <= clock_timestamp()
        or etkinlik.basvuru_bitis_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'basvuru_kapali';
    end if;

    if (
        etkinlik.ruh_gecidi_planli
        or etkinlik.katilim_kosulu = 'ilk_gecis'
    )
        and secilen_persona is null
    then
        raise exception using
            errcode = 'PT409',
            message = 'persona_gerekli';
    end if;

    -- Basvuru her zaman beklemede baslar.

    insert into public.bulusma_katilimlari (
        bulusma_id,
        kullanici_id,
        persona_id,
        basvuru_durumu,
        katilim_durumu,
        ilk_gecis_tamamlandi,
        basvuru_at
    )
    values (
        hedef,
        kimlik,
        secilen_persona,
        'beklemede',
        'bekleniyor',
        false,
        clock_timestamp()
    )
    on conflict (bulusma_id, kullanici_id)
    do nothing
    returning id into yeni_basvuru;

    if yeni_basvuru is null then
        raise exception using
            errcode = 'PT409',
            message = 'mevcut_basvuru';
    end if;

    return yeni_basvuru;

end;
$$;

revoke all on function
    public.bulusma_basvur(uuid)
    from public, anon, authenticated;

grant execute on function
    public.bulusma_basvur(uuid)
    to authenticated;

-- 3. BASVURUYU GERI CEKME

create function public.bulusma_basvuru_geri_cek(
    hedef uuid
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    kimlik uuid := auth.uid();
    etkinlik public.bulusmalar%rowtype;
    basvuru public.bulusma_katilimlari%rowtype;
begin

    if kimlik is null then
        raise exception using
            errcode = '42501',
            message = 'oturum_gerekli';
    end if;

    -- Yalnizca kendi basvurusu uzerinde islem.

    if not exists (
        select 1
        from public.bulusma_katilimlari bk
        where bk.bulusma_id = hedef
        and bk.kullanici_id = kimlik
    ) then
        raise exception using
            errcode = 'P0002',
            message = 'basvuru_bulunamadi';
    end if;

    -- Ortak kilitleme sirasi: once bulusma.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'basvuru_bulunamadi';
    end if;

    -- Ardindan katilim kaydi.

    select bk.*
    into basvuru
    from public.bulusma_katilimlari bk
    where bk.bulusma_id = hedef
    and bk.kullanici_id = kimlik
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'basvuru_bulunamadi';
    end if;

    -- Tekrarlanan geri cekme guvenli.

    if basvuru.basvuru_durumu = 'geri_cekildi' then
        return true;
    end if;

    -- Yalnizca baslamamis bulusmalar.

    if etkinlik.durum <> 'yayinlandi'
        or etkinlik.baslangic_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'geri_cekme_kapali';
    end if;

    -- Katilim gecmisi korunur.

    if basvuru.katilim_durumu <> 'bekleniyor'
        or basvuru.ilk_gecis_tamamlandi
    then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_kaydi_kilitli';
    end if;

    if basvuru.basvuru_durumu not in (
        'beklemede',
        'kabul_edildi',
        'yedek'
    ) then
        raise exception using
            errcode = 'PT409',
            message = 'geri_cekme_uygun_degil';
    end if;

    update public.bulusma_katilimlari
    set basvuru_durumu = 'geri_cekildi'
    where id = basvuru.id
    and kullanici_id = kimlik;

    return true;

end;
$$;

revoke all on function
    public.bulusma_basvuru_geri_cek(uuid)
    from public, anon, authenticated;

grant execute on function
    public.bulusma_basvuru_geri_cek(uuid)
    to authenticated;

-- 4. KESIF SISTEMI ENTEGRASYONU

create or replace function public.bulusma_listele()
returns table (
    id uuid,
    baslik text,
    aciklama text,
    tur text,
    ortam text,
    mekan_aciklamasi text,
    baslangic_at timestamptz,
    bitis_at timestamptz,
    basvuru_baslangic_at timestamptz,
    basvuru_bitis_at timestamptz,
    kapasite integer,
    ruh_gecidi_planli boolean,
    katilim_kosulu text,
    gizlilik_seviyesi text,
    durum text,
    gorsel_url text,
    kendi_basvuru_durumu text,
    kendi_katilim_durumu text,
    basvuru_uygunluk_durumu text
)
language sql
stable
security definer
set search_path = ''
as $$
    with kimlik as (
        select
            auth.uid() as kullanici_id,
            coalesce(
                (
                    select p.rol::text
                    from public.profiles p
                    where p.id = auth.uid()
                ),
                'ziyaretci'
            ) as rol
    )

    select
        b.id,
        b.baslik,
        b.aciklama,
        b.tur,
        b.ortam,
        b.mekan_aciklamasi,
        b.baslangic_at,
        b.bitis_at,
        b.basvuru_baslangic_at,
        b.basvuru_bitis_at,
        b.kapasite,
        b.ruh_gecidi_planli,
        b.katilim_kosulu,
        b.gizlilik_seviyesi,
        b.durum,
        b.gorsel_url,
        bk.basvuru_durumu,
        bk.katilim_durumu,
        public.bulusma_basvuru_uygunlugu(b.id)

    from public.bulusmalar b

    cross join kimlik k

    left join public.bulusma_katilimlari bk
        on bk.bulusma_id = b.id
        and bk.kullanici_id = k.kullanici_id

    where b.durum in (
        'yayinlandi',
        'gerceklesiyor',
        'tamamlandi',
        'iptal'
    )

    and (
        b.gizlilik_seviyesi = 'herkese_acik'

        or (
            b.gizlilik_seviyesi = 'oyun_arkadasi'
            and k.rol in (
                'oyun_arkadasi',
                'kabileli'
            )
        )

        or (
            b.gizlilik_seviyesi = 'kabileli'
            and k.rol = 'kabileli'
        )
    )

    order by b.baslangic_at asc, b.id;

$$;

revoke all on function
    public.bulusma_listele()
    from public, anon, authenticated;

grant execute on function
    public.bulusma_listele()
    to anon, authenticated;

commit;
