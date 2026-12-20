
begin;
alter table public.bulusma_katilimlari
    add column revizyon integer not null
    default 1
    check (revizyon > 0);
-- 1. YONETICI BASVURU LISTESI

create function public.bulusma_basvurulari_listele(
    hedef uuid
)
returns table (
    id uuid,
    bulusma_id uuid,
    kullanici_id uuid,
    persona_id uuid,
    persona_adi text,
    persona_durumu text,
    oyuncu_rolu text,
    basvuru_durumu text,
    katilim_durumu text,
    basvuru_at timestamptz,
    degerlendiren_id uuid,
    degerlendirme_at timestamptz,
    ilk_gecis_tamamlandi boolean,
    revizyon integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin

    -- Kimlik ve yonetici yetkisi.

    if auth.uid() is null
        or public.is_admin() is not true
    then
        raise exception using
            errcode = '42501',
            message = 'yonetici_yetkisi_gerekli';
    end if;

    -- Bulusma mevcut olmali.

    if not exists (
        select 1
        from public.bulusmalar b
        where b.id = hedef
    ) then
        raise exception using
            errcode = 'P0002',
            message = 'bulusma_bulunamadi';
    end if;

    return query

    select
        bk.id,
        bk.bulusma_id,
        bk.kullanici_id,
        bk.persona_id,
        k.karakter_adi::text,
        k.durum::text,
        p.rol::text,
        bk.basvuru_durumu,
        bk.katilim_durumu,
        bk.basvuru_at,
        bk.degerlendiren_id,
        bk.degerlendirme_at,
        bk.ilk_gecis_tamamlandi,
        bk.revizyon

    from public.bulusma_katilimlari bk

    join public.profiles p
        on p.id = bk.kullanici_id

    left join public.karakterler k
        on k.id = bk.persona_id
        and k.kullanici_id = bk.kullanici_id

    where bk.bulusma_id = hedef

    order by
        case bk.basvuru_durumu
            when 'beklemede' then 1
            when 'yedek' then 2
            when 'kabul_edildi' then 3
            when 'reddedildi' then 4
            when 'geri_cekildi' then 5
            else 6
        end,
        bk.basvuru_at asc,
        bk.id;

end;
$$;

revoke all on function
    public.bulusma_basvurulari_listele(uuid)
    from public, anon, authenticated;

grant execute on function
    public.bulusma_basvurulari_listele(uuid)
    to authenticated;

-- 2. BASVURU REVIZYON KORUMASI

create function public.bulusma_katilim_revizyon_artir()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin

    new.revizyon := old.revizyon + 1;

    return new;

end;
$$;

revoke all on function
    public.bulusma_katilim_revizyon_artir()
    from public, anon, authenticated;

create trigger bulusma_katilim_revizyon_trigger
before update on public.bulusma_katilimlari
for each row
execute function
    public.bulusma_katilim_revizyon_artir();

-- 2B. KABUL UYGUNLUGU

create function public.bulusma_kabul_uygunlugu(
    hedef uuid,
    oyuncu uuid,
    bagli_persona uuid
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
    etkinlik public.bulusmalar%rowtype;
    oyuncu_rolu text;
    persona_onayli boolean := false;
begin

    -- Cagiran fonksiyon bulusmayi kilitlemis olmali.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef;

    if not found then
        return 'bulusma_bulunamadi';
    end if;

    -- Oyuncunun guncel rolu.

    select p.rol::text
    into oyuncu_rolu
    from public.profiles p
    where p.id = oyuncu
    for share;

    if not found then
        return 'oyuncu_bulunamadi';
    end if;

    -- Guncel gorunurluk kosullari.

    if not (
        etkinlik.gizlilik_seviyesi = 'herkese_acik'

        or (
            etkinlik.gizlilik_seviyesi =
                'oyun_arkadasi'
            and oyuncu_rolu in (
                'oyun_arkadasi',
                'kabileli'
            )
        )

        or (
            etkinlik.gizlilik_seviyesi = 'kabileli'
            and oyuncu_rolu = 'kabileli'
        )
    ) then
        return 'bulusma_erisim_disinda';
    end if;

    -- Kabileli olma kosulu.

    if etkinlik.katilim_kosulu = 'kabileli'
        and oyuncu_rolu <> 'kabileli'
    then
        return 'kabileli_gerekli';
    end if;

    -- Ilk Gecis uygunlugu.

    if etkinlik.katilim_kosulu = 'ilk_gecis'
    then

        if oyuncu_rolu = 'kabileli' then
            return 'ilk_gecis_gerekmiyor';
        end if;

        if exists (
            select 1
            from public.bulusma_katilimlari bk
            where bk.kullanici_id = oyuncu
            and bk.ilk_gecis_tamamlandi
        ) then
            return 'ilk_gecis_tamamlanmis';
        end if;

    end if;

    -- Onceki Gecis dogrulamasi.
    -- E.2.7 tamamlanana kadar guvenli kapali.

    if etkinlik.katilim_kosulu = 'gecis_yapmis'
        and oyuncu_rolu <> 'kabileli'
    then
        return 'gecis_dogrulamasi_bekleniyor';
    end if;

    -- Basvuruya bagli personanin guncel durumu.

    if bagli_persona is not null then

        perform 1
        from public.karakterler k
        where k.id = bagli_persona
        and k.kullanici_id = oyuncu
        and k.durum = 'tamamlandi'
        for share;

        persona_onayli := found;

    end if;

    -- Ruh Gecidi icin onayli persona zorunlu.

    if etkinlik.ruh_gecidi_planli
        or etkinlik.katilim_kosulu = 'ilk_gecis'
    then

        if not persona_onayli then
            return 'persona_gerekli';
        end if;

    end if;

    return 'uygun';

end;
$$;

revoke all on function
    public.bulusma_kabul_uygunlugu(
        uuid, uuid, uuid
    )
    from public, anon, authenticated;

-- 3. BASVURU DEGERLENDIRME

create function public.bulusma_basvuru_degerlendir(
    hedef uuid,
    basvuru uuid,
    beklenen integer,
    yeni_durum text
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    kimlik uuid := auth.uid();
    etkinlik public.bulusmalar%rowtype;
    kayit public.bulusma_katilimlari%rowtype;
    kabul_sayisi bigint;
    yeni_revizyon integer;
    kabul_uygunlugu text;
begin

    -- Yonetici yetkisi.

    if kimlik is null
        or public.is_admin() is not true
    then
        raise exception using
            errcode = '42501',
            message = 'yonetici_yetkisi_gerekli';
    end if;

    -- Parametre kontrolleri.

    if beklenen is null or beklenen < 1 then
        raise exception using
            errcode = '22023',
            message = 'gecersiz_revizyon';
    end if;

    if yeni_durum is null
        or yeni_durum not in (
            'kabul_edildi',
            'yedek',
            'reddedildi'
        )
    then
        raise exception using
            errcode = '22023',
            message = 'gecersiz_basvuru_durumu';
    end if;

    -- Once bulusmayi kilitle.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'bulusma_bulunamadi';
    end if;

    -- Yonetici yetkisini kilit altinda dogrula.

    perform 1
    from public.profiles p
    where p.id = kimlik
    and p.is_admin is true
    for share;

    if not found then
        raise exception using
            errcode = '42501',
            message = 'yonetici_yetkisi_gerekli';
    end if;

    -- Ardindan ilgili basvuruyu kilitle.

    select bk.*
    into kayit
    from public.bulusma_katilimlari bk
    where bk.id = basvuru
    and bk.bulusma_id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'basvuru_bulunamadi';
    end if;

    -- Eski ekran korumasi.

    if kayit.revizyon <> beklenen then
        raise exception using
            errcode = 'PT409',
            message = 'revizyon_cakismasi';
    end if;

    -- Yalnizca baslamamis bulusmalar.

    if etkinlik.durum <> 'yayinlandi'
        or etkinlik.baslangic_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'degerlendirme_kapali';
    end if;

    -- Katilim gecmisi degistirilemez.

    if kayit.katilim_durumu <> 'bekleniyor'
        or kayit.ilk_gecis_tamamlandi
    then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_kaydi_kilitli';
    end if;

    -- Nihai durumlar korunur.

    if kayit.basvuru_durumu not in (
        'beklemede',
        'kabul_edildi',
        'yedek'
    ) then
        raise exception using
            errcode = 'PT409',
            message = 'basvuru_durumu_kilitli';
    end if;

    -- Kabul aninda guncel uygunlugu dogrula.

    if yeni_durum = 'kabul_edildi' then

        kabul_uygunlugu :=
            public.bulusma_kabul_uygunlugu(
                hedef,
                kayit.kullanici_id,
                kayit.persona_id
            );

        if kabul_uygunlugu is distinct from 'uygun'
        then
            raise exception using
                errcode = 'PT409',
                message = kabul_uygunlugu;
        end if;

    end if;

    -- Degisiklik yoksa yeni revizyon olusturma.

    if kayit.basvuru_durumu = yeni_durum then
        return kayit.revizyon;
    end if;

    -- Kontenjan korumasi.

    if yeni_durum = 'kabul_edildi'
        and etkinlik.kapasite is not null
    then

        select count(*)
        into kabul_sayisi
        from public.bulusma_katilimlari bk
        where bk.bulusma_id = hedef
        and bk.basvuru_durumu = 'kabul_edildi'
        and bk.id <> kayit.id;

        if kabul_sayisi >= etkinlik.kapasite then
            raise exception using
                errcode = 'PT409',
                message = 'kontenjan_dolu';
        end if;

    end if;

    -- Son zaman kontrolu.

    if etkinlik.baslangic_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'degerlendirme_kapali';
    end if;

    -- Degerlendirmeyi kaydet.

    update public.bulusma_katilimlari bk
    set
        basvuru_durumu = yeni_durum,
        degerlendiren_id = kimlik,
        degerlendirme_at = clock_timestamp()
    where bk.id = kayit.id
    returning bk.revizyon into yeni_revizyon;

    return yeni_revizyon;

end;
$$;

revoke all on function
    public.bulusma_basvuru_degerlendir(
        uuid, uuid, integer, text
    )
    from public, anon, authenticated;

grant execute on function
    public.bulusma_basvuru_degerlendir(
        uuid, uuid, integer, text
    )
    to authenticated;

-- 4. BASVURU OZETI VE KONTENJAN

create function public.bulusma_basvuru_ozeti(
    hedef uuid
)
returns table (
    bulusma_id uuid,
    kapasite integer,
    toplam_basvuru bigint,
    aktif_basvuru bigint,
    bekleyen bigint,
    kabul_edilen bigint,
    yedek bigint,
    reddedilen bigint,
    geri_cekilen bigint,
    bos_kontenjan bigint,
    kontenjan_dolu boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    etkinlik public.bulusmalar%rowtype;
begin

    -- Yonetici yetkisi.

    if auth.uid() is null
        or public.is_admin() is not true
    then
        raise exception using
            errcode = '42501',
            message = 'yonetici_yetkisi_gerekli';
    end if;

    -- Bulusma kontrolu.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'bulusma_bulunamadi';
    end if;

    return query

    with sayilar as (

        select

            count(*) as toplam,

            count(*) filter (
                where bk.basvuru_durumu in (
                    'beklemede',
                    'kabul_edildi',
                    'yedek'
                )
            ) as aktif,

            count(*) filter (
                where bk.basvuru_durumu =
                    'beklemede'
            ) as bekleyen_sayisi,

            count(*) filter (
                where bk.basvuru_durumu =
                    'kabul_edildi'
            ) as kabul_sayisi,

            count(*) filter (
                where bk.basvuru_durumu =
                    'yedek'
            ) as yedek_sayisi,

            count(*) filter (
                where bk.basvuru_durumu =
                    'reddedildi'
            ) as ret_sayisi,

            count(*) filter (
                where bk.basvuru_durumu =
                    'geri_cekildi'
            ) as cekilen_sayisi

        from public.bulusma_katilimlari bk

        where bk.bulusma_id = hedef

    )

    select

        etkinlik.id,
        etkinlik.kapasite,

        s.toplam,
        s.aktif,
        s.bekleyen_sayisi,
        s.kabul_sayisi,
        s.yedek_sayisi,
        s.ret_sayisi,
        s.cekilen_sayisi,

        case
            when etkinlik.kapasite is null
                then null::bigint
            else greatest(
                etkinlik.kapasite::bigint
                    - s.kabul_sayisi,
                0::bigint
            )
        end,

        case
            when etkinlik.kapasite is null
                then false
            else
                s.kabul_sayisi >= etkinlik.kapasite
        end

    from sayilar s;

end;
$$;

revoke all on function
    public.bulusma_basvuru_ozeti(uuid)
    from public, anon, authenticated;

grant execute on function
    public.bulusma_basvuru_ozeti(uuid)
    to authenticated;
commit;