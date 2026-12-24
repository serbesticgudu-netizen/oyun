begin;
alter table e4.anlati add column durum text not null default 'taslak' check(durum in ('taslak','bekliyor','iade','muhurlu','ozel','geri_inceleme')),
 add column gerekce text;
create unique index anlati_tek_sonraki on e4.anlati(onceki) where onceki is not null;
create table e4.anlati_karar(id uuid primary key default gen_random_uuid(),anlati uuid not null references e4.anlati on delete cascade,aktor uuid not null references public.profiles, karar text not null, gerekce text, tarih timestamptz not null default now());

create table e4.itiraz(id uuid primary key default gen_random_uuid(),anlati uuid not null references e4.anlati,persona uuid not null references public.karakterler, tur text not null check(tur in ('serh','itiraz')),metin text not null check(btrim(metin)<>''),tarih timestamptz not null default now(),sonuc text,gerekce text, yetkili uuid references public.profiles);
-- A pending successor never supersedes a sealed version.
create function e4.anlati_etkin(hedef uuid) returns boolean language sql stable set search_path='' as $$
 with recursive zincir as (
 select id,durum from e4.anlati where onceki=hedef
 union all select a.id,a.durum from e4.anlati a join zincir z on a.onceki=z.id
 ) select not exists(select from zincir where durum in ('muhurlu','ozel'))
$$;
create function e4.anlati_okur(a e4.anlati) returns boolean language sql stable security definer set search_path='' as $$
 select (a.iz is null or e4.iz_okur(a.iz)) and (public.is_admin() or exists(select from public.karakterler k where k.id=a.persona and k.kullanici_id=auth.uid()) or (a.durum='muhurlu' and e4.okur(a.kapsam)))
$$;
create function public.e4_anlati_yaz(tur text,metin text,tarih timestamptz,iz uuid default null,onceki uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare k uuid; s uuid; a uuid;
begin
 select id into strict k from public.karakterler where kullanici_id=auth.uid();
 if iz is not null and not exists(select from e4.iz i where i.id=e4_anlati_yaz.iz and i.persona=k and e4.iz_okur(i.id)) then raise exception 'yetki_yok'; end if;
 if onceki is not null and not exists(select from e4.anlati x where x.id=e4_anlati_yaz.onceki and x.persona=k and x.tur=e4_anlati_yaz.tur and x.iz is not distinct from e4_anlati_yaz.iz and x.durum in ('muhurlu','ozel','iade')) then raise exception 'surum_gecersiz'; end if;
 insert into e4.kapsam(sahip) values(k) returning id into s;
 insert into e4.anlati(persona,iz,tur,onceki,metin,olay_at,kapsam) values(k,iz,tur,onceki,metin,tarih,s) returning id into a;
 return a;
end $$;
create function public.e4_anlati_sun(hedef uuid,kapsam text,kisiler uuid[] default '{}',filtre text default null) returns void language plpgsql security definer set search_path='' as $$
declare a e4.anlati;
begin
 select x.* into strict a from e4.anlati x join public.karakterler k on k.id=x.persona where x.id=hedef and k.kullanici_id=auth.uid() for update of x;
 if a.durum not in ('taslak','iade','ozel') then raise exception 'durum_gecersiz'; end if;
 perform e4.paylas(a.kapsam,kapsam,kisiler,filtre);
 update e4.anlati set durum=case when e4_anlati_sun.kapsam='kisisel' and a.tur in ('yorum','niyet') then 'ozel' else 'bekliyor' end,gerekce=null where id=hedef;
end $$;
create function public.e4_anlati_karar(hedef uuid,karar text,neden text default null) returns void language plpgsql security definer set search_path='' as $$
begin
 perform e4.yonetici();
 if karar not in ('muhurlu','iade') or (karar='iade' and coalesce(btrim(neden),'')='') then raise exception 'karar_gecersiz'; end if;
 update e4.anlati set durum=e4_anlati_karar.karar,gerekce=neden,muhur_at=case when karar='muhurlu' then now() end,muhurleyen=case when karar='muhurlu' then auth.uid() end where id=hedef and durum in ('bekliyor','geri_inceleme');
 if not found then raise exception 'durum_gecersiz'; end if;
 insert into e4.anlati_karar(anlati,aktor,karar,gerekce) values(hedef,auth.uid(),karar,neden);
end $$;
create function public.e4_anlati_liste(hedef uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'tur',a.tur,'metin',a.metin,'olay_at',a.olay_at,'yazim_at',a.yazim_at,'durum',a.durum,'onceki',a.onceki,'iz',a.iz,'gerekce',a.gerekce,'etkin',e4.anlati_etkin(a.id)) order by a.yazim_at desc),'[]')
 from e4.anlati a where e4.anlati_okur(a) and (a.persona=hedef or (hedef is null and (public.is_admin() or exists(select from public.karakterler k where k.id=a.persona and k.kullanici_id=auth.uid()))))
$$;
create function public.e4_itiraz_yaz(hedef uuid,tur text,metin text) returns uuid language plpgsql security definer set search_path='' as $$
declare k uuid; sonuc uuid;
begin
 select id into strict k from public.karakterler where kullanici_id=auth.uid();
 if not exists(select from e4.anlati a where a.id=hedef and e4.anlati_okur(a) and a.durum='muhurlu') then raise exception 'yetki_yok'; end if;
 insert into e4.itiraz(anlati,persona,tur,metin) values(hedef,k,tur,metin) returning id into sonuc;
 return sonuc;
end $$;
create function public.e4_itiraz_karar(hedef uuid,karar text,neden text) returns void language plpgsql security definer set search_path='' as $$
declare a uuid;
begin
 perform e4.yonetici();
 if karar not in ('ret','iade','geri_inceleme','daralt') or coalesce(btrim(neden),'')='' then raise exception 'karar_gecersiz'; end if;
 update e4.itiraz set sonuc=karar,gerekce=neden,yetkili=auth.uid() where id=hedef and sonuc is null returning anlati into a;
 if not found then raise exception 'durum_gecersiz'; end if;
 if karar in ('iade','geri_inceleme') then update e4.anlati set durum=e4_itiraz_karar.karar,muhur_at=null,muhurleyen=null,gerekce=neden where id=a;
 elsif karar='daralt' then perform e4.paylas((select kapsam from e4.anlati where id=a),'kisisel','{}',null); end if;
end $$;
create function public.e4_itiraz_liste() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(i) - 'yetkili'),'[]') from e4.itiraz i where public.is_admin() or exists(select from public.karakterler k where k.id=i.persona and k.kullanici_id=auth.uid())
$$;
create or replace function public.e4_anlatilar(hedef_persona uuid) returns table(id uuid,iz uuid,tur text,metin text,olay_at timestamptz,yazim_at timestamptz,muhurlu boolean)
language sql stable security definer set search_path='' as $$
 select a.id,a.iz,a.tur,a.metin,a.olay_at,a.yazim_at,a.muhur_at is not null from e4.anlati a where a.persona=hedef_persona and e4.anlati_okur(a) and e4.anlati_etkin(a.id)
$$;
create function public.e4_anlati_sil(hedef uuid) returns void language plpgsql security definer set search_path='' as $$
declare s uuid;
begin
 delete from e4.anlati a using public.karakterler k where a.id=hedef and k.id=a.persona and k.kullanici_id=auth.uid()
 and a.durum in ('taslak','iade','ozel') and not exists(select from e4.anlati_karar h where h.anlati=a.id and h.karar='muhurlu')
 returning a.kapsam into s;
 if not found then raise exception 'silme_yok';end if;
 delete from e4.kapsam where id=s;
end $$;
create table e4.anlati_etiket(id uuid primary key default gen_random_uuid(),ad text unique not null);
create table e4.anlati_etiket_bag(anlati uuid references e4.anlati,etiket uuid references e4.anlati_etiket,primary key(anlati,etiket));
create table e4.anlati_bag(persona uuid references public.karakterler, kaynak uuid references e4.anlati, hedef uuid references e4.anlati, aciklama text, primary key(persona,kaynak,hedef),check(kaynak<>hedef));
create table e4.anlati_onem(persona uuid references public.karakterler,anlati uuid references e4.anlati,primary key(persona,anlati));
create function public.e4_anlati_isaret(hedef uuid,onem boolean,etiket uuid default null,bag uuid default null,aciklama text default null) returns void language plpgsql security definer set search_path='' as $$
declare k uuid;
begin
 select id into strict k from public.karakterler where kullanici_id=auth.uid();
 if not exists(select from e4.anlati a where a.id=hedef and a.persona=k and e4.anlati_okur(a)) then raise exception 'yetki_yok';end if;
 if onem then insert into e4.anlati_onem values(k,hedef) on conflict do nothing;else delete from e4.anlati_onem where persona=k and anlati=hedef;end if;
 if etiket is not null then insert into e4.anlati_etiket_bag values(hedef,etiket) on conflict do nothing;end if;
 if bag is not null then
 if not exists(select from e4.anlati a where a.id=bag and e4.anlati_okur(a)) then raise exception 'yetki_yok';end if;
 insert into e4.anlati_bag values(k,hedef,bag,aciklama) on conflict do nothing;end if;
end $$;
revoke all on function public.e4_anlati_sil(uuid),public.e4_anlati_isaret(uuid,boolean,uuid,uuid,text) from public,anon;
grant execute on function public.e4_anlati_sil(uuid),public.e4_anlati_isaret(uuid,boolean,uuid,uuid,text) to authenticated;
revoke all on all tables in schema e4 from public,anon,authenticated;
do $$declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('e4_anlati_yaz','e4_anlati_sun','e4_anlati_karar','e4_anlati_liste','e4_itiraz_yaz','e4_itiraz_karar','e4_itiraz_liste') loop execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;end$$;
commit;
