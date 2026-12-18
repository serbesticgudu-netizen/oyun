
begin;

create or replace function public.persona_atlas_rituel_kaydet(
  hedef uuid,
  beklenen integer,
  secilen_arketipler public.atlas_arketip[],
  secilen_unsurlar public.atlas_unsur_durumu[],
  secilen_pusula smallint[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$

declare

  eski public.persona_atlaslari%rowtype;
  yeni public.persona_atlaslari%rowtype;

  arketipler public.atlas_arketip[];
  unsurlar public.atlas_unsur_durumu[];
  pusula smallint[];

  arketip_paylas boolean[];
  unsur_paylas boolean;
  pusula_paylas boolean;

  i integer;

begin

  -- 1. Ownership and shared Atlas lock.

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


  -- 2. Validate revision and approval scope.

  if beklenen is null
     or beklenen < 0
     or (
       secilen_arketipler is null
       and secilen_unsurlar is null
       and secilen_pusula is null
     )
  then
    raise exception using
      errcode = '22023',
      message = 'THEIA_RITUAL_INVALID';
  end if;


  -- 3. Validate archetypes.

  if secilen_arketipler is not null then

    if array_ndims(secilen_arketipler)
         is distinct from 1
       or array_lower(secilen_arketipler, 1)
         is distinct from 1
       or cardinality(secilen_arketipler)
         is distinct from 3
    then
      raise exception using
        errcode = '22023',
        message = 'THEIA_RITUAL_INVALID_ARCHETYPES';
    end if;

    if secilen_arketipler[1] = secilen_arketipler[2]
       or secilen_arketipler[1] = secilen_arketipler[3]
       or secilen_arketipler[2] = secilen_arketipler[3]
    then
      raise exception using
        errcode = '22023',
        message = 'THEIA_ATLAS_DUPLICATE_ARCHETYPE';
    end if;

  end if;


  -- 4. Validate cosmic elements.

  if secilen_unsurlar is not null then

    if array_ndims(secilen_unsurlar)
         is distinct from 1
       or array_lower(secilen_unsurlar, 1)
         is distinct from 1
       or cardinality(secilen_unsurlar)
         is distinct from 7
    then
      raise exception using
        errcode = '22023',
        message = 'THEIA_RITUAL_INVALID_ELEMENTS';
    end if;

  end if;


  -- 5. Validate existential compass.

  if secilen_pusula is not null then

    if array_ndims(secilen_pusula)
         is distinct from 1
       or array_lower(secilen_pusula, 1)
         is distinct from 1
       or cardinality(secilen_pusula)
         is distinct from 7
       or not (
         array_remove(secilen_pusula, null)
         <@ array[-100,-50,0,50,100]::smallint[]
       )
    then
      raise exception using
        errcode = '22023',
        message = 'THEIA_RITUAL_INVALID_COMPASS';
    end if;

  end if;


  -- 6. Read and verify current Atlas revision.

  select a.*
  into eski
  from public.persona_atlaslari a
  where a.persona_id = hedef;

  if coalesce(eski.revizyon, 0) <> beklenen then

    raise exception using
      errcode = 'PT409',
      message = 'THEIA_ATLAS_CONFLICT';

  end if;


  -- 7. Establish current identity defaults.

  arketipler := coalesce(
    eski.arketipler,
    array[null,null,null]::public.atlas_arketip[]
  );

  unsurlar := coalesce(
    eski.unsurlar,
    array[
      null,null,null,null,null,null,null
    ]::public.atlas_unsur_durumu[]
  );

  pusula := coalesce(
    eski.pusula,
    array[
      null,null,null,null,null,null,null
    ]::smallint[]
  );

  arketip_paylas := coalesce(
    eski.arketip_paylas,
    array[false,false,false]
  );

  unsur_paylas := coalesce(
    eski.unsur_paylas,
    false
  );

  pusula_paylas := coalesce(
    eski.pusula_paylas,
    false
  );


  -- 8. Apply approved archetype changes.
  -- Changed roles become private.
  -- Unchanged roles retain sharing preferences.

  if secilen_arketipler is not null then

    for i in 1..3 loop

      if arketipler[i]
         is distinct from secilen_arketipler[i]
      then
        arketip_paylas[i] := false;
      end if;

    end loop;

    arketipler := secilen_arketipler;

  end if;


  -- 9. Apply approved element changes.

  if secilen_unsurlar is not null then

    if unsurlar is distinct from secilen_unsurlar then
      unsur_paylas := false;
    end if;

    unsurlar := secilen_unsurlar;

  end if;


  -- 10. Apply approved compass changes.

  if secilen_pusula is not null then

    if pusula is distinct from secilen_pusula then
      pusula_paylas := false;
    end if;

    pusula := secilen_pusula;

  end if;


  -- 11. No meaningful change means no revision.

  if (
    arketipler,
    arketip_paylas,
    unsurlar,
    unsur_paylas,
    pusula,
    pusula_paylas
  )
  is not distinct from (
    coalesce(
      eski.arketipler,
      array[null,null,null]::public.atlas_arketip[]
    ),
    coalesce(
      eski.arketip_paylas,
      array[false,false,false]
    ),
    coalesce(
      eski.unsurlar,
      array[
        null,null,null,null,null,null,null
      ]::public.atlas_unsur_durumu[]
    ),
    coalesce(eski.unsur_paylas, false),
    coalesce(
      eski.pusula,
      array[
        null,null,null,null,null,null,null
      ]::smallint[]
    ),
    coalesce(eski.pusula_paylas, false)
  )
  then

    return beklenen;

  end if;


  -- 12. Atomic Atlas update.

  insert into public.persona_atlaslari as a (
    persona_id,
    arketipler,
    arketip_paylas,
    unsurlar,
    unsur_paylas,
    pusula,
    pusula_paylas,
    revizyon
  )
  values (
    hedef,
    arketipler,
    arketip_paylas,
    unsurlar,
    unsur_paylas,
    pusula,
    pusula_paylas,
    beklenen + 1
  )

  on conflict (persona_id)
  do update set

    arketipler = excluded.arketipler,
    arketip_paylas = excluded.arketip_paylas,

    unsurlar = excluded.unsurlar,
    unsur_paylas = excluded.unsur_paylas,

    pusula = excluded.pusula,
    pusula_paylas = excluded.pusula_paylas,

    revizyon = excluded.revizyon,
    updated_at = now()

  returning a.* into yeni;


  -- 13. One complete revision snapshot.

  insert into public.persona_atlas_revizyonlari (
    persona_id,
    revizyon,
    icerik
  )
  values (
    hedef,
    yeni.revizyon,
    to_jsonb(yeni) - array[
      'persona_id',
      'revizyon',
      'created_at',
      'updated_at'
    ]
  );


  return yeni.revizyon;

end;

$function$;


-- 14. Restrict execution privileges.

revoke all on function
  public.persona_atlas_rituel_kaydet(
    uuid,
    integer,
    public.atlas_arketip[],
    public.atlas_unsur_durumu[],
    smallint[]
  )
from public, anon, authenticated;


grant execute on function
  public.persona_atlas_rituel_kaydet(
    uuid,
    integer,
    public.atlas_arketip[],
    public.atlas_unsur_durumu[],
    smallint[]
  )
to authenticated;


commit;
