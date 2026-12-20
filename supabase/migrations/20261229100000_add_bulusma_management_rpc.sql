
begin;

-- 1. ESZAMANLI DUZENLEME KORUMASI

alter table public.bulusmalar
    add column revizyon integer not null default 1
    check (revizyon > 0);

-- 2. BULUSMA OLUSTUR

create function public.bulusma_olustur(
    yeni_baslik text,
    yeni_tur text,
    yeni_ortam text,
    yeni_baslangic_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    yeni_id uuid;
begin
    if auth.uid() is null
       or not coalesce(public.is_admin(), false) then
        raise exception 'Yetkisiz islem'
            using errcode = '42501';
    end if;

    insert into public.bulusmalar (
        baslik,
        tur,
        ortam,
        baslangic_at,
        ruh_gecidi_planli,
        katilim_kosulu,
        gizlilik_seviyesi,
        sorumlu_id
    )
    values (
        btrim(yeni_baslik),
        yeni_tur,
        yeni_ortam,
        yeni_baslangic_at,
        yeni_tur in ('ilk_gecis', 'oyun'),
        case yeni_tur
            when 'ilk_gecis' then 'ilk_gecis'
            when 'oyun' then 'gecis_yapmis'
            when 'kabile_meclisi' then 'kabileli'
            else 'herkes'
        end,
        case yeni_tur
            when 'kabile_meclisi' then 'kabileli'
            else 'oyun_arkadasi'
        end,
        auth.uid()
    )
    returning id into yeni_id;

    return yeni_id;
end;
$$;

-- 3. BULUSMA GUNCELLE

create function public.bulusma_guncelle(
    hedef uuid,
    beklenen integer,
    yeni_baslik text,
    yeni_aciklama text,
    yeni_tur text,
    yeni_ortam text,
    yeni_gecit_noktasi_id uuid,
    yeni_mekan_aciklamasi text,
    yeni_baslangic_at timestamptz,
    yeni_bitis_at timestamptz,
    yeni_basvuru_baslangic_at timestamptz,
    yeni_basvuru_bitis_at timestamptz,
    yeni_kapasite integer,
    yeni_ruh_gecidi_planli boolean,
    yeni_katilim_kosulu text,
    yeni_gizlilik_seviyesi text,
    yeni_sorumlu_id uuid,
    yeni_gorsel_url text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    mevcut public.bulusmalar%rowtype;
    yeni_revizyon integer;
begin
    if auth.uid() is null
       or not coalesce(public.is_admin(), false) then
        raise exception 'Yetkisiz islem'
            using errcode = '42501';
    end if;

    if beklenen is null or beklenen < 1 then
        raise exception 'Gecersiz revizyon'
            using errcode = '22023';
    end if;

    select *
    into mevcut
    from public.bulusmalar
    where id = hedef
    for update;

    if not found then
        raise exception 'Bulusma bulunamadi'
            using errcode = 'P0002';
    end if;

    if mevcut.revizyon <> beklenen then
        raise exception 'Bulusma baska bir islemde degistirildi'
            using errcode = 'PT409';
    end if;

    if mevcut.durum <> 'taslak' then
        raise exception 'Yalnizca taslaklar duzenlenebilir'
            using errcode = '22023';
    end if;

    update public.bulusmalar
    set
        baslik = btrim(yeni_baslik),
        aciklama = coalesce(yeni_aciklama, ''),
        tur = yeni_tur,
        ortam = yeni_ortam,
        gecit_noktasi_id = yeni_gecit_noktasi_id,
        mekan_aciklamasi = yeni_mekan_aciklamasi,
        baslangic_at = yeni_baslangic_at,
        bitis_at = yeni_bitis_at,
        basvuru_baslangic_at = yeni_basvuru_baslangic_at,
        basvuru_bitis_at = yeni_basvuru_bitis_at,
        kapasite = yeni_kapasite,
        ruh_gecidi_planli = yeni_ruh_gecidi_planli,
        katilim_kosulu = yeni_katilim_kosulu,
        gizlilik_seviyesi = yeni_gizlilik_seviyesi,
        sorumlu_id = yeni_sorumlu_id,
        gorsel_url = yeni_gorsel_url,
        revizyon = revizyon + 1,
        updated_at = now()
    where id = hedef
    returning revizyon into yeni_revizyon;

    return yeni_revizyon;
end;
$$;

-- 4. BULUSMA YAYINLA

create function public.bulusma_yayinla(
    hedef uuid,
    beklenen integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    mevcut public.bulusmalar%rowtype;
    yeni_revizyon integer;
begin
    if auth.uid() is null
       or not coalesce(public.is_admin(), false) then
        raise exception 'Yetkisiz islem'
            using errcode = '42501';
    end if;

    if beklenen is null or beklenen < 1 then
        raise exception 'Gecersiz revizyon'
            using errcode = '22023';
    end if;

    select *
    into mevcut
    from public.bulusmalar
    where id = hedef
    for update;

    if not found then
        raise exception 'Bulusma bulunamadi'
            using errcode = 'P0002';
    end if;

    if mevcut.revizyon <> beklenen then
        raise exception 'Bulusma baska bir islemde degistirildi'
            using errcode = 'PT409';
    end if;

    if mevcut.durum <> 'taslak' then
        raise exception 'Yalnizca taslaklar yayinlanabilir'
            using errcode = '22023';
    end if;

    if mevcut.baslangic_at <= now() then
        raise exception 'Bulusma tarihi gelecekte olmali'
            using errcode = '22023';
    end if;

    if btrim(mevcut.aciklama) = '' then
        raise exception 'Bulusma aciklamasi zorunludur'
            using errcode = '22023';
    end if;

    if mevcut.sorumlu_id is null then
        raise exception 'Bulusma sorumlusu belirlenmelidir'
            using errcode = '22023';
    end if;

    if not exists (
        select 1
        from public.profiles p
        where p.id = mevcut.sorumlu_id
        and (
            p.is_admin = true
            or p.rol = 'kabileli'
        )
    ) then
        raise exception 'Gecersiz bulusma sorumlusu'
            using errcode = '22023';
    end if;

    if mevcut.ortam in ('fiziksel', 'karma')
       and mevcut.gecit_noktasi_id is null
       and nullif(
           btrim(mevcut.mekan_aciklamasi), ''
       ) is null then
        raise exception 'Fiziksel mekan belirlenmelidir'
            using errcode = '22023';
    end if;

    if mevcut.basvuru_bitis_at is not null
       and mevcut.basvuru_bitis_at <= now() then
        raise exception 'Basvuru suresi gecmis'
            using errcode = '22023';
    end if;

    update public.bulusmalar
    set
        durum = 'yayinlandi',
        revizyon = revizyon + 1,
        updated_at = now()
    where id = hedef
    returning revizyon into yeni_revizyon;

    return yeni_revizyon;
end;
$$;

-- 5. YONETIM LISTESI

create function public.bulusma_yonetim_listele()
returns setof public.bulusmalar
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null
       or not coalesce(public.is_admin(), false) then
        raise exception 'Yetkisiz islem'
            using errcode = '42501';
    end if;

    return query
    select b.*
    from public.bulusmalar b
    order by b.baslangic_at desc, b.id;
end;
$$;

-- 6. FONKSIYON ERISIM IZINLERI

revoke all on function public.bulusma_olustur(
    text, text, text, timestamptz
) from public, anon, authenticated;

grant execute on function public.bulusma_olustur(
    text, text, text, timestamptz
) to authenticated;

revoke all on function public.bulusma_guncelle(
    uuid, integer,
    text, text, text, text,
    uuid, text,
    timestamptz, timestamptz,
    timestamptz, timestamptz,
    integer, boolean,
    text, text, uuid, text
) from public, anon, authenticated;

grant execute on function public.bulusma_guncelle(
    uuid, integer,
    text, text, text, text,
    uuid, text,
    timestamptz, timestamptz,
    timestamptz, timestamptz,
    integer, boolean,
    text, text, uuid, text
) to authenticated;

revoke all on function public.bulusma_yayinla(
    uuid, integer
) from public, anon, authenticated;

grant execute on function public.bulusma_yayinla(
    uuid, integer
) to authenticated;

revoke all on function public.bulusma_yonetim_listele()
    from public, anon, authenticated;

grant execute on function public.bulusma_yonetim_listele()
    to authenticated;

commit;
