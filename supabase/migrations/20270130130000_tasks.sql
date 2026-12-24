begin;
create table e4.gorev(
 id uuid primary key default gen_random_uuid(), baslik text not null, onbilgi text not null, icerik text not null,
 kapsam uuid not null unique references e4.kapsam, mod text not null check(mod in ('kabul','basvuru','atama')),
 tekrar boolean not null, sabit_son timestamptz, sure interval, terk boolean not null, odul integer not null check(odul>=0),
 yayin boolean not null default false, onceki uuid references e4.gorev,
 check((sabit_son is null)<>(sure is null)),check(sure is null or sure>interval '0')
);
alter table e4.gorev add column giris_maliyeti integer not null default 0 check(giris_maliyeti>=0);
create table e4.gorev_asama(gorev uuid references e4.gorev,no integer,baslik text not null,primary key(gorev,no));
create table e4.gorev_deneme(
 id uuid primary key default gen_random_uuid(),gorev uuid not null references e4.gorev,persona uuid not null references public.karakterler,
 durum text not null check(durum in ('basvuru','aktif','kanit','tamamlandi','basarisiz','terk','ret','iptal')),
 baslangic timestamptz,son timestamptz,sonuc_at timestamptz,gerekce text,
 odul integer not null default 0, check(odul>=0)
);
create table e4.gorev_tekrar_izni(gorev uuid references e4.gorev,persona uuid references public.karakterler,gerekce text not null check(btrim(gerekce)<>''),aktor uuid not null references public.profiles,primary key(gorev,persona));
create unique index gorev_aktif on e4.gorev_deneme(gorev,persona) where durum in ('basvuru','aktif','kanit');
create table e4.gorev_kanit(id uuid primary key default gen_random_uuid(),deneme uuid not null references e4.gorev_deneme,metin text not null check(btrim(metin)<>''),tarih timestamptz default now());
create function public.e4_gorev_yayinla(baslik text,onbilgi text,icerik text,mod text,tekrar boolean,sabit_son timestamptz,sure_saat integer,terk boolean,odul integer,kapsam text,onceki uuid default null,maliyet integer default 0) returns uuid
language plpgsql security definer set search_path='' as $$
declare s uuid; g uuid;
begin perform e4.yonetici();
 insert into e4.kapsam default values returning id into s;
 perform e4.paylas(s,kapsam,'{}',null);
 insert into e4.gorev(baslik,onbilgi,icerik,kapsam,mod,tekrar,sabit_son,sure,terk,odul,yayin,onceki,giris_maliyeti)
 values(baslik,onbilgi,icerik,s,mod,tekrar,sabit_son,make_interval(hours=>sure_saat),terk,odul,true,onceki,maliyet) returning id into g;
 return g;
end $$;
create function public.e4_gorev_basla(hedef uuid,atama uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare g e4.gorev; k uuid; d uuid; an timestamptz:=clock_timestamp();
begin
 select * into strict g from e4.gorev where id=hedef and yayin for update;
 if atama is not null then perform e4.yonetici();k:=atama;
 else select id into strict k from public.karakterler where kullanici_id=auth.uid();end if;
 if (atama is null and (g.mod='atama' or not e4.okur(g.kapsam))) or (g.sabit_son is not null and g.sabit_son<=an) then raise exception 'gorev_uygun_degil';end if;
 if g.onceki is not null and not exists(select from e4.gorev_deneme where gorev=g.onceki and persona=k and durum='tamamlandi') then raise exception 'onceki_gorev_gerekli';end if;
 select id into d from e4.gorev_deneme where gorev=g.id and persona=k and durum in ('basvuru','aktif','kanit');
 if found then return d;end if;
 if not g.tekrar and exists(select from e4.gorev_deneme where gorev=g.id and persona=k) then
 delete from e4.gorev_tekrar_izni where gorev=g.id and persona=k;
 if not found then raise exception 'tekrar_izni_gerekli';end if;
 end if;
 insert into e4.gorev_deneme(gorev,persona,durum,baslangic,son,odul) values(g.id,k,case when g.mod='basvuru' and atama is null then 'basvuru' else 'aktif' end,case when g.mod<>'basvuru' or atama is not null then an end,coalesce(g.sabit_son,an+g.sure),g.odul) returning id into d;
 if g.giris_maliyeti>0 and (g.mod<>'basvuru' or atama is not null) then
  perform e4.toz_isle(gen_random_uuid(),(select kullanici_id from public.karakterler where id=k),-g.giris_maliyeti,'gorev_giris',g.baslik,auth.uid());
 end if;
 return d;
end $$;
create function public.e4_gorev_kanit(hedef uuid,metin text) returns void language plpgsql security definer set search_path='' as $$
begin
 update e4.gorev_deneme d set durum='kanit' from public.karakterler k where d.id=hedef and d.persona=k.id and k.kullanici_id=auth.uid() and d.durum='aktif' and d.son>=clock_timestamp();
 if not found then raise exception 'kanit_kapali';end if;
 insert into e4.gorev_kanit(deneme,metin) values(hedef,metin);
end $$;
create function public.e4_gorev_karar(hedef uuid,yeni text,neden text) returns void language plpgsql security definer set search_path='' as $$
declare d e4.gorev_deneme; g e4.gorev; kisi uuid;
begin
 perform e4.yonetici();select * into strict d from e4.gorev_deneme where id=hedef for update;
 select * into strict g from e4.gorev where id=d.gorev;
 if d.durum=yeni then return;end if;
 if d.durum='basvuru' and yeni='aktif' and g.sabit_son is not null and g.sabit_son<=clock_timestamp() then raise exception 'gorev_suresi_doldu';end if;
 if not ((d.durum='basvuru' and yeni in ('aktif','ret')) or (d.durum='kanit' and yeni in ('aktif','tamamlandi','basarisiz','iptal')) or (d.durum='aktif' and yeni in ('basarisiz','iptal'))) then raise exception 'gecersiz_gecis';end if;
 if coalesce(btrim(neden),'')='' then raise exception 'gerekce_gerekli';end if;
 update e4.gorev_deneme set durum=yeni,gerekce=neden,baslangic=case when d.durum='basvuru' and yeni='aktif' then now() else baslangic end,
 son=case when d.durum='basvuru' and yeni='aktif' then coalesce(g.sabit_son,now()+g.sure) else son end,sonuc_at=case when yeni not in ('aktif') then now() end where id=hedef;
 if d.durum='basvuru' and yeni='aktif' and g.giris_maliyeti>0 then
  perform e4.toz_isle(gen_random_uuid(),(select kullanici_id from public.karakterler where id=d.persona),-g.giris_maliyeti,'gorev_giris',g.baslik,auth.uid());
 end if;
 if yeni in ('tamamlandi','basarisiz','iptal','ret') then
  perform e4.kaynak('gorev_sonuc',d.id,g.baslik||' · '||yeni,now(),auth.uid(),d.persona);
  if yeni='tamamlandi' and d.odul>0 then select kullanici_id into strict kisi from public.karakterler where id=d.persona;perform e4.toz_isle(d.id,kisi,d.odul,'gorev_odulu',g.baslik,auth.uid());end if;
 end if;
end $$;
create function public.e4_gorev_terk(hedef uuid) returns void language plpgsql security definer set search_path='' as $$
declare deneme e4.gorev_deneme; baslik text;
begin
 update e4.gorev_deneme d set durum='terk',sonuc_at=now() from e4.gorev g,public.karakterler k where d.id=hedef and d.gorev=g.id and d.persona=k.id and k.kullanici_id=auth.uid() and g.terk and d.durum='aktif' returning d.* into deneme;
 if not found then raise exception 'terk_yok';end if;
 select g.baslik into baslik from e4.gorev g where g.id=deneme.gorev;
 perform e4.kaynak('gorev_sonuc',deneme.id,baslik||' · terk',now(),auth.uid(),deneme.persona);
end $$;
create function public.e4_gorev_liste() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'baslik',g.baslik,'onbilgi',g.onbilgi,'mod',g.mod,'odul',g.odul,'maliyet',g.giris_maliyeti,'icerik',case when d.durum in ('aktif','kanit','tamamlandi') or public.is_admin() then g.icerik end,'deneme',d.id,'durum',d.durum,'son',coalesce(d.son,g.sabit_son))),'[]')
 from e4.gorev g left join lateral(select x.* from e4.gorev_deneme x join public.karakterler k on k.id=x.persona where x.gorev=g.id and k.kullanici_id=auth.uid() order by x.baslangic desc nulls first limit 1)d on true where g.yayin and (e4.okur(g.kapsam) or d.id is not null)
$$;
create function public.e4_gorev_yonetim() returns jsonb language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();return coalesce((select jsonb_agg(to_jsonb(d)||jsonb_build_object('baslik',g.baslik,'kanitlar',(select jsonb_agg(k.metin) from e4.gorev_kanit k where k.deneme=d.id))) from e4.gorev_deneme d join e4.gorev g on g.id=d.gorev),'[]');end $$;
do $$declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname like 'e4_gorev_%' loop execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;end$$;
revoke all on all tables in schema e4 from public,anon,authenticated;
create function public.e4_gorev_tekrar_izin(hedef uuid,kisi uuid,neden text) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();
 if coalesce(btrim(neden),'')='' then raise exception 'gerekce_gerekli';end if;
 insert into e4.gorev_tekrar_izni values(hedef,kisi,neden,auth.uid()) on conflict(gorev,persona) do update set gerekce=excluded.gerekce,aktor=excluded.aktor;
end $$;
create function public.e4_gorev_sure_dolumu() returns integer language plpgsql security definer set search_path='' as $$
declare d record; adet integer:=0;
begin
 perform e4.yonetici();
 for d in select id from e4.gorev_deneme where durum='aktif' and son<=clock_timestamp() for update skip locked loop
  perform public.e4_gorev_karar(d.id,'basarisiz','Süre doldu');adet:=adet+1;
 end loop;
 return adet;
end $$;
revoke all on function public.e4_gorev_tekrar_izin(uuid,uuid,text),public.e4_gorev_sure_dolumu() from public,anon;
grant execute on function public.e4_gorev_tekrar_izin(uuid,uuid,text),public.e4_gorev_sure_dolumu() to authenticated;
create table e4.gorev_medya(id uuid primary key default gen_random_uuid(),deneme uuid not null references e4.gorev_deneme,yol text not null unique,tarih timestamptz default now());
create function public.e4_gorev_medya_ayir(hedef uuid,tip text) returns text language plpgsql security definer set search_path='' as $$
declare p text; uzanti text;
begin
 uzanti:=case tip when 'image/png' then 'png' when 'image/jpeg' then 'jpg' when 'image/webp' then 'webp' end;
 if uzanti is null or not exists(select from e4.gorev_deneme d join public.karakterler k on k.id=d.persona where d.id=hedef and d.durum='aktif' and d.son>=clock_timestamp() and k.kullanici_id=auth.uid()) then raise exception 'kanit_kapali';end if;
 p:='gorev/'||hedef::text||'/'||gen_random_uuid()::text||'.'||uzanti;
 insert into e4.gorev_medya(deneme,yol) values(hedef,p);return p;
end $$;
create or replace function public.e4_medya_izin(ad text,yaz boolean) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from e4.medya m join e4.medya_iz b on b.medya=m.id join public.karakterler k on k.id=m.sahip
 where m.yol=ad and e4.iz_okur(b.iz) and (not yaz or (k.kullanici_id=auth.uid() and m.olusturma>now()-interval '15 minutes')))
 or exists(select from e4.gorev_medya m join e4.gorev_deneme d on d.id=m.deneme join public.karakterler k on k.id=d.persona
 where m.yol=ad and (k.kullanici_id=auth.uid() or (not yaz and public.is_admin()))
 and (not yaz or (d.durum='aktif' and d.son>=clock_timestamp() and m.tarih>now()-interval '15 minutes')))
$$;
revoke all on function public.e4_gorev_medya_ayir(uuid,text) from public,anon;
grant execute on function public.e4_gorev_medya_ayir(uuid,text) to authenticated;
revoke all on all tables in schema e4 from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
