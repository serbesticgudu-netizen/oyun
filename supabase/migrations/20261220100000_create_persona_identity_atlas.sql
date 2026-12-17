begin;

create table public.persona_atlaslari (
  persona_id uuid primary key references public.karakterler(id),
  kisisel_unvan text check (length(kisisel_unvan) between 1 and 80 and kisisel_unvan ~ '[^[:space:]]'),
  varolus_sozu text check (length(varolus_sozu) between 1 and 240 and varolus_sozu ~ '[^[:space:]]'),
  fiziksel_betimleme text check (length(fiziksel_betimleme) between 1 and 2000 and fiziksel_betimleme ~ '[^[:space:]]'),
  unvan_paylas boolean not null default false,
  soz_paylas boolean not null default false,
  betimleme_paylas boolean not null default false,
  revizyon integer not null check (revizyon > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.persona_atlas_revizyonlari (
  persona_id uuid not null references public.persona_atlaslari(persona_id),
  revizyon integer not null check (revizyon > 0),
  created_at timestamptz not null default now(),
  icerik jsonb not null,
  primary key (persona_id, revizyon)
);

alter table public.persona_atlaslari enable row level security;
alter table public.persona_atlas_revizyonlari enable row level security;
revoke all on public.persona_atlaslari, public.persona_atlas_revizyonlari from public, anon, authenticated;

create function public.persona_atlas_oku(hedef uuid)
returns table (
  persona_id uuid, karakter_adi text, tur text, koken text, tam_boy_portre_url text,
  sahip boolean, revizyon integer, kisisel_unvan text, varolus_sozu text,
  fiziksel_betimleme text, unvan_paylas boolean, soz_paylas boolean, betimleme_paylas boolean
)
language sql stable security definer set search_path = ''
as $$
  select k.id, k.karakter_adi, k.tur, k.koken, k.tam_boy_portre_url,
         access.sahip,
         case when access.sahip then coalesce(a.revizyon, 0) end,
         case when access.sahip or a.unvan_paylas then a.kisisel_unvan end,
         case when access.sahip or a.soz_paylas then a.varolus_sozu end,
         case when access.sahip or a.betimleme_paylas then a.fiziksel_betimleme end,
         case when access.sahip then coalesce(a.unvan_paylas, false) end,
         case when access.sahip then coalesce(a.soz_paylas, false) end,
         case when access.sahip then coalesce(a.betimleme_paylas, false) end
    from public.karakterler k
    cross join lateral (select k.kullanici_id = (select auth.uid()) as sahip) access
    left join public.persona_atlaslari a on a.persona_id = k.id
   where k.id = hedef and (select auth.uid()) is not null
     and (access.sahip or (k.durum = 'tamamlandi' and exists (
       select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.rol in ('oyun_arkadasi', 'kabileli')
     )));
$$;

create function public.persona_atlas_gecmisi(hedef uuid)
returns table (revizyon integer, created_at timestamptz, icerik jsonb)
language sql stable security definer set search_path = ''
as $$
  select r.revizyon, r.created_at, r.icerik
    from public.persona_atlas_revizyonlari r
    join public.karakterler k on k.id = r.persona_id
   where r.persona_id = hedef and k.kullanici_id = (select auth.uid())
   order by r.revizyon desc;
$$;

create function public.persona_atlas_kaydet(
  hedef uuid, beklenen integer, unvan text, soz text, betimleme text,
  paylas_unvan boolean default false, paylas_soz boolean default false,
  paylas_betimleme boolean default false
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  eski public.persona_atlaslari%rowtype;
  yeni public.persona_atlaslari%rowtype;
begin
  -- Lock even before an Atlas exists so concurrent first saves are serialized.
  perform 1 from public.karakterler k
   where k.id = hedef and k.kullanici_id = (select auth.uid()) for update;
  if not found then
    raise exception using errcode = '42501', message = 'THEIA_ATLAS_FORBIDDEN';
  end if;
  if beklenen is null or beklenen < 0 or paylas_unvan is null
     or paylas_soz is null or paylas_betimleme is null then
    raise exception using errcode = '22023', message = 'THEIA_ATLAS_INVALID';
  end if;

  select a.* into eski from public.persona_atlaslari a where a.persona_id = hedef;
  if coalesce(eski.revizyon, 0) <> beklenen then
    raise exception using errcode = 'PT409', message = 'THEIA_ATLAS_CONFLICT';
  end if;

  unvan := nullif(regexp_replace(unvan, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  soz := nullif(regexp_replace(soz, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  betimleme := nullif(regexp_replace(betimleme, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  paylas_unvan := paylas_unvan and unvan is not null;
  paylas_soz := paylas_soz and soz is not null;
  paylas_betimleme := paylas_betimleme and betimleme is not null;

  if (unvan, soz, betimleme, paylas_unvan, paylas_soz, paylas_betimleme)
     is not distinct from (eski.kisisel_unvan, eski.varolus_sozu, eski.fiziksel_betimleme,
        coalesce(eski.unvan_paylas, false), coalesce(eski.soz_paylas, false), coalesce(eski.betimleme_paylas, false)) then
    return beklenen;
  end if;

  insert into public.persona_atlaslari as a (
    persona_id, kisisel_unvan, varolus_sozu, fiziksel_betimleme,
    unvan_paylas, soz_paylas, betimleme_paylas, revizyon
  ) values (hedef, unvan, soz, betimleme, paylas_unvan, paylas_soz, paylas_betimleme, beklenen + 1)
  on conflict (persona_id) do update set kisisel_unvan = excluded.kisisel_unvan,
    varolus_sozu = excluded.varolus_sozu, fiziksel_betimleme = excluded.fiziksel_betimleme,
    unvan_paylas = excluded.unvan_paylas, soz_paylas = excluded.soz_paylas,
    betimleme_paylas = excluded.betimleme_paylas, revizyon = excluded.revizyon, updated_at = now()
  returning a.* into yeni;

  insert into public.persona_atlas_revizyonlari (persona_id, revizyon, icerik)
  values (hedef, yeni.revizyon, to_jsonb(yeni) - array['persona_id', 'revizyon', 'created_at', 'updated_at']);
  return yeni.revizyon;
end;
$$;

revoke all on function public.persona_atlas_oku(uuid), public.persona_atlas_gecmisi(uuid),
  public.persona_atlas_kaydet(uuid, integer, text, text, text, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.persona_atlas_oku(uuid), public.persona_atlas_gecmisi(uuid),
  public.persona_atlas_kaydet(uuid, integer, text, text, text, boolean, boolean, boolean) to authenticated;
notify pgrst, 'reload schema';

commit;
