
begin;

-- Fixed order:
-- insight, sovereignty, belonging, continuity,
-- volition, manifestation, truth.

alter table public.persona_atlaslari
  add column pusula smallint[] not null
    default array[null,null,null,null,null,null,null]::smallint[],
  add column pusula_paylas boolean not null default false,

  add constraint atlas_pusula_shape check (
    array_ndims(pusula) is not distinct from 1
    and array_lower(pusula,1) is not distinct from 1
    and cardinality(pusula) = 7
  ),

  add constraint atlas_pusula_values check (
    array_remove(pusula,null)
      <@ array[-100,-50,0,50,100]::smallint[]
  ),

  add constraint atlas_pusula_sharing check (
    not pusula_paylas
    or cardinality(array_remove(pusula,null)) > 0
  );

create function public.persona_atlas_pusula_oku(
  hedef uuid
)
returns table (
  sahip boolean,
  revizyon integer,
  pusula smallint[],
  pusula_paylas boolean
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
      when p.sahip or a.pusula_paylas then
        coalesce(
          a.pusula,
          array[null,null,null,null,null,null,null]::smallint[]
        )
    end,
    case
      when p.sahip then coalesce(a.pusula_paylas,false)
    end
  from public.persona_atlas_oku(hedef) p
  left join public.persona_atlaslari a
    on a.persona_id = p.persona_id;
$$;

create function public.persona_atlas_pusula_kaydet(
  hedef uuid,
  beklenen integer,
  secilen_pusula smallint[],
  paylas_pusula boolean
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  eski public.persona_atlaslari%rowtype;
  yeni public.persona_atlaslari%rowtype;
  varsayilan smallint[] :=
    array[null,null,null,null,null,null,null]::smallint[];
begin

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

  if beklenen is null
     or beklenen < 0
     or paylas_pusula is null
     or array_ndims(secilen_pusula) is distinct from 1
     or array_lower(secilen_pusula,1) is distinct from 1
     or cardinality(secilen_pusula) is distinct from 7
     or not (
       array_remove(secilen_pusula,null)
         <@ array[-100,-50,0,50,100]::smallint[]
     )
  then
    raise exception using
      errcode = '22023',
      message = 'THEIA_ATLAS_INVALID';
  end if;

  select a.*
  into eski
  from public.persona_atlaslari a
  where a.persona_id = hedef;

  if coalesce(eski.revizyon,0) <> beklenen then
    raise exception using
      errcode = 'PT409',
      message = 'THEIA_ATLAS_CONFLICT';
  end if;

  paylas_pusula :=
    paylas_pusula
    and cardinality(array_remove(secilen_pusula,null)) > 0;

  if (secilen_pusula,paylas_pusula)
    is not distinct from (
      coalesce(eski.pusula,varsayilan),
      coalesce(eski.pusula_paylas,false)
    )
  then
    return beklenen;
  end if;

  insert into public.persona_atlaslari as a (
    persona_id,
    pusula,
    pusula_paylas,
    revizyon
  )
  values (
    hedef,
    secilen_pusula,
    paylas_pusula,
    beklenen + 1
  )
  on conflict (persona_id) do update set
    pusula = excluded.pusula,
    pusula_paylas = excluded.pusula_paylas,
    revizyon = excluded.revizyon,
    updated_at = now()
  returning a.* into yeni;

  insert into public.persona_atlas_revizyonlari (
    persona_id,
    revizyon,
    icerik
  )
  values (
    hedef,
    yeni.revizyon,
    to_jsonb(yeni)
      - array['persona_id','revizyon','created_at','updated_at']
  );

  return yeni.revizyon;
end;
$$;

revoke all on function
  public.persona_atlas_pusula_oku(uuid),
  public.persona_atlas_pusula_kaydet(
    uuid,integer,smallint[],boolean
  )
from public, anon, authenticated;

grant execute on function
  public.persona_atlas_pusula_oku(uuid),
  public.persona_atlas_pusula_kaydet(
    uuid,integer,smallint[],boolean
  )
to authenticated;

notify pgrst,'reload schema';

commit;
