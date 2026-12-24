begin;
alter table e4.anlati_onem add column gorunur boolean not null default false;
alter table e4.anlati add column gerceklesen_iz uuid references e4.iz, add column serh_ana uuid references e4.anlati;
alter table e4.anlati_etiket_bag drop constraint anlati_etiket_bag_anlati_fkey, add foreign key(anlati) references e4.anlati on delete cascade;
alter table e4.anlati_onem drop constraint anlati_onem_anlati_fkey, add foreign key(anlati) references e4.anlati on delete cascade;
alter table e4.anlati_bag drop constraint anlati_bag_kaynak_fkey, add foreign key(kaynak) references e4.anlati on delete cascade,
 drop constraint anlati_bag_hedef_fkey, add foreign key(hedef) references e4.anlati on delete cascade;
create or replace function e4.anlati_etkin(hedef uuid) returns boolean language sql stable set search_path='' as $$
 with recursive zincir as (
 select id,durum from e4.anlati where onceki=hedef
 union all select a.id,a.durum from e4.anlati a join zincir z on a.onceki=z.id
 ) select exists(select from e4.anlati where id=hedef and durum in ('muhurlu','ozel'))
 and not exists(select from zincir where durum in ('muhurlu','ozel'))
$$;
-- Recursive anchor checks restrict commentary to the parent visibility.
create or replace function e4.anlati_okur(a e4.anlati) returns boolean language plpgsql stable security definer set search_path='' as $$
declare ana e4.anlati;
begin
 if a.serh_ana is not null then
  select * into ana from e4.anlati where id=a.serh_ana;
  if not found or not e4.anlati_okur(ana) then return false;end if;
 end if;
 return (a.iz is null or e4.iz_okur(a.iz)) and (public.is_admin() or exists(select from public.karakterler k where k.id=a.persona and k.kullanici_id=auth.uid()) or (a.durum='muhurlu' and e4.okur(a.kapsam)));
end $$;
create or replace function public.e4_anlati_liste(hedef uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'tur',a.tur,'metin',a.metin,'olay_at',a.olay_at,'yazim_at',a.yazim_at,'durum',a.durum,'onceki',a.onceki,'iz',a.iz,'gerekce',a.gerekce,'etkin',e4.anlati_etkin(a.id),'onem',exists(select from e4.anlati_onem m where m.anlati=a.id and (m.gorunur or exists(select from public.karakterler k where k.id=m.persona and k.kullanici_id=auth.uid()) or public.is_admin())),'etiketler',(select coalesce(jsonb_agg(t.ad),'[]') from e4.anlati_etiket_bag b join e4.anlati_etiket t on t.id=b.etiket where b.anlati=a.id),'baglar',(select coalesce(jsonb_agg(b.hedef),'[]') from e4.anlati_bag b join e4.anlati h on h.id=b.hedef where b.kaynak=a.id and e4.anlati_okur(h)),'gerceklesen_iz',case when e4.iz_okur(a.gerceklesen_iz) then a.gerceklesen_iz end) order by a.yazim_at desc),'[]')
 from e4.anlati a where e4.anlati_okur(a) and (a.persona=hedef or (hedef is null and (public.is_admin() or exists(select from public.karakterler k where k.id=a.persona and k.kullanici_id=auth.uid()))))
$$;
create or replace function public.e4_anlati_yaz(tur text,metin text,tarih timestamptz,iz uuid default null,onceki uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare k uuid; s uuid; a uuid;
begin
 select id into strict k from public.karakterler where kullanici_id=auth.uid();
 if iz is not null and not exists(select from e4.iz i where i.id=e4_anlati_yaz.iz and i.persona=k and e4.iz_okur(i.id)) then raise exception 'yetki_yok'; end if;
 if onceki is not null and not exists(select from e4.anlati x where x.id=e4_anlati_yaz.onceki and x.persona=k and x.tur=e4_anlati_yaz.tur and x.iz is not distinct from e4_anlati_yaz.iz and x.durum in ('muhurlu','ozel','iade')) then raise exception 'surum_gecersiz'; end if;
 insert into e4.kapsam(sahip) values(k) returning id into s;
 insert into e4.anlati(persona,iz,tur,onceki,metin,olay_at,kapsam,serh_ana) values(k,iz,tur,onceki,metin,tarih,s,(select x.serh_ana from e4.anlati x where x.id=e4_anlati_yaz.onceki)) returning id into a;
 return a;
end $$;
create function public.e4_etiketler(ad text default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'yetki_yok';end if;
 if ad is not null then perform e4.yonetici();insert into e4.anlati_etiket(ad) values(btrim(ad)) on conflict do nothing;end if;
 return coalesce((select jsonb_agg(to_jsonb(t) order by t.ad) from e4.anlati_etiket t),'[]');
end $$;
create function public.e4_anlati_onem(hedef uuid,gorunur boolean) returns void language plpgsql security definer set search_path='' as $$
declare k uuid;
begin
 select a.persona into strict k from e4.anlati a join public.karakterler p on p.id=a.persona where a.id=hedef and p.kullanici_id=auth.uid();
 insert into e4.anlati_onem values(k,hedef,gorunur) on conflict(persona,anlati) do update set gorunur=excluded.gorunur;
end $$;
create function public.e4_niyet_bagla(hedef uuid,iz uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update e4.anlati a set gerceklesen_iz=e4_niyet_bagla.iz where a.id=hedef and a.tur='niyet' and exists(select from public.karakterler k where k.id=a.persona and k.kullanici_id=auth.uid()) and exists(select from e4.iz i where i.id=e4_niyet_bagla.iz and i.persona=a.persona and e4.iz_okur(i.id));
 if not found then raise exception 'yetki_yok';end if;
end $$;
create function public.e4_serh_yaz(hedef uuid,metin text) returns uuid language plpgsql security definer set search_path='' as $$
declare k uuid; s uuid; a uuid;
begin
 select id into strict k from public.karakterler where kullanici_id=auth.uid();
 if not exists(select from e4.anlati x where x.id=hedef and x.durum='muhurlu' and e4.anlati_okur(x)) then raise exception 'yetki_yok';end if;
 insert into e4.kapsam(sahip) values(k) returning id into s;
 insert into e4.anlati(persona,tur,metin,kapsam,serh_ana) values(k,'ani',metin,s,hedef) returning id into a;
 return a;
end $$;
create function public.e4_anlati_iliskiler(hedef uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a e4.anlati;
begin
 select * into strict a from e4.anlati where id=hedef;
 if not e4.anlati_okur(a) then raise exception 'yetki_yok';end if;
 return jsonb_build_object('serhler',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'metin',x.metin,'durum',x.durum)),'[]') from e4.anlati x where x.serh_ana=hedef and e4.anlati_okur(x)),
 'kararlar',(select coalesce(jsonb_agg(jsonb_build_object('karar',h.karar,'gerekce',h.gerekce,'tarih',h.tarih) order by h.tarih),'[]') from e4.anlati_karar h where h.anlati=hedef and (public.is_admin() or exists(select from public.karakterler k where k.id=a.persona and k.kullanici_id=auth.uid()))));
end $$;
create or replace function public.e4_itiraz_liste() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(i)-'yetkili'),'[]') from e4.itiraz i join e4.anlati a on a.id=i.anlati where public.is_admin() or exists(select from public.karakterler k where k.id=i.persona and k.kullanici_id=auth.uid()) or exists(select from public.karakterler k where k.id=a.persona and k.kullanici_id=auth.uid())
$$;
do $$declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('e4_etiketler','e4_anlati_onem','e4_niyet_bagla','e4_serh_yaz','e4_anlati_iliskiler') loop execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;end$$;
commit;
