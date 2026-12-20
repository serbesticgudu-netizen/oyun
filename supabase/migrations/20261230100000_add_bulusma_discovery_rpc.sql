
begin;

-- 1. OYUNCU BULUSMA LISTESI
-- Sadece gorunmesine izin verilen alanlar doner.

create function public.bulusma_listele()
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
            ) as rol,
            exists (
                select 1
                from public.karakterler k
                where k.kullanici_id = auth.uid()
                and k.durum = 'tamamlandi'
            ) as onayli_persona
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
        case
            when b.durum <> 'yayinlandi'
                then 'basvuru_kapali'

            when b.baslangic_at <= now()
                then 'basvuru_kapali'

            when k.kullanici_id is null
                then 'oturum_gerekli'

            when bk.id is not null
                then 'mevcut_basvuru'

            when b.basvuru_baslangic_at is not null
                and b.basvuru_baslangic_at > now()
                then 'basvuru_baslamadi'

            when b.basvuru_bitis_at is not null
                and b.basvuru_bitis_at <= now()
                then 'basvuru_kapali'

            when b.katilim_kosulu = 'kabileli'
                and k.rol <> 'kabileli'
                then 'kabileli_gerekli'

            when b.katilim_kosulu = 'ilk_gecis'
                and k.rol = 'kabileli'
                then 'ilk_gecis_gerekmiyor'

            when b.katilim_kosulu = 'gecis_yapmis'
                and k.rol <> 'kabileli'
                then 'gecis_dogrulamasi_bekleniyor'

            when b.ruh_gecidi_planli
                and not k.onayli_persona
                then 'persona_gerekli'

            else 'basvuru_sistemi_hazirlaniyor'
        end::text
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

-- 2. BULUSMA DETAYI
-- Liste ile ayni gorunurluk kurallarini kullanir.

create function public.bulusma_detay(
    hedef uuid
)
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
security invoker
set search_path = ''
as $$
    select b.*
    from public.bulusma_listele() b
    where b.id = hedef;
$$;

-- 3. FONKSIYON IZINLERI

revoke all on function public.bulusma_listele()
    from public, anon, authenticated;

grant execute on function public.bulusma_listele()
    to anon, authenticated;

revoke all on function public.bulusma_detay(uuid)
    from public, anon, authenticated;

grant execute on function public.bulusma_detay(uuid)
    to anon, authenticated;

commit;
