begin;

do $test$

declare

  hedef uuid :=
    '812d8e98-1df5-4b5a-93e1-dba436c9e7d8';

  sahip uuid;

  eski public.persona_atlaslari%rowtype;
  yeni public.persona_atlaslari%rowtype;

  yeni_arketipler public.atlas_arketip[];
  yeni_unsurlar public.atlas_unsur_durumu[];
  yeni_pusula smallint[];

  sonuc integer;
  rev integer;

  eski_gecmis bigint;
  yeni_gecmis bigint;

begin

  -- Locate the existing QA persona.

  select kullanici_id
  into sahip
  from public.karakterler
  where id = hedef;

  if sahip is null then
    raise exception 'QA persona not found';
  end if;

  perform set_config(
    'request.jwt.claim.sub',
    sahip::text,
    true
  );

  select *
  into strict eski
  from public.persona_atlaslari
  where persona_id = hedef;

  rev := eski.revizyon;

  select count(*)
  into eski_gecmis
  from public.persona_atlas_revizyonlari
  where persona_id = hedef;


  -- TEST 1: No-op does not create a revision.

  sonuc := public.persona_atlas_rituel_kaydet(
    hedef,
    rev,
    eski.arketipler,
    eski.unsurlar,
    eski.pusula
  );

  if sonuc <> rev then
    raise exception 'FAIL 1: No-op revision';
  end if;

  raise notice 'PASS 1: No-op';


  -- TEST 2: Atomic update of all three components.

  yeni_arketipler :=
    array['sage','creator','explorer']
      ::public.atlas_arketip[];

  yeni_unsurlar :=
    array[
      'baskin',
      'eslik',
      'ortuk',
      'gelisen',
      null,
      null,
      null
    ]::public.atlas_unsur_durumu[];

  yeni_pusula :=
    array[-100,-50,0,50,100,null,0]
      ::smallint[];

  if yeni_pusula is not distinct from eski.pusula then
    yeni_pusula[1] := 100;
  end if;

  sonuc := public.persona_atlas_rituel_kaydet(
    hedef,
    rev,
    yeni_arketipler,
    yeni_unsurlar,
    yeni_pusula
  );

  if sonuc <> rev + 1 then
    raise exception 'FAIL 2: Atomic revision';
  end if;

  select *
  into strict yeni
  from public.persona_atlaslari
  where persona_id = hedef;

  if yeni.arketipler is distinct from yeni_arketipler
     or yeni.unsurlar is distinct from yeni_unsurlar
     or yeni.pusula is distinct from yeni_pusula
  then
    raise exception 'FAIL 2: Identity mismatch';
  end if;

  raise notice 'PASS 2: Atomic update';


  -- TEST 3: Other Atlas fields remain unchanged.

  if (
    to_jsonb(eski) - array[
      'arketipler',
      'arketip_paylas',
      'unsurlar',
      'unsur_paylas',
      'pusula',
      'pusula_paylas',
      'revizyon',
      'updated_at'
    ]
  ) is distinct from (
    to_jsonb(yeni) - array[
      'arketipler',
      'arketip_paylas',
      'unsurlar',
      'unsur_paylas',
      'pusula',
      'pusula_paylas',
      'revizyon',
      'updated_at'
    ]
  ) then
    raise exception 'FAIL 3: Unrelated fields changed';
  end if;

  raise notice 'PASS 3: Other fields preserved';


  -- TEST 4: Changed components remain private.

  for i in 1..3 loop

    if eski.arketipler[i]
       is distinct from yeni.arketipler[i]
       and yeni.arketip_paylas[i]
    then
      raise exception 'FAIL 4: Archetype privacy';
    end if;

  end loop;

  if eski.unsurlar is distinct from yeni.unsurlar
     and yeni.unsur_paylas
  then
    raise exception 'FAIL 4: Element privacy';
  end if;

  if eski.pusula is distinct from yeni.pusula
     and yeni.pusula_paylas
  then
    raise exception 'FAIL 4: Compass privacy';
  end if;

  raise notice 'PASS 4: Privacy';


  -- TEST 5: Exactly one new history entry.

  select count(*)
  into yeni_gecmis
  from public.persona_atlas_revizyonlari
  where persona_id = hedef;

  if yeni_gecmis <> eski_gecmis + 1 then
    raise exception 'FAIL 5: History count';
  end if;

  raise notice 'PASS 5: Single history entry';


  -- TEST 6: Stale revision is rejected.

  begin

    perform public.persona_atlas_rituel_kaydet(
      hedef,
      rev,
      yeni_arketipler,
      null,
      null
    );

    raise exception 'FAIL 6: Stale revision accepted';

  exception
    when sqlstate 'PT409' then
      raise notice 'PASS 6: Stale revision rejected';
  end;


  -- TEST 7: Duplicate archetypes are rejected.

  begin

    perform public.persona_atlas_rituel_kaydet(
      hedef,
      rev + 1,
      array['sage','sage',null]
        ::public.atlas_arketip[],
      null,
      null
    );

    raise exception 'FAIL 7: Duplicate accepted';

  exception
    when sqlstate '22023' then
      raise notice 'PASS 7: Duplicate rejected';
  end;


  -- TEST 8: Invalid compass value is rejected.

  begin

    perform public.persona_atlas_rituel_kaydet(
      hedef,
      rev + 1,
      null,
      null,
      array[25,0,0,0,0,0,0]::smallint[]
    );

    raise exception 'FAIL 8: Invalid compass accepted';

  exception
    when sqlstate '22023' then
      raise notice 'PASS 8: Invalid compass rejected';
  end;


  -- TEST 9: Unauthorized owner is rejected.

  perform set_config(
    'request.jwt.claim.sub',
    '00000000-0000-0000-0000-000000000001',
    true
  );

  begin

    perform public.persona_atlas_rituel_kaydet(
      hedef,
      rev + 1,
      yeni_arketipler,
      null,
      null
    );

    raise exception 'FAIL 9: Unauthorized access';

  exception
    when sqlstate '42501' then
      raise notice 'PASS 9: Unauthorized access rejected';
  end;


  raise notice 'ALL 9 RITUAL TESTS PASSED';

end;

$test$;

select '9/9 tests passed' as sonuc;

rollback;