
begin;

-- 1. PERSONA SAHIPLIGI

alter table public.karakterler
    add constraint karakterler_id_kullanici_unique
    unique (id, kullanici_id);

alter table public.bulusma_katilimlari
    add constraint bulusma_persona_sahipligi
    foreign key (persona_id, kullanici_id)
    references public.karakterler (id, kullanici_id);

-- 2. RUH GECIDI KABILELI DIZISI

create function public.ruh_gecidi_kabilelileri_gecerli(
    kimlikler uuid[]
)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
    select coalesce(
        array_ndims(kimlikler) = 1
        and array_lower(kimlikler, 1) = 1
        and cardinality(kimlikler) >= 2
        and cardinality(kimlikler) = (
            select count(distinct k)
            from unnest(kimlikler) as t(k)
        ),
        false
    );
$$;

revoke all on function
    public.ruh_gecidi_kabilelileri_gecerli(uuid[])
    from public, anon, authenticated;

alter table public.ruh_gecidi_oturumlari
    drop constraint ruh_gecidi_asgari_kabileli;

alter table public.ruh_gecidi_oturumlari
    add constraint ruh_gecidi_asgari_kabileli
    check (
        public.ruh_gecidi_kabilelileri_gecerli(
            acan_kabileliler
        )
    );

-- 3. ILK GECIS VE OTURUM BAGLANTISI

alter table public.ruh_gecidi_oturumlari
    add constraint ruh_gecidi_id_bulusma_unique
    unique (id, bulusma_id);

alter table public.bulusma_katilimlari
    add column ilk_gecis_oturum_id uuid;

alter table public.bulusma_katilimlari
    add constraint bulusma_ilk_gecis_oturum_fk
    foreign key (
        ilk_gecis_oturum_id,
        bulusma_id
    )
    references public.ruh_gecidi_oturumlari (
        id,
        bulusma_id
    );

alter table public.bulusma_katilimlari
    add constraint bulusma_ilk_gecis_oturum_kontrolu
    check (
        ilk_gecis_tamamlandi =
        (ilk_gecis_oturum_id is not null)
    );

create index bulusma_ilk_gecis_oturum_idx
    on public.bulusma_katilimlari (
        ilk_gecis_oturum_id,
        bulusma_id
    )
    where ilk_gecis_oturum_id is not null;

commit;
