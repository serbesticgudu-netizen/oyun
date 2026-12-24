begin;
create table e4.toz_hareket(
 id uuid primary key, hesap uuid not null references public.profiles, miktar integer not null check(miktar<>0),
 tur text not null, gerekce text not null check(btrim(gerekce)<>''), aktor uuid not null references public.profiles,
 tarih timestamptz not null default now()
);
-- Opening reserve is kept separately from known lifetime earnings.
create table e4.toz_acilis(hesap uuid primary key references public.profiles, rezerv integer not null);
insert into e4.toz_acilis select id,coalesce(yildiz_tozu,0) from public.profiles;
create function e4.toz_isle(anahtar uuid,kisi uuid,fark integer,tur text,neden text,aktor uuid) returns uuid
language plpgsql set search_path='' as $$
declare eski e4.toz_hareket; bakiye integer; k uuid;
begin
 select coalesce(yildiz_tozu,0) into strict bakiye from public.profiles where id=kisi for update;
 select * into eski from e4.toz_hareket where id=anahtar;
 if found then
  if (eski.hesap,eski.miktar,eski.tur,eski.gerekce) is distinct from (kisi,fark,tur,neden) then raise exception 'islem_uyusmazligi'; end if;
  return anahtar;
 end if;
 if bakiye+fark<0 then raise exception 'yetersiz_rezerv'; end if;
 insert into e4.toz_hareket(id,hesap,miktar,tur,gerekce,aktor) values(anahtar,kisi,fark,tur,neden,aktor);
 update public.profiles set yildiz_tozu=bakiye+fark where id=kisi;
 select id into k from public.karakterler where kullanici_id=kisi;
 if k is not null then perform e4.kaynak('yildiz_tozu',anahtar,'Yıldız Tozu hareketi',now(),aktor,k,'kisisel'); end if;
 return anahtar;
end $$;
create function public.e4_toz_isle(anahtar uuid,kisi uuid,fark integer,tur text,neden text) returns uuid language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici(); return e4.toz_isle(anahtar,kisi,fark,tur,neden,auth.uid()); end $$;
create function public.e4_toz(hedef uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('rezerv',case when p.id=auth.uid() or public.is_admin() then p.yildiz_tozu end,
 'bilinen_kazanim',coalesce((select sum(miktar) from e4.toz_hareket h where h.hesap=p.id and h.miktar>0),0),
 'acilis_belirsiz',exists(select from e4.toz_acilis a where a.hesap=p.id and a.rezerv<>0))
 from public.profiles p where p.id=hedef and auth.uid() is not null and (p.id=auth.uid() or public.is_admin() or exists(select from public.karakterler k where k.kullanici_id=p.id and e4.onayli(k)))
$$;
alter table public.magaza_urunleri add column esya_sinifi text check(esya_sinifi in ('standart','ozel','benzersiz'));
alter table public.karakter_envanteri add column e4_durum text not null default 'sahipli' check(e4_durum in ('sahipli','terk','yok'));
alter table public.karakter_envanteri add column miktar integer not null default 1 check(miktar>0);
create table e4.esya_benzersiz(urun uuid primary key references public.magaza_urunleri,id uuid unique not null references public.karakter_envanteri);
create table e4.uretim(id uuid primary key default gen_random_uuid(),sahip uuid not null references public.profiles,ad text not null check(btrim(ad)<>''),anlati text not null,muhur uuid references public.profiles,esya uuid references public.karakter_envanteri);
create table e4.esya_hareket(id uuid primary key,esya uuid not null references public.karakter_envanteri,eski uuid references public.profiles,yeni uuid references public.profiles,tur text not null,aktor uuid not null references public.profiles,tarih timestamptz not null default now());
create table e4.devir(id uuid primary key default gen_random_uuid(),esya uuid not null references public.karakter_envanteri,gonderen uuid not null references public.profiles,alici uuid not null references public.profiles,alici_onay boolean not null default false,muhur boolean not null default false,tamamlandi boolean not null default false,iptal boolean not null default false,check(gonderen<>alici));
create unique index devir_bekleyen on e4.devir(esya) where not tamamlandi and not iptal;
create function public.e4_devir_baslat(hedef uuid,alici uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare d uuid;
begin
 perform 1 from public.karakter_envanteri e join public.magaza_urunleri u on u.id=e.urun_id where e.id=hedef and e.kullanici_id=auth.uid() and e.e4_durum='sahipli' and u.esya_sinifi in ('ozel','benzersiz') for update of e;
 if not found then raise exception 'devir_yok'; end if;
 insert into e4.devir(esya,gonderen,alici) values(hedef,auth.uid(),alici) returning id into d;return d;
end $$;
create function public.e4_devir_onay(hedef uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare d e4.devir; sinif text; k uuid;
begin
 select * into strict d from e4.devir where id=hedef for update;
 if auth.uid() is null or (auth.uid()<>d.alici and not public.is_admin()) then raise exception 'yetki_yok'; end if;
 if d.iptal then raise exception 'devir_iptal';end if;
 if d.tamamlandi then return true;end if;
 select u.esya_sinifi into strict sinif from public.karakter_envanteri e join public.magaza_urunleri u on u.id=e.urun_id where e.id=d.esya and e.kullanici_id=d.gonderen and e.e4_durum='sahipli' for update of e;
 update e4.devir set alici_onay=alici_onay or auth.uid()=d.alici,muhur=muhur or public.is_admin() returning * into d;
 if d.alici_onay and (sinif='ozel' or (sinif='benzersiz' and d.muhur)) then
  update public.karakter_envanteri set kullanici_id=d.alici,takili_mi=false where id=d.esya;
  insert into e4.esya_hareket(id,esya,eski,yeni,tur,aktor) values(d.id,d.esya,d.gonderen,d.alici,'devir',auth.uid());
  update e4.devir set tamamlandi=true where id=d.id;
  for k in select id from public.karakterler where kullanici_id in (d.gonderen,d.alici) loop perform e4.kaynak('esya',d.id,'Eşya devri',now(),auth.uid(),k);end loop;
  return true;
 end if;return false;
end $$;
create function public.e4_esya_birak(hedef uuid,yeni text,anahtar uuid) returns void language plpgsql security definer set search_path='' as $$
declare k uuid;
begin
 if yeni not in ('terk','yok') then raise exception 'gecersiz';end if;
 if exists(select from e4.esya_hareket where id=anahtar and esya=hedef and aktor=auth.uid() and tur=e4_esya_birak.yeni) then return; end if;
 update e4.devir set iptal=true where esya=hedef and gonderen=auth.uid() and not tamamlandi and not iptal;
 update public.karakter_envanteri set e4_durum=yeni,takili_mi=false where id=hedef and kullanici_id=auth.uid() and e4_durum='sahipli';
 if not found then raise exception 'yetki_yok';end if;
 insert into e4.esya_hareket(id,esya,eski,tur,aktor) values(anahtar,hedef,auth.uid(),yeni,auth.uid());
 select id into k from public.karakterler where kullanici_id=auth.uid();
 if k is not null then perform e4.kaynak('esya',anahtar,'Eşya hareketi',now(),auth.uid(),k);end if;
end $$;
create or replace function public.esya_kusan(esya uuid,tak boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.karakter_envanteri e set takili_mi=tak where e.id=esya and e.kullanici_id=auth.uid() and e.e4_durum='sahipli' and tak is not null
 and (not tak or exists(select from public.magaza_urunleri u where u.id=e.urun_id and u.esya_tipi is not null));
 if not found then raise exception 'esya_kullanilamiyor';end if;
end $$;
create function public.e4_devir_iptal(hedef uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update e4.devir set iptal=true where id=hedef and not tamamlandi and (gonderen=auth.uid() or alici=auth.uid() or public.is_admin());
 if not found then raise exception 'devir_iptal_yok';end if;
end $$;
create function public.e4_devir_liste() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(d)),'[]') from e4.devir d where auth.uid() in (gonderen,alici) or public.is_admin()
$$;
create function e4.toz_rezerv_koru() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.yildiz_tozu is distinct from old.yildiz_tozu and coalesce(new.yildiz_tozu,0) is distinct from
 (coalesce((select rezerv from e4.toz_acilis where hesap=new.id),0)+coalesce((select sum(miktar) from e4.toz_hareket where hesap=new.id),0))
 then raise exception 'toz_defteri_gerekli';end if;
 return new;
end $$;
create trigger e4_toz_koru before update of yildiz_tozu on public.profiles for each row execute function e4.toz_rezerv_koru();
revoke update(yildiz_tozu) on public.profiles from public,anon,authenticated;
revoke all on function public.e4_devir_iptal(uuid),public.e4_devir_liste() from public,anon;
grant execute on function public.e4_devir_iptal(uuid),public.e4_devir_liste() to authenticated;
create function public.e4_esya_edin(anahtar uuid,kisi uuid,urun uuid,adet integer,neden text) returns uuid language plpgsql security definer set search_path='' as $$
declare u public.magaza_urunleri; e uuid; k uuid;
begin
 perform e4.yonetici();
 if adet is null or adet<1 or coalesce(btrim(neden),'')='' then raise exception 'edinim_gecersiz';end if;
 select * into strict u from public.magaza_urunleri where id=urun for update;
 if u.esya_sinifi is null or (u.esya_sinifi<>'standart' and adet<>1) then raise exception 'sinif_gecersiz';end if;
 select esya into e from e4.esya_hareket where id=anahtar and yeni=kisi and tur='edinim';
 if found then
  if not exists(select from public.karakter_envanteri where id=e and urun_id=urun) then raise exception 'islem_uyusmazligi';end if;
  return e;
 end if;
 if u.esya_sinifi='benzersiz' and (exists(select from e4.esya_benzersiz b where b.urun=e4_esya_edin.urun) or exists(select from public.karakter_envanteri where urun_id=urun)) then raise exception 'benzersiz_mevcut';end if;
 if u.esya_sinifi='standart' then
  select id into e from public.karakter_envanteri where kullanici_id=kisi and urun_id=urun and e4_durum='sahipli' order by id limit 1 for update;
  if e is not null then update public.karakter_envanteri set miktar=miktar+adet where id=e;end if;
 end if;
 if e is null then insert into public.karakter_envanteri(kullanici_id,urun_id,miktar) values(kisi,urun,adet) returning id into e;end if;
 if u.esya_sinifi='benzersiz' then insert into e4.esya_benzersiz values(urun,e);end if;
 insert into e4.esya_hareket(id,esya,yeni,tur,aktor) values(anahtar,e,kisi,'edinim',auth.uid());
 select id into k from public.karakterler where kullanici_id=kisi;
 if k is not null then perform e4.kaynak('esya',anahtar,neden,now(),auth.uid(),k);end if;
 return e;
end $$;
create function public.e4_uretim_taslak(ad text,anlati text) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;
begin insert into e4.uretim(sahip,ad,anlati) values(auth.uid(),ad,anlati) returning id into i;return i;end $$;
create function public.e4_uretim_muhur(hedef uuid,urun uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare u e4.uretim; e uuid;
begin perform e4.yonetici();select * into strict u from e4.uretim where id=hedef for update;
 if u.esya is not null then return u.esya;end if;
 e:=public.e4_esya_edin(u.id,u.sahip,urun,1,'Üretim mührü');
 update e4.uretim set muhur=auth.uid(),esya=e where id=hedef;return e;end $$;
revoke all on function public.e4_esya_edin(uuid,uuid,uuid,integer,text),public.e4_uretim_taslak(text,text),public.e4_uretim_muhur(uuid,uuid) from public,anon;
grant execute on function public.e4_esya_edin(uuid,uuid,uuid,integer,text),public.e4_uretim_taslak(text,text),public.e4_uretim_muhur(uuid,uuid) to authenticated;
revoke update(esya_sinifi) on public.magaza_urunleri from public,anon;
do $$declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('e4_toz','e4_toz_isle','e4_devir_baslat','e4_devir_onay','e4_esya_birak') loop execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;end$$;
revoke all on all tables in schema e4 from public,anon,authenticated;
commit;
