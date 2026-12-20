begin;

create table public.ilk_gecis_denetim_kayitlari (
    id uuid primary key
        default gen_random_uuid(),

    katilim_id uuid not null
        references public.bulusma_katilimlari(id),

    oturum_id uuid not null
        references public.ruh_gecidi_oturumlari(id),

    islem text not null
        check (
            islem in ('dogrulandi', 'iptal_edildi')
        ),

    islem_yapan_id uuid not null
        references public.profiles(id),

    islem_at timestamptz not null
        default clock_timestamp(),

    gerekce text,

    onceki_dogrulama_id uuid
        references public.ilk_gecis_denetim_kayitlari(id),

    constraint ilk_gecis_denetim_islem_kontrolu
        check (
            (
                islem = 'dogrulandi'
                and gerekce is null
                and onceki_dogrulama_id is null
            )
            or
            (
                islem = 'iptal_edildi'
                and gerekce is not null
                and char_length(btrim(gerekce))
                    between 1 and 2000
                and onceki_dogrulama_id is not null
            )
        )
);

create index ilk_gecis_denetim_katilim_idx
    on public.ilk_gecis_denetim_kayitlari (
        katilim_id,
        islem_at desc,
        id
    );

create unique index ilk_gecis_denetim_tek_iptal
    on public.ilk_gecis_denetim_kayitlari (
        onceki_dogrulama_id
    )
    where islem = 'iptal_edildi';

alter table public.ilk_gecis_denetim_kayitlari
    enable row level security;

revoke all on table
    public.ilk_gecis_denetim_kayitlari
    from public, anon, authenticated;

commit;