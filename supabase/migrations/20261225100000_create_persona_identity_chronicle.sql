begin;

create table public.persona_kimlik_kronikleri (
  id uuid primary key default gen_random_uuid(),

  persona_id uuid not null
    references public.karakterler(id),

  baslik text not null
    check (
      length(baslik) between 1 and 120
      and baslik ~ '[^[:space:]]'
    ),

  anlati text not null
    check (
      length(anlati) between 1 and 10000
      and anlati ~ '[^[:space:]]'
    ),

  olay_tarihi date,

  paylasiliyor boolean not null default false,

  revizyon integer not null default 1
    check (revizyon > 0),

  created_at timestamptz not null default now(),

  updated_at timestamptz not null default now()
);

create index persona_kimlik_kronikleri_persona_idx
  on public.persona_kimlik_kronikleri (
    persona_id,
    created_at desc,
    id
  );

alter table public.persona_kimlik_kronikleri
  enable row level security;

revoke all on table public.persona_kimlik_kronikleri
  from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;