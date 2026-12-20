
begin;

-- 1. BULUSMALAR

create table public.bulusmalar (
    id uuid primary key default gen_random_uuid(),

    baslik text not null
        check (char_length(btrim(baslik)) between 1 and 160),

    aciklama text not null default '',

    tur text not null check (tur in (
        'ilk_gecis',
        'kiz_kardeslerin_bayramlari',
        'selenenin_cagrisi',
        'kabile_meclisi',
        'gaia_bulusmalari',
        'yaratim_meclisi',
        'oyun'
    )),

    ortam text not null check (ortam in (
        'fiziksel', 'dijital', 'karma'
    )),

    gecit_noktasi_id uuid
        references public.gecit_noktalari(id)
        on delete set null,

    mekan_aciklamasi text,

    baslangic_at timestamptz not null,
    bitis_at timestamptz,

    basvuru_baslangic_at timestamptz,
    basvuru_bitis_at timestamptz,

    kapasite integer check (kapasite > 0),

    ruh_gecidi_planli boolean not null default false,

    katilim_kosulu text not null default 'herkes'
        check (katilim_kosulu in (
            'herkes',
            'ilk_gecis',
            'gecis_yapmis',
            'kabileli'
        )),

    gizlilik_seviyesi text not null default 'oyun_arkadasi'
        check (gizlilik_seviyesi in (
            'herkese_acik',
            'oyun_arkadasi',
            'kabileli'
        )),

    durum text not null default 'taslak'
        check (durum in (
            'taslak',
            'yayinlandi',
            'gerceklesiyor',
            'tamamlandi',
            'iptal'
        )),

    sorumlu_id uuid
        references public.profiles(id),

    gorsel_url text,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint bulusma_zaman_kontrolu
        check (
            bitis_at is null
            or bitis_at > baslangic_at
        ),

    constraint bulusma_basvuru_zamani
        check (
            basvuru_baslangic_at is null
            or basvuru_bitis_at is null
            or basvuru_bitis_at > basvuru_baslangic_at
        ),

    constraint bulusma_basvuru_son_tarih
        check (
            basvuru_bitis_at is null
            or basvuru_bitis_at <= baslangic_at
        ),

    constraint bulusma_ilk_gecis_kurali
        check (
            tur <> 'ilk_gecis'
            or (
                ruh_gecidi_planli
                and katilim_kosulu = 'ilk_gecis'
                and ortam in ('fiziksel', 'karma')
            )
        ),

    constraint bulusma_oyun_kurali
        check (
            tur <> 'oyun'
            or (
                ruh_gecidi_planli
                and katilim_kosulu = 'gecis_yapmis'
                and ortam in ('fiziksel', 'karma')
            )
        ),

    constraint bulusma_gaia_kurali
        check (
            tur <> 'gaia_bulusmalari'
            or not ruh_gecidi_planli
        ),

    constraint bulusma_kabile_kurali
        check (
            tur <> 'kabile_meclisi'
            or (
                katilim_kosulu = 'kabileli'
                and gizlilik_seviyesi = 'kabileli'
            )
        )
);

-- 2. BULUSMA KATILIMLARI

create table public.bulusma_katilimlari (
    id uuid primary key default gen_random_uuid(),

    bulusma_id uuid not null
        references public.bulusmalar(id),

    kullanici_id uuid not null
        references public.profiles(id),

    persona_id uuid
        references public.karakterler(id),

    basvuru_durumu text not null default 'beklemede'
        check (basvuru_durumu in (
            'beklemede',
            'kabul_edildi',
            'yedek',
            'reddedildi',
            'geri_cekildi'
        )),

    katilim_durumu text not null default 'bekleniyor'
        check (katilim_durumu in (
            'bekleniyor',
            'katildi',
            'katilmadi'
        )),

    ilk_gecis_tamamlandi boolean not null default false,

    basvuru_at timestamptz not null default now(),

    degerlendiren_id uuid
        references public.profiles(id),

    degerlendirme_at timestamptz,

    katilim_onaylayan_id uuid
        references public.profiles(id),

    katilim_onay_at timestamptz,

    constraint bulusma_tek_basvuru
        unique (bulusma_id, kullanici_id),

    constraint bulusma_katilim_kabul_kontrolu
        check (
            katilim_durumu <> 'katildi'
            or basvuru_durumu = 'kabul_edildi'
        ),

    constraint bulusma_ilk_gecis_katilim_kontrolu
        check (
            not ilk_gecis_tamamlandi
            or (
                katilim_durumu = 'katildi'
                and persona_id is not null
                and katilim_onaylayan_id is not null
                and katilim_onay_at is not null
            )
        ),

    constraint bulusma_katilim_onay_kontrolu
        check (
            katilim_durumu = 'bekleniyor'
            or (
                katilim_onaylayan_id is not null
                and katilim_onay_at is not null
            )
        )
);

-- 3. BULUSMA KABILELILERI

create table public.bulusma_kabilelileri (
    bulusma_id uuid not null
        references public.bulusmalar(id),

    kullanici_id uuid not null
        references public.profiles(id),

    gorev text,

    hazir_bulundu boolean not null default false,

    hazirlik_onay_at timestamptz,

    onaylayan_id uuid
        references public.profiles(id),

    primary key (bulusma_id, kullanici_id),

    constraint kabileli_hazirlik_onay_kontrolu
        check (
            not hazir_bulundu
            or (
                hazirlik_onay_at is not null
                and onaylayan_id is not null
            )
        )
);

-- 4. RUH GECIDI OTURUMLARI

create table public.ruh_gecidi_oturumlari (
    id uuid primary key default gen_random_uuid(),

    bulusma_id uuid not null
        references public.bulusmalar(id),

    acilis_at timestamptz not null default now(),

    acilisi_onaylayan_id uuid not null
        references public.profiles(id),

    acan_kabileliler uuid[] not null,

    kapanis_at timestamptz,

    kapanisi_onaylayan_id uuid
        references public.profiles(id),

    constraint ruh_gecidi_asgari_kabileli
        check (
            array_ndims(acan_kabileliler) = 1
            and cardinality(acan_kabileliler) >= 2
        ),

    constraint ruh_gecidi_kapanis_zamani
        check (
            kapanis_at is null
            or kapanis_at >= acilis_at
        ),

    constraint ruh_gecidi_kapanis_onayi
        check (
            (kapanis_at is null
                and kapanisi_onaylayan_id is null)
            or
            (kapanis_at is not null
                and kapanisi_onaylayan_id is not null)
        )
);

-- 5. INDEKSLER

create index bulusmalar_takvim_idx
    on public.bulusmalar (durum, baslangic_at);

create index bulusmalar_tur_idx
    on public.bulusmalar (tur, baslangic_at);

create index bulusma_katilimlari_kullanici_idx
    on public.bulusma_katilimlari (kullanici_id);

create index bulusma_katilimlari_durum_idx
    on public.bulusma_katilimlari
    (bulusma_id, basvuru_durumu);

create index bulusma_ilk_gecis_idx
    on public.bulusma_katilimlari (kullanici_id)
    where ilk_gecis_tamamlandi = true;

create index bulusma_kabilelileri_kullanici_idx
    on public.bulusma_kabilelileri (kullanici_id);

create index ruh_gecidi_oturumlari_bulusma_idx
    on public.ruh_gecidi_oturumlari
    (bulusma_id, acilis_at desc);

create unique index ruh_gecidi_tek_acik_oturum_idx
    on public.ruh_gecidi_oturumlari (bulusma_id)
    where kapanis_at is null;

-- 6. ERISIM GUVENLIGI

alter table public.bulusmalar
    enable row level security;

alter table public.bulusma_katilimlari
    enable row level security;

alter table public.bulusma_kabilelileri
    enable row level security;

alter table public.ruh_gecidi_oturumlari
    enable row level security;

revoke all on table public.bulusmalar
    from public, anon, authenticated;

revoke all on table public.bulusma_katilimlari
    from public, anon, authenticated;

revoke all on table public.bulusma_kabilelileri
    from public, anon, authenticated;

revoke all on table public.ruh_gecidi_oturumlari
    from public, anon, authenticated;

commit;
