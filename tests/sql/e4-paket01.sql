-- psql, disposable B0 only. The source commit must survive a consumer rollback.
\set ON_ERROR_STOP on
set plpgsql.check_asserts=on;
do $$begin
 if inet_server_addr() is distinct from '127.0.0.1'::inet or current_setting('port')<>'54674'
 or exists(select from auth.users) then raise exception 'isolated empty fixture required'; end if;
end$$;
begin;
insert into auth.users(id,email) select md5('a'||i)::uuid,'a'||i||'@example.invalid' from generate_series(1,5)i;
update public.profiles set rol='oyun_arkadasi',is_admin=(id=md5('a1')::uuid);
insert into public.karakterler(id,kullanici_id,karakter_adi,durum)
select md5('k'||i)::uuid,md5('a'||i)::uuid,'Test '||i,'tamamlandi' from generate_series(1,3)i;
-- Model a pre-existing unnamed approval without changing the production name guard.
alter table public.karakterler disable trigger onayli_persona_adini_dogrula;
insert into public.karakterler(id,kullanici_id,durum) values(md5('k4')::uuid,md5('a4')::uuid,'tamamlandi');
alter table public.karakterler enable trigger onayli_persona_adini_dogrula;
insert into e4.teyit(persona) values(md5('k4')::uuid);
do $$declare s uuid;
begin
 insert into e4.kapsam(tur) values('genel') returning id into s;
 perform set_config('request.jwt.claim.sub',md5('a4')::uuid::text,true);
 assert not e4.okur(s);
 perform set_config('request.jwt.claim.sub',md5('a5')::uuid::text,true);
 assert not e4.okur(s);
 update e4.kapsam set tur='acik_tablet' where id=s;
 assert e4.okur(s);
 perform set_config('request.jwt.claim.sub','',true);
 assert not e4.okur(s);
end$$;
insert into public.magaza_urunleri(id,isim,fiyat,esya_tipi) values(md5('u')::uuid,'Test',1,'maske');
insert into public.karakter_envanteri(id,kullanici_id,urun_id) values(md5('item')::uuid,md5('a2')::uuid,md5('u')::uuid);
insert into public.gecit_noktalari(id,isim,koordinat_lat,koordinat_lng,tip,gizlilik_seviyesi)
 values(md5('g')::uuid,'Test',1,2,'gorev','herkese_acik'),(md5('h')::uuid,'Test',1,2,'gorev','kabileli'),(md5('p')::uuid,'Test',1,2,'gecit','herkese_acik');
set local role authenticated;
do $$declare a uuid:=md5('a2')::uuid; k uuid:=md5('k2')::uuid; x uuid;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert (public.e4_kimlik()->>'onayli')::boolean;
 begin insert into public.karakter_envanteri(kullanici_id,urun_id) values(a,md5('u')::uuid); raise exception 'insert'; exception when insufficient_privilege then null; end;
 begin update public.karakter_envanteri set urun_id=null; raise exception 'update'; exception when insufficient_privilege then null; end;
 perform public.esya_kusan(md5('item')::uuid,true);
 assert exists(select from public.karakter_envanteri where takili_mi);
 begin insert into public.gorev_kabulleri(kullanici_id,gorev_id,durum) values(a,md5('g')::uuid,'aktif'); raise exception 'task insert'; exception when insufficient_privilege then null; end;
 foreach x in array array[md5('h')::uuid,md5('p')::uuid] loop
  begin perform public.gorev_kabul_et(x); raise exception 'task scope';
  exception when others then if sqlerrm<>'gorev_kullanilamiyor' then raise; end if; end;
 end loop;
 perform public.gorev_kabul_et(md5('g')::uuid);
 perform public.gorev_kabul_et(md5('g')::uuid);
 assert (select count(*) from public.gorev_kabulleri)=1;
 assert exists(select from public.kisisel_arsiv where tip='gorev');
 update public.gorev_kabulleri set durum='tamamlandi';
 assert not found;
 begin update public.gorev_kabulleri set kabul_tarihi=now();raise exception 'date'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',md5('a3')::uuid::text,true);
 assert not exists(select from public.karakter_envanteri);
 assert (select count(*) from public.portal_kusanim(a))=1;
 begin perform public.e4_teslimat_yonet(true);raise exception 'admin';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',md5('a4')::uuid::text,true);
 assert not (public.e4_kimlik()->>'onayli')::boolean;
 begin update public.karakterler set karakter_adi='Self' where id=md5('k4')::uuid;raise exception 'self';
 exception when others then if sqlerrm<>'yetkili_teyidi_gerekli' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',md5('a1')::uuid::text,true);
 update public.karakterler set karakter_adi='Test 4' where id=md5('k4')::uuid;
 assert found;
 perform set_config('request.jwt.claim.sub',md5('a4')::uuid::text,true);
 assert (public.e4_kimlik()->>'onayli')::boolean;
 begin update public.karakterler set karakter_adi=' ' where id=md5('k4')::uuid;
 raise exception 'blank';exception when check_violation then null;end;
 perform set_config('request.jwt.claim.sub',md5('a1')::uuid::text,true);
 update public.gorev_kabulleri set durum='tamamlandi' where kullanici_id=a;
 assert found;
 x:=public.e4_olay_dogrula('sentetik',md5('source')::uuid,'theia_izi',now()-interval '1 year','Test','QA',array[k,md5('k4')::uuid],'secili','{}','kabileli');
 assert x=public.e4_olay_dogrula('sentetik',md5('source')::uuid,'theia_izi',now()-interval '1 year','Test','QA',array[k,md5('k4')::uuid]);
end$$;
commit;
\echo P01g-h-i/source committed
-- A transaction aborted after claiming work must be recoverable.
begin;
do $$begin assert e4.teslim()=2; end$$;
-- Reconnect without committing, so the server aborts the interrupted worker transaction.
\connect -
set plpgsql.check_asserts=on;
begin;
do $$begin assert not exists(select from e4.iz);end$$;
create function pg_temp.fail_one() returns trigger language plpgsql as $$
begin if new.persona=md5('k2')::uuid then raise exception 'synthetic';end if;return new;end$$;
create trigger fail_one before insert on e4.iz for each row execute function pg_temp.fail_one();
do $$begin
 assert e4.teslim()=1;
 assert (select count(*) from e4.bildirim)=1;
 assert (select count(*) from e4.ozne where hata is not null)=1;
 assert (select count(*) from e4.olay)=1;
end$$;
drop trigger fail_one on e4.iz;
set local role authenticated;
do $$declare a uuid:=md5('a1')::uuid; b uuid:=md5('a2')::uuid; c uuid:=md5('a3')::uuid;
 k uuid:=md5('k2')::uuid; i uuid; o uuid; yol text;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert jsonb_array_length(public.e4_teslimat_yonet()->'hatalar')=1;
 perform public.e4_teslimat_yonet(true);
 perform public.e4_teslimat_yonet(true);
 select id,grup into strict i,o from public.e4_hafiza(k);
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert (select count(*) from public.e4_bildirimler())=1;
 yol:=public.e4_medya_ayir(i,'image/png');
 insert into storage.objects(id,bucket_id,name) values(gen_random_uuid(),'e4-private',yol);
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.e4_medya_bagla((select id from public.e4_medya_liste(i)),(select id from public.e4_hafiza(md5('k4')::uuid)));
 perform set_config('request.jwt.claim.sub',md5('a4')::uuid::text,true);
 assert exists(select from public.e4_medya_liste((select id from public.e4_hafiza(md5('k4')::uuid))));
 perform public.e4_iz_daralt((select id from public.e4_hafiza(md5('k4')::uuid)),'kisisel','{}',null);
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert not exists(select from public.e4_hafiza(k));
 assert not exists(select from storage.objects where name=yol);
 begin insert into storage.objects(id,bucket_id,name) values(gen_random_uuid(),'e4-private','fake');raise exception 'storage';exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 update public.profiles set rol='kabileli' where id=c;
 update public.profiles set rol='oyun_arkadasi' where id=c;
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert exists(select from public.e4_hafiza(k));
 assert exists(select from storage.objects where name=yol);
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.e4_iz_daralt(i,'kisisel','{}',null);
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert not exists(select from public.e4_hafiza(k));
 assert not exists(select from storage.objects where name=yol);
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.e4_iz_daralt(i,'genel','{}',null);
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.e4_kaynak_kapsami(o,'kabile','{}',null);
 update public.profiles set rol='kabileli' where id=c;
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert exists(select from public.e4_hafiza(k));
 perform set_config('request.jwt.claim.sub',a::text,true);
 update public.profiles set rol='oyun_arkadasi' where id=c;
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert not exists(select from public.e4_hafiza(k));
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.e4_kaynak_kapsami(o,'genel','{}',null);
 perform public.e4_olay_duzelt(o,'Düzeltme','baglanti_kapali','Test');
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert exists(select from public.e4_hafiza(k) where kaynak_id is null and baslik='Düzeltme');
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.e4_olay_duzelt(o,'İptal','iptal','Test');
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert not exists(select from public.e4_hafiza(k));
 assert not exists(select from public.e4_bildirimler());
end$$;
reset role;
do $$begin
 update e4.ozne set teslim_at=null;
 -- Restore eligibility solely to exercise duplicate delivery.
 insert into e4.surum select id,4,'Test','gecerli','Test',md5('a1')::uuid,now() from e4.olay;
 assert e4.teslim(null,true)=2;
 assert (select count(*) from e4.iz)=2 and (select count(*) from e4.bildirim)=2;
end$$;
rollback;
\echo P02-P04 and P11a OK
