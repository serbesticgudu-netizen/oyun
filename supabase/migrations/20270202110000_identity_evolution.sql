begin;
create table e4.kimlik_kilit(persona uuid primary key references public.karakterler);
insert into e4.kimlik_kilit select id from public.karakterler where durum='tamamlandi';
create table e4.kimlik_yazma(persona uuid primary key references public.karakterler,tx bigint not null);
create function e4.kimlik_ozet(hedef uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
  'karakter',jsonb_build_object(
   'karakter_adi',k.karakter_adi,
   'tur',k.tur,
   'koken',k.koken,
   'koken_hikayesi',k.koken_hikayesi,
   'gucler',k.gucler,
   'zayifliklar',k.zayifliklar,
   'motivasyon',k.motivasyon
  ),
  'atlas',coalesce((
   select jsonb_build_object(
    'kisisel_unvan',a.kisisel_unvan,
    'varolus_sozu',a.varolus_sozu,
    'fiziksel_betimleme',a.fiziksel_betimleme,
    'arketipler',a.arketipler,
    'unsurlar',a.unsurlar,
    'pusula',a.pusula,
    'muhur',a.muhur,
    'unvan_paylas',a.unvan_paylas,
    'soz_paylas',a.soz_paylas,
    'betimleme_paylas',a.betimleme_paylas,
    'arketip_paylas',a.arketip_paylas,
    'unsur_paylas',a.unsur_paylas,
    'pusula_paylas',a.pusula_paylas,
    'muhur_paylas',a.muhur_paylas
   )
   from public.persona_atlaslari a
   where a.persona_id=k.id
  ),'{}'::jsonb)
 )
 from public.karakterler k
 where k.id=hedef
$$;
create table e4.evrim(
 id uuid primary key default gen_random_uuid(),persona uuid not null references public.karakterler,onceki jsonb not null,
 degisiklik jsonb not null, anlatim text, kapsam uuid unique not null references e4.kapsam,
 durum text not null check(durum in ('taslak','bekliyor','iade','ret','muhurlu')),
 ozel_mudahale boolean not null default false, rituel_at timestamptz, rituel_kanit text, gerekce text,
 basvuru_at timestamptz default now(), muhur_at timestamptz, muhurleyen uuid references public.profiles, sonuc jsonb
);
create table e4.evrim_karar(id uuid primary key default gen_random_uuid(),evrim uuid references e4.evrim,aktor uuid not null references public.profiles,karar text not null,gerekce text,tarih timestamptz default now());
create table e4.evrim_itiraz(id uuid primary key default gen_random_uuid(),evrim uuid not null references e4.evrim,gerekce text not null check(btrim(gerekce)<>''),sonuc text,karar_gerekce text,tarih timestamptz default now());
create function e4.kimlik_koru() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from e4.kimlik_kilit where persona=old.id) and
 (new.karakter_adi,new.tur,new.koken,new.koken_hikayesi,new.gucler,new.zayifliklar,new.motivasyon) is distinct from (old.karakter_adi,old.tur,old.koken,old.koken_hikayesi,old.gucler,old.zayifliklar,old.motivasyon)
 and not exists(select from e4.kimlik_yazma where persona=old.id and tx=txid_current()) then
  if not (not e4.ad_gecerli(old.karakter_adi) and public.is_admin() and e4.ad_gecerli(new.karakter_adi) and
   (new.tur,new.koken,new.koken_hikayesi,new.gucler,new.zayifliklar,new.motivasyon) is not distinct from (old.tur,old.koken,old.koken_hikayesi,old.gucler,old.zayifliklar,old.motivasyon)) then raise exception 'THEIA_EVOLUTION_REQUIRED';end if;
 end if;
 return new;
end $$;
create trigger e4_kimlik_koru before update on public.karakterler for each row execute function e4.kimlik_koru();
create function e4.kimlik_onay() returns trigger language plpgsql security definer set search_path='' as $$
begin if new.durum='tamamlandi' then insert into e4.kimlik_kilit values(new.id) on conflict do nothing;end if;return new;end $$;
create trigger e4_kimlik_onay after insert or update of durum on public.karakterler for each row execute function e4.kimlik_onay();
create function e4.atlas_koru() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from e4.kimlik_kilit where persona=new.persona_id) and not exists(select from e4.kimlik_yazma where persona=new.persona_id and tx=txid_current()) then
  if tg_op='INSERT' or (new.kisisel_unvan,new.varolus_sozu,new.fiziksel_betimleme,new.arketipler,new.unsurlar,new.pusula,new.muhur) is distinct from (old.kisisel_unvan,old.varolus_sozu,old.fiziksel_betimleme,old.arketipler,old.unsurlar,old.pusula,old.muhur) then raise exception 'THEIA_EVOLUTION_REQUIRED';end if;
 end if;return new;
end $$;
create trigger e4_atlas_koru before insert or update on public.persona_atlaslari for each row execute function e4.atlas_koru();
create function public.e4_evrim_taslak(hedef uuid,degisiklik jsonb,anlatim text default null,mudahale boolean default false) returns uuid language plpgsql security definer set search_path='' as $$
declare k public.karakterler;s uuid;i uuid;
begin
 select * into strict k from public.karakterler where id=hedef and durum='tamamlandi' for update;
 if mudahale then perform e4.yonetici();elsif k.kullanici_id is distinct from auth.uid() then raise exception 'yetki_yok';end if;
 if jsonb_typeof(degisiklik) is distinct from 'object' or degisiklik='{}'::jsonb or exists(select from jsonb_object_keys(degisiklik) x where x not in ('karakter','atlas')) or (degisiklik?'karakter' and jsonb_typeof(degisiklik->'karakter')<>'object') or (degisiklik?'atlas' and jsonb_typeof(degisiklik->'atlas')<>'object')
 or exists(select from jsonb_object_keys(coalesce(degisiklik->'karakter','{}')) x where x not in ('karakter_adi','tur','koken','koken_hikayesi','gucler','zayifliklar','motivasyon'))
 or exists(select from jsonb_object_keys(coalesce(degisiklik->'atlas','{}')) x where x not in ('kisisel_unvan','varolus_sozu','fiziksel_betimleme','arketipler','unsurlar','pusula','muhur','unvan_paylas','soz_paylas','betimleme_paylas','arketip_paylas','unsur_paylas','pusula_paylas','muhur_paylas')) then raise exception 'degisiklik_gecersiz';end if;
 if not mudahale and (degisiklik->'karakter')?'koken' then raise exception 'koken_mudahale_gerekli';end if;
 insert into e4.kapsam(sahip) values(hedef) returning id into s;
 insert into e4.evrim(persona,onceki,degisiklik,anlatim,kapsam,durum,ozel_mudahale) values(hedef,e4.kimlik_ozet(hedef),degisiklik,anlatim,s,'taslak',mudahale) returning id into i;
 return i;
end $$;
create function public.e4_evrim_sun(hedef uuid,kapsam text,kisiler uuid[] default '{}',filtre text default null) returns void language plpgsql security definer set search_path='' as $$
declare e e4.evrim;
begin
 select x.* into strict e from e4.evrim x join public.karakterler k on k.id=x.persona where x.id=hedef and (k.kullanici_id=auth.uid() or (x.ozel_mudahale and public.is_admin())) for update of x;
 if e.durum not in ('taslak','iade') then raise exception 'durum_gecersiz';end if;
 perform e4.paylas(e.kapsam,kapsam,kisiler,filtre);
 update e4.evrim set durum='bekliyor',basvuru_at=now() where id=hedef;
end $$;
create function public.e4_evrim_rituel(hedef uuid,tarih timestamptz,kanit text) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();
 if tarih is null or tarih>now() or coalesce(btrim(kanit),'')='' then raise exception 'rituel_gecersiz';end if;
 update e4.evrim set rituel_at=tarih,rituel_kanit=kanit where id=hedef and durum='bekliyor';
 if not found then raise exception 'durum_gecersiz';end if;
end $$;
create function public.e4_evrim_karar(hedef uuid,karar text,neden text default null) returns void language plpgsql security definer set search_path='' as $$
declare e e4.evrim;k public.karakterler;a public.persona_atlaslari;o uuid;y jsonb;
begin perform e4.yonetici();select * into strict e from e4.evrim where id=hedef for update;
 if e.durum='muhurlu' and karar='muhurlu' then return;end if;
 if e.durum<>'bekliyor' or karar not in ('muhurlu','iade','ret') then raise exception 'karar_gecersiz';end if;
 if (karar<>'muhurlu' or e.ozel_mudahale) and coalesce(btrim(neden),'')='' then raise exception 'gerekce_gerekli';end if;
 if karar='muhurlu' then
  select * into strict k from public.karakterler where id=e.persona and durum='tamamlandi' for update;
  if e.onceki is distinct from e4.kimlik_ozet(e.persona) then raise exception 'THEIA_EVOLUTION_CONFLICT';end if;
  if not e.ozel_mudahale and (e.degisiklik->'karakter')?'koken' then raise exception 'koken_mudahale_gerekli';end if;
  if not e.ozel_mudahale and ((e.degisiklik->'karakter')?|array['karakter_adi','tur'] or (e.degisiklik->'atlas')?'muhur') and e.rituel_at is null then raise exception 'ozel_rituel_gerekli';end if;
  insert into e4.kimlik_yazma values(e.persona,txid_current());
  if e.degisiklik?'karakter' then
   k:=jsonb_populate_record(k,e.degisiklik->'karakter');
   update public.karakterler set karakter_adi=k.karakter_adi,tur=k.tur,koken=k.koken,koken_hikayesi=k.koken_hikayesi,gucler=k.gucler,zayifliklar=k.zayifliklar,motivasyon=k.motivasyon where id=e.persona;
  end if;
  if e.degisiklik?'atlas' then
   insert into public.persona_atlaslari(persona_id,revizyon) values(e.persona,1) on conflict do nothing;
   select * into strict a from public.persona_atlaslari where persona_id=e.persona for update;
   a:=jsonb_populate_record(a,e.degisiklik->'atlas');
   update public.persona_atlaslari set kisisel_unvan=a.kisisel_unvan,varolus_sozu=a.varolus_sozu,fiziksel_betimleme=a.fiziksel_betimleme,arketipler=a.arketipler,unsurlar=a.unsurlar,pusula=a.pusula,muhur=a.muhur,
   unvan_paylas=a.unvan_paylas,soz_paylas=a.soz_paylas,betimleme_paylas=a.betimleme_paylas,arketip_paylas=a.arketip_paylas,unsur_paylas=a.unsur_paylas,pusula_paylas=a.pusula_paylas,muhur_paylas=a.muhur_paylas,
   revizyon=revizyon+1,updated_at=now() where persona_id=e.persona returning * into a;
   insert into public.persona_atlas_revizyonlari(persona_id,revizyon,icerik) values(e.persona,a.revizyon,to_jsonb(a)-array['persona_id','revizyon','created_at','updated_at']);
  end if;
  delete from e4.kimlik_yazma where persona=e.persona;
  y:=e4.kimlik_ozet(e.persona);
  if y=e.onceki then raise exception 'degisiklik_yok';end if;
  update e4.evrim set durum='muhurlu',muhur_at=now(),muhurleyen=auth.uid(),sonuc=y,gerekce=neden where id=hedef;
  o:=e4.kaynak('kimlik_evrimi',hedef,'Kimlik Evrimi',now(),auth.uid(),e.persona);
  update e4.olay set aile='donusum' where id=o;
  update e4.kapsam set (tur,secilen,filtre_rol)=(select tur,secilen,filtre_rol from e4.kapsam where id=e.kapsam) where id=(select kapsam from e4.olay where id=o);
 else update e4.evrim set durum=karar,gerekce=neden where id=hedef;end if;
 insert into e4.evrim_karar(evrim,aktor,karar,gerekce) values(hedef,auth.uid(),karar,neden);
end $$;
create function public.e4_evrim_geri(hedef uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare e e4.evrim;y jsonb;
begin
 select * into strict e from e4.evrim where id=hedef and durum='muhurlu';
 y:=e.onceki;
 if (y->'karakter'->'koken') is distinct from (e4.kimlik_ozet(e.persona)->'karakter'->'koken') then raise exception 'koken_mudahale_gerekli';end if;
 y:=jsonb_set(y,'{karakter}',(y->'karakter')-'koken');
 return public.e4_evrim_taslak(e.persona,y,'Önceki kimliğe dönüş');
end $$;
create function public.e4_evrim_atlas_sun(hedef uuid,beklenen integer,atlas jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;
begin
 perform 1 from public.karakterler where id=hedef and kullanici_id=auth.uid() and durum='tamamlandi' for update;
 if not found then raise exception 'yetki_yok';end if;
 if coalesce((select revizyon from public.persona_atlaslari where persona_id=hedef),0)<>beklenen then raise exception 'THEIA_ATLAS_CONFLICT' using errcode='PT409';end if;
 select id into i from e4.evrim where persona=hedef and durum='bekliyor' and onceki=e4.kimlik_ozet(hedef) and degisiklik=jsonb_build_object('atlas',atlas);
 if found then return i;end if;
 i:=public.e4_evrim_taslak(hedef,jsonb_build_object('atlas',atlas));
 perform public.e4_evrim_sun(i,'kisisel');
 return i;
end $$;
create function public.e4_evrim_itiraz(hedef uuid,neden text) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;
begin if not exists(select from e4.evrim e join public.karakterler k on k.id=e.persona where e.id=hedef and k.kullanici_id=auth.uid() and e.durum in ('ret','iade','muhurlu')) then raise exception 'yetki_yok';end if;
 insert into e4.evrim_itiraz(evrim,gerekce) values(hedef,neden) returning id into i;return i;
end $$;
create function public.e4_evrim_itiraz_karar(hedef uuid,sonuc text,neden text) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();if coalesce(btrim(neden),'')='' or sonuc not in ('ret','yeni_inceleme') then raise exception 'karar_gecersiz';end if;
 update e4.evrim_itiraz set sonuc=e4_evrim_itiraz_karar.sonuc,karar_gerekce=neden where id=hedef and e4.evrim_itiraz.sonuc is null;
 if not found then raise exception 'itiraz_yok';end if;
end $$;
create function public.e4_evrim_liste(hedef uuid default null)
returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(
  jsonb_agg(
   case
    when public.is_admin()
      or k.kullanici_id=auth.uid()
    then to_jsonb(e)-'rituel_kanit'
    else jsonb_build_object(
     'id',e.id,
     'persona',e.persona,
     'durum',e.durum,
     'kapsam',e.kapsam,
     'basvuru_at',e.basvuru_at,
     'muhur_at',e.muhur_at
    )
   end
   order by e.basvuru_at desc
  ),
  '[]'::jsonb
 )
 from e4.evrim e
 join public.karakterler k on k.id=e.persona
 where auth.uid() is not null
   and (hedef is null or e.persona=hedef)
   and (
    public.is_admin()
    or k.kullanici_id=auth.uid()
    or (
     e.durum='muhurlu'
     and e4.okur(e.kapsam)
    )
   )
$$;
create table e4.portre_gecmis(id uuid primary key default gen_random_uuid(),persona uuid not null references public.karakterler,alan text not null,onceki text,yeni text,durum text not null default 'bekliyor' check(durum in ('bekliyor','muhurlu','ret')),tarih timestamptz default now(),goster boolean not null default false,aktor uuid not null references public.profiles);
create function e4.portre_koru() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (new.kimlik_portresi_url,new.portal_portresi_url,new.tam_boy_portre_url) is distinct from (old.kimlik_portresi_url,old.portal_portresi_url,old.tam_boy_portre_url)
 and exists(select from e4.kimlik_kilit where persona=old.id)
 and not exists(select from e4.kimlik_yazma where persona=old.id and tx=txid_current()) then raise exception 'THEIA_PORTRAIT_APPROVAL_REQUIRED';end if;
 return new;
end $$;
create trigger e4_portre_koru before update on public.karakterler for each row execute function e4.portre_koru();
create function public.e4_portre_aday(hedef uuid,alan text,yol text) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;k public.karakterler;
begin perform e4.yonetici();select * into strict k from public.karakterler where id=hedef;
 if alan not in ('kimlik_portresi_url','portal_portresi_url','tam_boy_portre_url') or (yol is not null and not exists(select from storage.objects where bucket_id='persona-portreleri' and name=yol and split_part(name,'/',1)=hedef::text)) then raise exception 'portre_gecersiz';end if;
 insert into e4.portre_gecmis(persona,alan,onceki,yeni,aktor) values(hedef,alan,to_jsonb(k)->>alan,yol,auth.uid()) returning id into i;return i;
end $$;
create function public.e4_portre_karar(hedef uuid,onay boolean) returns void language plpgsql security definer set search_path='' as $$
declare p e4.portre_gecmis;k public.karakterler;
begin perform e4.yonetici();select * into strict p from e4.portre_gecmis where id=hedef and durum='bekliyor' for update;
 select * into strict k from public.karakterler where id=p.persona for update;
 if onay then
  if (to_jsonb(k)->>p.alan) is distinct from p.onceki then raise exception 'portre_cakismasi';end if;
  insert into e4.kimlik_yazma values(p.persona,txid_current());
  execute format('update public.karakterler set %I=$1 where id=$2',p.alan) using p.yeni,p.persona;
  delete from e4.kimlik_yazma where persona=p.persona;
 end if;
 update e4.portre_gecmis set durum=case when onay then 'muhurlu' else 'ret' end where id=hedef;
end $$;
create function public.e4_portre_liste(hedef uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(p)),'[]') from e4.portre_gecmis p join public.karakterler k on k.id=p.persona where p.persona=hedef and (public.is_admin() or k.kullanici_id=auth.uid())
$$;
create function public.e4_portre_goster(hedef uuid,goster boolean) returns void language plpgsql security definer set search_path='' as $$
begin update e4.portre_gecmis p set goster=e4_portre_goster.goster from public.karakterler k where p.id=hedef and p.persona=k.id and k.kullanici_id=auth.uid() and p.durum='muhurlu';
 if not found then raise exception 'yetki_yok';end if;end $$;
create table e4.evrim_gorev_kosul(gorev uuid primary key references e4.gorev,arketip public.atlas_arketip,unsur_no integer check(unsur_no between 1 and 7),unsur public.atlas_unsur_durumu,check((unsur_no is null)=(unsur is null)));
create function public.e4_evrim_gorev_kosul(hedef uuid,arketip public.atlas_arketip,unsur_no integer,unsur public.atlas_unsur_durumu) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();insert into e4.evrim_gorev_kosul values(hedef,arketip,unsur_no,unsur) on conflict(gorev) do update set arketip=excluded.arketip,unsur_no=excluded.unsur_no,unsur=excluded.unsur;end $$;
create or replace function e4.gorev_uygun(hedef uuid,kisi uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from e4.gorev g join public.karakterler k on k.id=kisi join public.profiles p on p.id=k.kullanici_id
 where g.id=hedef and e4.onayli(k) and (not g.kabile_gerekli or p.rol='kabileli')
 and coalesce(p.yildiz_tozu,0)>=greatest(g.gerekli_toz,g.giris_maliyeti)
 and (g.gerekli_urun is null or exists(select from public.karakter_envanteri e where e.kullanici_id=p.id and e.urun_id=g.gerekli_urun and e.e4_durum='sahipli'))
 and not exists(select from e4.bag_gorev b where b.gorev=g.id and not e4.bag_etkin(b.tur,kisi))
 and not exists(select from e4.evrim_gorev_kosul c where c.gorev=g.id and not exists(select from public.persona_atlaslari a where a.persona_id=kisi and (case when c.arketip is null then true else c.arketip=any(a.arketipler) end) and (case when c.unsur_no is null then true else a.unsurlar[c.unsur_no]=c.unsur end))))
$$;
do $$declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and (proname like 'e4_evrim_%' or proname like 'e4_portre_%') loop execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('persona_kronik_olustur','persona_kronik_guncelle','persona_kronik_sil') loop execute format('revoke all on function %s from public,anon,authenticated',f);end loop;
end$$;
notify pgrst,'reload schema';
commit;
