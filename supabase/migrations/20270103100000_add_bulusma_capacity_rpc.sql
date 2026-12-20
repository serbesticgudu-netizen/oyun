begin;

-- Ortak doluluk: kabul edilenler ve gorevliler, benzersiz kisi.
create function public.bulusma_doluluk(hedef uuid, haric uuid)
returns bigint
language sql stable security invoker set search_path = ''
as $$
    select count(*) from (
        select bk.kullanici_id from public.bulusma_katilimlari bk
        where bk.bulusma_id = hedef and bk.basvuru_durumu = 'kabul_edildi'
        union
        select g.kullanici_id from public.bulusma_kabilelileri g
        where g.bulusma_id = hedef
    ) kisiler
    where kisiler.kullanici_id is distinct from haric;
$$;
revoke all on function public.bulusma_doluluk(uuid, uuid) from public, anon, authenticated;

create or replace function public.bulusma_basvuru_degerlendir(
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

    if current_setting('transaction_isolation') <> 'read committed' then
        raise exception using errcode = '0A000', message = 'read_committed_gerekli';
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

        kabul_sayisi := public.bulusma_doluluk(hedef, kayit.kullanici_id);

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

create or replace function public.bulusma_basvuru_ozeti(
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
                    - public.bulusma_doluluk(hedef, null),
                0::bigint
            )
        end,

        case
            when etkinlik.kapasite is null
                then false
            else
                public.bulusma_doluluk(hedef, null) >= etkinlik.kapasite
        end

    from sayilar s;

end;
$$;

-- Yayinlanmis, baslamamis bulusmanin kapasitesini degistir.
create function public.bulusma_kapasite_guncelle(hedef uuid, beklenen integer, yeni_kapasite integer)
returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
    kimlik uuid := auth.uid();
    etkinlik public.bulusmalar%rowtype;
    yeni_revizyon integer;
begin
    if kimlik is null or public.is_admin() is not true then
        raise exception using errcode = '42501', message = 'yonetici_yetkisi_gerekli';
    end if;
    if current_setting('transaction_isolation') <> 'read committed' then
        raise exception using errcode = '0A000', message = 'read_committed_gerekli';
    end if;
    if beklenen is null or beklenen < 1 or yeni_kapasite <= 0 then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    select b.* into etkinlik from public.bulusmalar b where b.id = hedef for update;
    if not found then
        raise exception using errcode = 'P0002', message = 'bulusma_bulunamadi';
    end if;
    perform 1 from public.profiles p where p.id = kimlik and p.is_admin is true for share;
    if not found then
        raise exception using errcode = '42501', message = 'yonetici_yetkisi_gerekli';
    end if;
    if etkinlik.revizyon <> beklenen then
        raise exception using errcode = 'PT409', message = 'revizyon_cakismasi';
    end if;
    if etkinlik.durum <> 'yayinlandi' or etkinlik.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'kapasite_duzenleme_kapali';
    end if;
    if yeni_kapasite is not null and yeni_kapasite < public.bulusma_doluluk(hedef, null) then
        raise exception using errcode = 'PT409', message = 'kapasite_dolulugun_altinda';
    end if;
    if etkinlik.kapasite is not distinct from yeni_kapasite then
        return etkinlik.revizyon;
    end if;
    if etkinlik.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'kapasite_duzenleme_kapali';
    end if;
    update public.bulusmalar b set kapasite = yeni_kapasite, revizyon = b.revizyon + 1, updated_at = clock_timestamp()
    where b.id = hedef returning b.revizyon into yeni_revizyon;
    return yeni_revizyon;
end;
$$;
revoke all on function public.bulusma_kapasite_guncelle(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.bulusma_kapasite_guncelle(uuid, integer, integer) to authenticated;
commit;
