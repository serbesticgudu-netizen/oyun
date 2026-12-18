begin;

create type public.atlas_arketip as enum
  ('sage','mystic','explorer','ruler','warrior','rebel','lover','healer','guardian','creator','alchemist','jester');
create type public.atlas_unsur_durumu as enum ('ortuk','eslik','baskin','gelisen');

-- Fixed order: dominant/secondary/emerging and Gaia/Hydor/Aer/Pyr/Phos/Skia/Aither.
alter table public.persona_atlaslari
  add column arketipler public.atlas_arketip[] not null default array[null,null,null]::public.atlas_arketip[],
  add column arketip_paylas boolean[] not null default array[false,false,false],
  add column unsurlar public.atlas_unsur_durumu[] not null default array[null,null,null,null,null,null,null]::public.atlas_unsur_durumu[],
  add column unsur_paylas boolean not null default false,
  add constraint atlas_arketipler_shape check (array_ndims(arketipler)=1 and array_lower(arketipler,1)=1 and cardinality(arketipler)=3),
  add constraint atlas_arketipler_unique check (arketipler[1]<>arketipler[2] and arketipler[1]<>arketipler[3] and arketipler[2]<>arketipler[3]),
  add constraint atlas_arketip_paylas_shape check (
    array_ndims(arketip_paylas)=1 and array_lower(arketip_paylas,1)=1
    and cardinality(arketip_paylas)=3 and array_position(arketip_paylas,null) is null
  ),
  add constraint atlas_unsurlar_shape check (array_ndims(unsurlar)=1 and array_lower(unsurlar,1)=1 and cardinality(unsurlar)=7);

create function public.persona_atlas_rezonans_oku(hedef uuid)
returns table (
  sahip boolean, revizyon integer, arketipler public.atlas_arketip[], arketip_paylas boolean[],
  unsurlar public.atlas_unsur_durumu[], unsur_paylas boolean
)
language sql stable security definer set search_path = ''
as $$
  select p.sahip, p.revizyon,
         array[
           case when p.sahip or a.arketip_paylas[1] then a.arketipler[1] end,
           case when p.sahip or a.arketip_paylas[2] then a.arketipler[2] end,
           case when p.sahip or a.arketip_paylas[3] then a.arketipler[3] end
         ],
         case when p.sahip then coalesce(a.arketip_paylas,array[false,false,false]) end,
         case when p.sahip or a.unsur_paylas then coalesce(a.unsurlar,array[null,null,null,null,null,null,null]::public.atlas_unsur_durumu[]) end,
         case when p.sahip then coalesce(a.unsur_paylas,false) end
    from public.persona_atlas_oku(hedef) p
    left join public.persona_atlaslari a on a.persona_id=p.persona_id;
$$;

create function public.persona_atlas_rezonans_kaydet(
  hedef uuid, beklenen integer, secilen_arketipler public.atlas_arketip[], paylas_arketipler boolean[],
  secilen_unsurlar public.atlas_unsur_durumu[], paylas_unsurlar boolean
)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  eski public.persona_atlaslari%rowtype;
  yeni public.persona_atlaslari%rowtype;
  arketip_varsayilan public.atlas_arketip[] := array[null,null,null]::public.atlas_arketip[];
  unsur_varsayilan public.atlas_unsur_durumu[] := array[null,null,null,null,null,null,null]::public.atlas_unsur_durumu[];
begin
  perform 1 from public.karakterler k
   where k.id=hedef and k.kullanici_id=(select auth.uid()) for update;
  if not found then
    raise exception using errcode='42501', message='THEIA_ATLAS_FORBIDDEN';
  end if;
  if beklenen is null or beklenen < 0 or paylas_unsurlar is null
     or array_ndims(secilen_arketipler) is distinct from 1 or array_lower(secilen_arketipler,1) is distinct from 1
     or cardinality(secilen_arketipler) is distinct from 3
     or array_ndims(paylas_arketipler) is distinct from 1 or array_lower(paylas_arketipler,1) is distinct from 1
     or cardinality(paylas_arketipler) is distinct from 3 or array_position(paylas_arketipler,null) is not null
     or array_ndims(secilen_unsurlar) is distinct from 1 or array_lower(secilen_unsurlar,1) is distinct from 1
     or cardinality(secilen_unsurlar) is distinct from 7 then
    raise exception using errcode='22023', message='THEIA_ATLAS_INVALID';
  end if;
  if secilen_arketipler[1]=secilen_arketipler[2] or secilen_arketipler[1]=secilen_arketipler[3]
     or secilen_arketipler[2]=secilen_arketipler[3] then
    raise exception using errcode='22023', message='THEIA_ATLAS_DUPLICATE_ARCHETYPE';
  end if;

  select a.* into eski from public.persona_atlaslari a where a.persona_id=hedef;
  if coalesce(eski.revizyon,0) <> beklenen then
    raise exception using errcode='PT409', message='THEIA_ATLAS_CONFLICT';
  end if;

  paylas_arketipler := array[
    paylas_arketipler[1] and secilen_arketipler[1] is not null,
    paylas_arketipler[2] and secilen_arketipler[2] is not null,
    paylas_arketipler[3] and secilen_arketipler[3] is not null
  ];
  paylas_unsurlar := paylas_unsurlar and cardinality(array_remove(secilen_unsurlar,null)) > 0;
  if (secilen_arketipler,paylas_arketipler,secilen_unsurlar,paylas_unsurlar)
     is not distinct from (coalesce(eski.arketipler,arketip_varsayilan),coalesce(eski.arketip_paylas,array[false,false,false]),
                           coalesce(eski.unsurlar,unsur_varsayilan),coalesce(eski.unsur_paylas,false)) then
    return beklenen;
  end if;

  insert into public.persona_atlaslari as a (persona_id,arketipler,arketip_paylas,unsurlar,unsur_paylas,revizyon)
  values (hedef,secilen_arketipler,paylas_arketipler,secilen_unsurlar,paylas_unsurlar,beklenen+1)
  on conflict (persona_id) do update set
    arketipler=excluded.arketipler, arketip_paylas=excluded.arketip_paylas,
    unsurlar=excluded.unsurlar, unsur_paylas=excluded.unsur_paylas, revizyon=excluded.revizyon,updated_at=now()
  returning a.* into yeni;

  insert into public.persona_atlas_revizyonlari (persona_id,revizyon,icerik)
  values (hedef,yeni.revizyon,to_jsonb(yeni)-array['persona_id','revizyon','created_at','updated_at']);
  return yeni.revizyon;
end;
$$;

revoke all on function public.persona_atlas_rezonans_oku(uuid),
  public.persona_atlas_rezonans_kaydet(uuid,integer,public.atlas_arketip[],boolean[],public.atlas_unsur_durumu[],boolean)
  from public, anon, authenticated;
grant execute on function public.persona_atlas_rezonans_oku(uuid),
  public.persona_atlas_rezonans_kaydet(uuid,integer,public.atlas_arketip[],boolean[],public.atlas_unsur_durumu[],boolean)
  to authenticated;
notify pgrst,'reload schema';

commit;
