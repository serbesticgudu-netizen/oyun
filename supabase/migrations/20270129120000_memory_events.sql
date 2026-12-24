begin;
-- Bir kaynak kimliği tek doğrulanmış olayı temsil eder. Değişiklikler ayrı satırlardır.
create table e4.olay(
 id uuid primary key default gen_random_uuid(),
 kaynak_turu text not null check(btrim(kaynak_turu)<>''),
 kaynak_id uuid not null,
 aile text not null check(aile in ('yasanmislik','donusum','theia_izi')),
 olay_at timestamptz not null,
 kayit_at timestamptz not null default now(),
 dogrulayan uuid not null references public.profiles,
 kanit text not null check(btrim(kanit)<>''),
 kapsam uuid not null unique references e4.kapsam,
 unique(kaynak_turu,kaynak_id)
);
create table e4.surum(
 olay uuid references e4.olay, no integer, baslik text not null check(btrim(baslik)<>''),
 durum text not null check(durum in ('gecerli','baglanti_kapali','iptal')),
 gerekce text not null check(btrim(gerekce)<>''), yetkili uuid not null references public.profiles,
 tarih timestamptz not null default now(), primary key(olay,no)
);
-- Katılımcı satırı aynı zamanda kalıcı teslim talebidir.
create table e4.ozne(
 olay uuid references e4.olay, persona uuid references public.karakterler,
 primary key(olay,persona)
);
create table e4.iz(
 id uuid primary key default gen_random_uuid(), olay uuid not null, persona uuid not null,
 kayit_at timestamptz not null default now(), daraltma uuid unique references e4.kapsam,
 unique(olay,persona), foreign key(olay,persona) references e4.ozne
);
-- Kişisel Anılar ailesi. Metin ve mühür bilgisi nesnel olaydan ayrıdır.
create table e4.anlati(
 id uuid primary key default gen_random_uuid(), persona uuid not null references public.karakterler,
 iz uuid references e4.iz, tur text not null check(tur in ('ani','yorum','niyet')),
 onceki uuid references e4.anlati, metin text not null check(btrim(metin)<>''),
 olay_at timestamptz, yazim_at timestamptz not null default now(),
 kapsam uuid unique not null references e4.kapsam,
 muhur_at timestamptz, muhurleyen uuid references public.profiles,
 check((muhur_at is null)=(muhurleyen is null)),check((tur='yorum')=(iz is not null))
);
create function e4.yonetici() returns void language plpgsql stable set search_path='' as $$
begin
 if not coalesce(public.is_admin(),false) or auth.uid() is null then raise exception 'yetki_yok' using errcode='42501'; end if;
end $$;

-- Yetkili kaynak doğrulaması. Alan adaptörleri aynı işleme bağlanabilir.
create function public.e4_olay_dogrula(tur text,kaynak uuid,aile text,tarih timestamptz,
 baslik text,kanit text,ozneler uuid[],gorunum text default 'kisisel',secim uuid[] default '{}',filtre text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare o uuid; s uuid;
begin
 perform e4.yonetici();
 if tarih>clock_timestamp() or coalesce(cardinality(ozneler),0)=0 then raise exception 'gecersiz_olay'; end if;
 perform pg_advisory_xact_lock(hashtextextended(tur||kaynak::text,0));
 select id into o from e4.olay where kaynak_turu=tur and kaynak_id=kaynak;
 if found then
  if not (select array_agg(persona order by persona) from e4.ozne where olay=o) =
    array(select distinct x from unnest(ozneler) x order by x) then raise exception 'ozne_uyusmazligi'; end if;
  return o;
 end if;
 insert into e4.kapsam default values returning id into s;
 perform e4.paylas(s,gorunum,secim,filtre);
 insert into e4.olay(kaynak_turu,kaynak_id,aile,olay_at,dogrulayan,kanit,kapsam)
 values(tur,kaynak,aile,tarih,auth.uid(),kanit,s) returning id into o;
 insert into e4.surum(olay,no,baslik,durum,gerekce,yetkili) values(o,1,baslik,'gecerli','İlk doğrulama',auth.uid());
 insert into e4.ozne(olay,persona) select distinct o,x from unnest(ozneler) x;
 return o;
end $$;
create function public.e4_olay_duzelt(hedef uuid,yeni_baslik text,yeni_durum text,neden text)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform e4.yonetici();
 perform 1 from e4.olay where id=hedef for update;
 insert into e4.surum(olay,no,baslik,durum,gerekce,yetkili)
 select hedef,max(no)+1,yeni_baslik,yeni_durum,neden,auth.uid() from e4.surum where olay=hedef;
end $$;
create function public.e4_kaynak_kapsami(hedef uuid,yeni text,kisiler uuid[],filtre text)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform e4.yonetici();
 perform e4.paylas((select kapsam from e4.olay where id=hedef),yeni,kisiler,filtre);
end $$;
create function public.e4_iz_daralt(hedef uuid,yeni text,kisiler uuid[],filtre text)
returns void language plpgsql security definer set search_path='' as $$
declare s uuid;
begin
 select i.daraltma into strict s from e4.iz i join public.karakterler k on k.id=i.persona
 where i.id=hedef and k.kullanici_id=auth.uid() and i.daraltma is not null;
 perform e4.paylas(s,yeni,kisiler,filtre);
end $$;
create function e4.iz_okur(hedef uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from e4.iz i join e4.olay o on o.id=i.olay join public.karakterler k on k.id=i.persona
 where i.id=hedef and (public.is_admin() or (
 (select durum from e4.surum where olay=o.id order by no desc limit 1)<>'iptal'
 and (k.kullanici_id=auth.uid() or (e4.okur(o.kapsam) and (i.daraltma is null or e4.okur(i.daraltma)))))))
$$;
create function public.e4_hafiza(hedef_persona uuid) returns table(
 id uuid,grup uuid,aile text,baslik text,olay_at timestamptz,kayit_at timestamptz,kaynak_turu text,kaynak_id uuid)
language sql stable security definer set search_path='' as $$
 select i.id,o.id,o.aile,v.baslik,o.olay_at,i.kayit_at,o.kaynak_turu,
 case when v.durum='gecerli' and e4.okur(o.kapsam) then o.kaynak_id end
 from e4.iz i join e4.olay o on o.id=i.olay
 cross join lateral (select * from e4.surum where olay=o.id order by no desc limit 1) v
 where i.persona=hedef_persona and e4.iz_okur(i.id) order by o.olay_at desc,i.id
$$;
create function public.e4_anlatilar(hedef_persona uuid) returns table(
 id uuid,iz uuid,tur text,metin text,olay_at timestamptz,yazim_at timestamptz,muhurlu boolean)
language sql stable security definer set search_path='' as $$
 select a.id,a.iz,a.tur,a.metin,a.olay_at,a.yazim_at,a.muhur_at is not null
 from e4.anlati a join public.karakterler k on k.id=a.persona
 where a.persona=hedef_persona and (a.iz is null or e4.iz_okur(a.iz))
 and (public.is_admin() or k.kullanici_id=auth.uid() or (a.muhur_at is not null and e4.okur(a.kapsam)))
$$;
revoke all on all tables in schema e4 from public,anon,authenticated;
revoke all on all functions in schema e4 from public,anon,authenticated;
do $$ declare f regprocedure;
begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in
 ('e4_olay_dogrula','e4_olay_duzelt','e4_kaynak_kapsami','e4_iz_daralt','e4_hafiza','e4_anlatilar') loop
 execute format('revoke all on function %s from public,anon,authenticated',f);
 execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
commit;
