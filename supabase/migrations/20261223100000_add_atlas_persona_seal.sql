
begin;

-- THEIA — Phase C.4
-- Persona Seal / Composition Version 1.0

create schema if not exists theia_private;

revoke all on schema theia_private
from public, anon, authenticated;

-- Composition validation

create function theia_private.seal_valid(
  deger jsonb
)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  sembol jsonb;

  semboller text[] := array[
    'sun',
    'crescent',
    'star',
    'eye',
    'tree',
    'vine',
    'flame',
    'wave',
    'mountain',
    'key',
    'staff',
    'sword',
    'shield',
    'chalice',
    'mirror',
    'lantern',
    'crown',
    'mask',
    'owl',
    'raven',
    'butterfly',
    'feather',
    'lotus',
    'labyrinth'
  ];

  alanlar text[] := array[
    'version',
    'frame',
    'center',
    'companions',
    'cosmicMark',
    'material',
    'accent',
    'layout'
  ];

  alan text;

begin

  -- SQL NULL represents an absent seal.
  if deger is null then
    return true;
  end if;

  if jsonb_typeof(deger)
    is distinct from 'object'
  then
    return false;
  end if;

  -- Require every field.
  if not (deger ?& alanlar) then
    return false;
  end if;

  -- Reject unknown fields.
  if (deger - alanlar) <> '{}'::jsonb then
    return false;
  end if;

  -- Every field except companions must be a string.
  foreach alan in array alanlar loop

    if alan <> 'companions'
      and jsonb_typeof(deger -> alan)
        is distinct from 'string'
    then
      return false;
    end if;

  end loop;

  if deger ->> 'version' <> '1.0' then
    return false;
  end if;

  if not (
    (deger ->> 'frame') = any(array[
      'circle',
      'laurel',
      'spiral',
      'meander',
      'solar',
      'orbit'
    ])
  ) then
    return false;
  end if;

  if not (
    (deger ->> 'center') = any(semboller)
  ) then
    return false;
  end if;

  if jsonb_typeof(deger -> 'companions')
    is distinct from 'array'
  then
    return false;
  end if;

  if jsonb_array_length(
    deger -> 'companions'
  ) > 2 then
    return false;
  end if;

  for sembol in
    select value
    from jsonb_array_elements(
      deger -> 'companions'
    )
  loop

    if jsonb_typeof(sembol)
      is distinct from 'string'
    then
      return false;
    end if;

    if not (
      (sembol #>> '{}') = any(semboller)
    ) then
      return false;
    end if;

  end loop;

  if not (
    (deger ->> 'cosmicMark') = any(array[
      'none',
      'stars',
      'phases',
      'rays',
      'constellation'
    ])
  ) then
    return false;
  end if;

  if not (
    (deger ->> 'material') = any(array[
      'ancient-gold',
      'aged-bronze',
      'moon-silver',
      'obsidian',
      'amethyst',
      'marble'
    ])
  ) then
    return false;
  end if;

  if not (
    (deger ->> 'accent') = any(array[
      'none',
      'gold',
      'silver',
      'burgundy',
      'amethyst',
      'aegean',
      'olive',
      'ivory'
    ])
  ) then
    return false;
  end if;

  if not (
    (deger ->> 'layout') = any(array[
      'symmetric',
      'asymmetric'
    ])
  ) then
    return false;
  end if;

  return true;

end;
$$;

revoke all on function
  theia_private.seal_valid(jsonb)
from public, anon, authenticated;


-- Extend the existing Identity Atlas.

alter table public.persona_atlaslari

  add column muhur jsonb,

  add column muhur_paylas boolean
    not null default false,

  add constraint atlas_muhur_valid
    check (
      theia_private.seal_valid(muhur)
    ),

  add constraint atlas_muhur_sharing
    check (
      not muhur_paylas
      or muhur is not null
    );


-- Read seal with existing Atlas access rules.

create function public.persona_atlas_muhur_oku(
  hedef uuid
)
returns table (
  sahip boolean,
  revizyon integer,
  muhur jsonb,
  muhur_paylas boolean
)
language sql
stable
security definer
set search_path = ''
as $$

  select

    p.sahip,

    p.revizyon,

    case
      when p.sahip or a.muhur_paylas
      then a.muhur
    end,

    case
      when p.sahip
      then coalesce(a.muhur_paylas, false)
    end

  from public.persona_atlas_oku(hedef) p

  left join public.persona_atlaslari a
    on a.persona_id = p.persona_id

  where (select auth.uid()) is not null;

$$;


-- Save seal atomically with revision history.

create function public.persona_atlas_muhur_kaydet(
  hedef uuid,
  beklenen integer,
  secilen_muhur jsonb,
  paylas_muhur boolean
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare

  eski public.persona_atlaslari%rowtype;
  yeni public.persona_atlaslari%rowtype;

begin

  -- Ownership and shared Atlas write lock.

  perform 1
  from public.karakterler k
  where k.id = hedef
    and k.kullanici_id = (select auth.uid())
  for update;

  if not found then

    raise exception using
      errcode = '42501',
      message = 'THEIA_ATLAS_FORBIDDEN';

  end if;


  -- Validate input.

  if beklenen is null
     or beklenen < 0
     or paylas_muhur is null
     or not theia_private.seal_valid(
       secilen_muhur
     )
  then

    raise exception using
      errcode = '22023',
      message = 'THEIA_ATLAS_INVALID';

  end if;


  -- Read current revision.

  select a.*
  into eski
  from public.persona_atlaslari a
  where a.persona_id = hedef;


  -- Reject stale edits.

  if coalesce(eski.revizyon, 0)
    <> beklenen
  then

    raise exception using
      errcode = 'PT409',
      message = 'THEIA_ATLAS_CONFLICT';

  end if;


  -- An absent seal cannot be shared.

  paylas_muhur :=
    paylas_muhur
    and secilen_muhur is not null;


  -- No meaningful change, no revision.

  if (secilen_muhur, paylas_muhur)
    is not distinct from (
      eski.muhur,
      coalesce(eski.muhur_paylas, false)
    )
  then

    return beklenen;

  end if;


  -- Update only seal-related fields.

  insert into public.persona_atlaslari as a (
    persona_id,
    muhur,
    muhur_paylas,
    revizyon
  )
  values (
    hedef,
    secilen_muhur,
    paylas_muhur,
    beklenen + 1
  )

  on conflict (persona_id)
  do update set

    muhur = excluded.muhur,

    muhur_paylas = excluded.muhur_paylas,

    revizyon = excluded.revizyon,

    updated_at = now()

  returning a.* into yeni;


  -- Store a complete Atlas revision.

  insert into public.persona_atlas_revizyonlari (
    persona_id,
    revizyon,
    icerik
  )
  values (
    hedef,
    yeni.revizyon,
    to_jsonb(yeni)
      - array[
        'persona_id',
        'revizyon',
        'created_at',
        'updated_at'
      ]
  );

  return yeni.revizyon;

end;
$$;


-- Restrict API permissions.

revoke all on function

  public.persona_atlas_muhur_oku(uuid),

  public.persona_atlas_muhur_kaydet(
    uuid,
    integer,
    jsonb,
    boolean
  )

from public, anon, authenticated;


grant execute on function

  public.persona_atlas_muhur_oku(uuid),

  public.persona_atlas_muhur_kaydet(
    uuid,
    integer,
    jsonb,
    boolean
  )

to authenticated;


notify pgrst, 'reload schema';

commit;
