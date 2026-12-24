begin;
alter table e4.gorev add column olusturan uuid references public.profiles,
 add column ortam text check(ortam in ('fiziksel','dijital','karma')),
 add column harita uuid references public.gecit_noktalari,
 add column kabile_gerekli boolean not null default false,
 add column gerekli_urun uuid references public.magaza_urunleri,
 add column gerekli_toz integer not null default 0 check(gerekli_toz>=0),
 add column sure_sonucu text not null default 'inceleme' check(sure_sonucu in ('inceleme','basarisiz')),
 add column sonuc_kapsam text not null default 'kisisel' check(sonuc_kapsam in ('kisisel','kabile','genel'));
alter table e4.gorev_asama add column mod text not null default 'manuel' check(mod in ('manuel','otomatik')),
 add column onkosul uuid references e4.gorev;
create table e4.gorev_asama_sonuc(
 deneme uuid references e4.gorev_deneme, no integer, durum text not null check(durum in ('bekliyor','onay','iade')),
 kanit text, sunum_at timestamptz not null default now(), karar_at timestamptz, gerekce text,
 primary key(deneme,no)
);
create table e4.gorev_ortak(id uuid primary key default gen_random_uuid(),gorev uuid not null references e4.gorev,ad text not null, sonuc_modu text not null check(sonuc_modu in ('ortak','bireysel')));
alter table e4.gorev_deneme add column ortak uuid references e4.gorev_ortak, add column sure_inceleme boolean not null default false, add column giris_hareket uuid unique references e4.toz_hareket;
create table e4.gorev_odul(id uuid primary key default gen_random_uuid(),gorev uuid not null references e4.gorev,asama integer, tur text not null check(tur in ('toz','esya','gorev')),miktar integer not null check(miktar>0),urun uuid references public.magaza_urunleri,hedef_gorev uuid references e4.gorev,teslim text not null check(teslim in ('otomatik','manuel')),check((tur='esya')=(urun is not null)),check((tur='gorev')=(hedef_gorev is not null)));
create table e4.gorev_hakedis(id uuid primary key default gen_random_uuid(),deneme uuid not null references e4.gorev_deneme,odul uuid not null references e4.gorev_odul,teslim_at timestamptz,gecersiz boolean not null default false,unique(deneme,odul));
alter table e4.gorev_odul add column dagitim text not null default 'esit' check(dagitim in ('esit','kisisel','paylastirilmis'));
alter table e4.gorev_hakedis add column pay integer check(pay>=0);
create function public.e4_gorev_odul_dagitim(hedef uuid,dagitim text) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();
 update e4.gorev_odul o set dagitim=e4_gorev_odul_dagitim.dagitim where o.id=hedef and not exists(select from e4.gorev_deneme d where d.gorev=o.gorev);
 if not found then raise exception 'odul_kilitli';end if;
end $$;
create function public.e4_gorev_odul_pay(hedef uuid,pay integer) returns void language plpgsql security definer set search_path='' as $$
declare h e4.gorev_hakedis;o e4.gorev_odul;grp uuid;
begin perform e4.yonetici();
 select * into strict h from e4.gorev_hakedis where id=hedef for update;
 select * into strict o from e4.gorev_odul where id=h.odul for update;
 select ortak into grp from e4.gorev_deneme where id=h.deneme;
 if h.teslim_at is not null or h.gecersiz or o.dagitim='esit' or pay is null or pay<0 then raise exception 'pay_gecersiz';end if;
 if o.dagitim='paylastirilmis' then
  if grp is null or (select coalesce(sum(x.pay),0) from e4.gorev_hakedis x join e4.gorev_deneme d on d.id=x.deneme where x.odul=o.id and d.ortak=grp and x.id<>hedef)+pay>o.miktar then raise exception 'odul_toplami_asildi';end if;
 end if;
 update e4.gorev_hakedis set pay=e4_gorev_odul_pay.pay where id=hedef;
end $$;
create table e4.gorev_odul_erisimi(deneme uuid references e4.gorev_deneme,odul uuid references e4.gorev_odul,persona uuid not null references public.karakterler,gorev uuid not null references e4.gorev,primary key(deneme,odul));
create table e4.gorev_duzeltme(id uuid primary key default gen_random_uuid(),deneme uuid not null references e4.gorev_deneme,eski text not null,yeni text not null,gerekce text not null,aktor uuid not null references public.profiles,tarih timestamptz not null default now());
create table e4.gorev_odul_inceleme(deneme uuid references e4.gorev_deneme,hareket uuid not null,tur text not null,gerekce text not null,sonuc text,karar_gerekcesi text,primary key(deneme,hareket,tur));
alter table e4.gorev_deneme add column kanit_kapsam uuid references e4.kapsam;
create function e4.gorev_sonuc_kapsam() returns trigger language plpgsql security definer set search_path='' as $$
declare t text;
begin
 if new.kaynak_turu='gorev_sonuc' then
  select g.sonuc_kapsam into t from e4.gorev_deneme d join e4.gorev g on g.id=d.gorev where d.id=new.kaynak_id;
  if t is not null then update e4.kapsam set tur=t where id=new.kapsam;end if;
 end if;
 return new;
end $$;
create trigger e4_gorev_sonuc_kapsam before insert on e4.olay for each row execute function e4.gorev_sonuc_kapsam();
create function e4.gorev_uygun(hedef uuid,kisi uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from e4.gorev g join public.karakterler k on k.id=kisi join public.profiles p on p.id=k.kullanici_id
 where g.id=hedef and e4.onayli(k) and (not g.kabile_gerekli or p.rol='kabileli')
 and coalesce(p.yildiz_tozu,0)>=greatest(g.gerekli_toz,g.giris_maliyeti)
 and (g.gerekli_urun is null or exists(select from public.karakter_envanteri e where e.kullanici_id=p.id and e.urun_id=g.gerekli_urun and e.e4_durum='sahipli')))
$$;
create or replace function public.e4_gorev_yayinla(baslik text,onbilgi text,icerik text,mod text,tekrar boolean,sabit_son timestamptz,sure_saat integer,terk boolean,odul integer,kapsam text,onceki uuid default null,maliyet integer default 0) returns uuid
language plpgsql security definer set search_path='' as $$
declare s uuid; g uuid;
begin perform e4.yonetici();
 insert into e4.kapsam default values returning id into s;
 perform e4.paylas(s,kapsam,'{}',null);
 insert into e4.gorev(baslik,onbilgi,icerik,kapsam,mod,tekrar,sabit_son,sure,terk,odul,yayin,onceki,giris_maliyeti,olusturan)
 values(baslik,onbilgi,icerik,s,mod,tekrar,sabit_son,make_interval(hours=>sure_saat),terk,odul,true,onceki,maliyet,auth.uid()) returning id into g;
 return g;
end $$;
create function public.e4_gorev_ayar(hedef uuid,ortam text,harita uuid,kabile boolean,urun uuid,toz integer,sure_sonucu text,sonuc_kapsam text) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();
 perform 1 from e4.gorev where id=hedef for update;
 if exists(select from e4.gorev_deneme where gorev=hedef) then raise exception 'gorev_kilitli';end if;
 update e4.gorev set olusturan=auth.uid(),ortam=e4_gorev_ayar.ortam,harita=e4_gorev_ayar.harita,kabile_gerekli=kabile,gerekli_urun=urun,gerekli_toz=toz,sure_sonucu=e4_gorev_ayar.sure_sonucu,sonuc_kapsam=e4_gorev_ayar.sonuc_kapsam where id=hedef;
 if not found then raise exception 'gorev_yok';end if;
end $$;
create function public.e4_gorev_asama_ekle(hedef uuid,baslik text,mod text,onkosul uuid default null) returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin perform e4.yonetici();
 perform 1 from e4.gorev where id=hedef for update;
 if exists(select from e4.gorev_deneme where gorev=hedef) or (mod='otomatik' and (onkosul is null or onkosul=hedef)) then raise exception 'asama_gecersiz';end if;
 select coalesce(max(no),0)+1 into n from e4.gorev_asama where gorev=hedef;
 insert into e4.gorev_asama(gorev,no,baslik,mod,onkosul) values(hedef,n,baslik,mod,onkosul);return n;
end $$;
create or replace function public.e4_gorev_basla(hedef uuid,atama uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare g e4.gorev; k uuid; d uuid; an timestamptz:=clock_timestamp();
begin
 select * into strict g from e4.gorev where id=hedef and yayin for update;
 if atama is not null then perform e4.yonetici();k:=atama;
 else select id into strict k from public.karakterler where kullanici_id=auth.uid();end if;
 if (atama is null and (g.mod='atama' or (not e4.okur(g.kapsam) and not exists(select from e4.gorev_odul_erisimi r where r.persona=k and r.gorev=g.id)))) or (g.sabit_son is not null and g.sabit_son<=an) then raise exception 'gorev_uygun_degil';end if;
 if g.onceki is not null and not exists(select from e4.gorev_deneme where gorev=g.onceki and persona=k and durum='tamamlandi') then raise exception 'onceki_gorev_gerekli';end if;
 select id into d from e4.gorev_deneme where gorev=g.id and persona=k and durum in ('basvuru','aktif','kanit');
 if found then return d;end if;
 if not e4.gorev_uygun(g.id,k) then raise exception 'gorev_uygun_degil';end if;
 if not g.tekrar and exists(select from e4.gorev_deneme where gorev=g.id and persona=k) then
 delete from e4.gorev_tekrar_izni where gorev=g.id and persona=k;
 if not found then raise exception 'tekrar_izni_gerekli';end if;
 end if;
 insert into e4.gorev_deneme(gorev,persona,durum,baslangic,son,odul) values(g.id,k,case when g.mod='basvuru' and atama is null then 'basvuru' else 'aktif' end,case when g.mod<>'basvuru' or atama is not null then an end,coalesce(g.sabit_son,an+g.sure),g.odul) returning id into d;
 if g.giris_maliyeti>0 and (g.mod<>'basvuru' or atama is not null) then
  update e4.gorev_deneme set giris_hareket=e4.toz_isle(gen_random_uuid(),(select kullanici_id from public.karakterler where id=k),-g.giris_maliyeti,'gorev_giris',g.baslik,auth.uid()) where id=d;
 end if;
 return d;
end $$;
create function public.e4_gorev_asama_sun(hedef uuid,asama integer,metin text) returns void language plpgsql security definer set search_path='' as $$
declare d e4.gorev_deneme; a e4.gorev_asama;
begin
 select x.* into strict d from e4.gorev_deneme x join public.karakterler k on k.id=x.persona where x.id=hedef and k.kullanici_id=auth.uid() for update of x;
 if d.durum<>'aktif' or d.son<clock_timestamp() then raise exception 'kanit_kapali';end if;
 select * into strict a from e4.gorev_asama where gorev=d.gorev and no=asama;
 if exists(select from e4.gorev_asama x where x.gorev=d.gorev and x.no<asama and not exists(select from e4.gorev_asama_sonuc v where v.deneme=hedef and v.no=x.no and v.durum='onay')) then raise exception 'onceki_asama_gerekli';end if;
 if a.mod='otomatik' and not exists(select from e4.gorev_deneme where gorev=a.onkosul and persona=d.persona and durum='tamamlandi') then raise exception 'otomatik_kanit_yok';end if;
 if a.mod='manuel' and coalesce(btrim(metin),'')='' then raise exception 'kanit_gerekli';end if;
 insert into e4.gorev_asama_sonuc(deneme,no,durum,kanit,karar_at) values(hedef,asama,case when a.mod='otomatik' then 'onay' else 'bekliyor' end,metin,case when a.mod='otomatik' then now() end)
 on conflict(deneme,no) do update set durum=excluded.durum,kanit=excluded.kanit,sunum_at=now() where e4.gorev_asama_sonuc.durum='iade';
end $$;
create function public.e4_gorev_asama_karar(hedef uuid,asama integer,onay boolean,neden text) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();
 if coalesce(btrim(neden),'')='' then raise exception 'gerekce_gerekli';end if;
 update e4.gorev_asama_sonuc set durum=case when onay then 'onay' else 'iade' end,karar_at=now(),gerekce=neden where deneme=hedef and no=asama and durum='bekliyor';
 if not found then raise exception 'asama_karar_yok';end if;
 if onay then
  update e4.gorev_deneme d set durum='kanit' where d.id=hedef and d.durum='aktif' and d.son<=clock_timestamp()
   and not exists(select from e4.gorev_asama a where a.gorev=d.gorev and not exists(select from e4.gorev_asama_sonuc v where v.deneme=d.id and v.no=a.no and v.durum='onay'));
 end if;
end $$;
create or replace function public.e4_gorev_karar(hedef uuid,yeni text,neden text) returns void language plpgsql security definer set search_path='' as $$
declare d e4.gorev_deneme; g e4.gorev; kisi uuid;
begin
 perform e4.yonetici();select * into strict d from e4.gorev_deneme where id=hedef for update;
 select * into strict g from e4.gorev where id=d.gorev;
 if d.durum=yeni then return;end if;
 if yeni='tamamlandi' and exists(select from e4.gorev_asama a where a.gorev=d.gorev and not exists(select from e4.gorev_asama_sonuc v where v.deneme=d.id and v.no=a.no and v.durum='onay')) then raise exception 'asamalar_bekleniyor';end if;
 if d.durum='basvuru' and yeni='aktif' and g.sabit_son is not null and g.sabit_son<=clock_timestamp() then raise exception 'gorev_suresi_doldu';end if;
 if d.durum='basvuru' and yeni='aktif' and not e4.gorev_uygun(g.id,d.persona) then raise exception 'gorev_uygun_degil';end if;
 if not ((d.durum='basvuru' and yeni in ('aktif','ret')) or (d.durum='kanit' and yeni in ('aktif','tamamlandi','basarisiz','iptal')) or (d.durum='aktif' and yeni in ('basarisiz','iptal'))) then raise exception 'gecersiz_gecis';end if;
 if coalesce(btrim(neden),'')='' then raise exception 'gerekce_gerekli';end if;
 update e4.gorev_deneme set durum=yeni,gerekce=neden,baslangic=case when d.durum='basvuru' and yeni='aktif' then now() else baslangic end,
 son=case when d.durum='basvuru' and yeni='aktif' then coalesce(g.sabit_son,now()+g.sure) else son end,sonuc_at=case when yeni not in ('aktif') then now() end where id=hedef;
 if d.durum='basvuru' and yeni='aktif' and g.giris_maliyeti>0 then
  update e4.gorev_deneme set giris_hareket=e4.toz_isle(gen_random_uuid(),(select kullanici_id from public.karakterler where id=d.persona),-g.giris_maliyeti,'gorev_giris',g.baslik,auth.uid()) where id=hedef;
 end if;
 if yeni in ('tamamlandi','basarisiz','iptal','ret') then
  perform e4.kaynak('gorev_sonuc',d.id,g.baslik||' · '||yeni,now(),auth.uid(),d.persona,g.sonuc_kapsam);
  if yeni='tamamlandi' and d.odul>0 then select kullanici_id into strict kisi from public.karakterler where id=d.persona;perform e4.toz_isle(d.id,kisi,d.odul,'gorev_odulu',g.baslik,auth.uid());end if;
 end if;
end $$;
create or replace function public.e4_gorev_liste() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'baslik',g.baslik,'onbilgi',g.onbilgi,'mod',g.mod,'odul',g.odul,'maliyet',g.giris_maliyeti,'icerik',case when d.durum in ('aktif','kanit','tamamlandi') or public.is_admin() then g.icerik end,'deneme',d.id,'durum',d.durum,'son',coalesce(d.son,g.sabit_son),'asamalar',coalesce((select jsonb_agg(jsonb_build_object('no',a.no,'baslik',a.baslik,'mod',a.mod,'durum',(select durum from e4.gorev_asama_sonuc v where v.deneme=d.id and v.no=a.no)) order by a.no) from e4.gorev_asama a where a.gorev=g.id and (d.id is not null or public.is_admin())),'[]'::jsonb))),'[]')
 from e4.gorev g left join lateral(select x.* from e4.gorev_deneme x join public.karakterler k on k.id=x.persona where x.gorev=g.id and k.kullanici_id=auth.uid() order by x.baslangic desc nulls first limit 1)d on true where g.yayin and (e4.okur(g.kapsam) or d.id is not null or exists(select from e4.gorev_odul_erisimi r join public.karakterler k on k.id=r.persona where r.gorev=g.id and k.kullanici_id=auth.uid()))
$$;
create function public.e4_gorev_ortak_olustur(hedef uuid,ad text,sonuc_modu text) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;
begin perform e4.yonetici();insert into e4.gorev_ortak(gorev,ad,sonuc_modu) values(hedef,ad,sonuc_modu) returning id into i;return i;end $$;
create function public.e4_gorev_ortak_ekle(hedef uuid,denemeler uuid[]) returns void language plpgsql security definer set search_path='' as $$
declare g uuid;
begin perform e4.yonetici();select gorev into strict g from e4.gorev_ortak where id=hedef for update;
 if exists(select from unnest(denemeler) i where not exists(select from e4.gorev_deneme d where d.id=i and d.gorev=g and d.durum in ('aktif','kanit') and (d.ortak is null or d.ortak=hedef))) then raise exception 'katilimci_gecersiz';end if;
 update e4.gorev_deneme set ortak=hedef where id=any(denemeler);
end $$;
create function public.e4_gorev_ortak_sonuc(hedef uuid,yeni text,neden text) returns void language plpgsql security definer set search_path='' as $$
declare d record;
begin perform e4.yonetici();
 perform 1 from e4.gorev_ortak where id=hedef and sonuc_modu='ortak' for update;
 if not found then raise exception 'ortak_sonuc_yok';end if;
 if yeni not in ('tamamlandi','basarisiz','iptal') then raise exception 'sonuc_gecersiz';end if;
 for d in select id from e4.gorev_deneme where ortak=hedef order by id for update loop perform public.e4_gorev_karar(d.id,yeni,neden);end loop;
end $$;
create function public.e4_gorev_odul_ekle(hedef uuid,tur text,miktar integer,urun uuid,hedef_gorev uuid,teslim text,asama integer default null) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;
begin perform e4.yonetici();
 perform 1 from e4.gorev where id=hedef for update;
 if exists(select from e4.gorev_deneme where gorev=hedef) or (asama is not null and not exists(select from e4.gorev_asama where gorev=hedef and no=asama)) then raise exception 'odul_gecersiz';end if;
 insert into e4.gorev_odul(gorev,asama,tur,miktar,urun,hedef_gorev,teslim) values(hedef,asama,tur,miktar,urun,hedef_gorev,teslim) returning id into i;return i;
end $$;
create function e4.gorev_hakedis_yaz() returns trigger language plpgsql security definer set search_path='' as $$
declare g uuid; d uuid; n integer;
begin
 if tg_table_name='gorev_deneme' then
  if new.durum<>'tamamlandi' then return new;end if;g:=new.gorev;d:=new.id;n:=null;
 else
  if new.durum<>'onay' then return new;end if;d:=new.deneme;n:=new.no;select gorev into g from e4.gorev_deneme where id=d;
 end if;
 insert into e4.gorev_hakedis(deneme,odul) select d,id from e4.gorev_odul where gorev=g and asama is not distinct from n on conflict(deneme,odul) do nothing;
 return new;
end $$;
create trigger e4_gorev_hakedis after update of durum on e4.gorev_deneme for each row execute function e4.gorev_hakedis_yaz();
create trigger e4_asama_hakedis after insert or update of durum on e4.gorev_asama_sonuc for each row execute function e4.gorev_hakedis_yaz();
create function e4.gorev_esya_edin(anahtar uuid,kisi uuid,urun uuid,adet integer,neden text,aktor uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare u public.magaza_urunleri; e uuid; k uuid;
begin

 if adet is null or adet<1 or coalesce(btrim(neden),'')='' then raise exception 'edinim_gecersiz';end if;
 select * into strict u from public.magaza_urunleri where id=urun for update;
 if u.esya_sinifi is null or (u.esya_sinifi<>'standart' and adet<>1) then raise exception 'sinif_gecersiz';end if;
 select esya into e from e4.esya_hareket where id=anahtar and yeni=kisi and tur='edinim' and miktar=adet and gerekce=neden;
 if found then
  if not exists(select from public.karakter_envanteri where id=e and urun_id=urun) then raise exception 'islem_uyusmazligi';end if;
  return e;
 end if;
 if u.esya_sinifi='benzersiz' and (exists(select from e4.esya_benzersiz b where b.urun=gorev_esya_edin.urun) or exists(select from public.karakter_envanteri where urun_id=urun)) then raise exception 'benzersiz_mevcut';end if;
 if u.esya_sinifi='standart' then
  select id into e from public.karakter_envanteri where kullanici_id=kisi and urun_id=urun and e4_durum='sahipli' order by id limit 1 for update;
  if e is not null then update public.karakter_envanteri set miktar=miktar+adet where id=e;end if;
 end if;
 if e is null then insert into public.karakter_envanteri(kullanici_id,urun_id,miktar) values(kisi,urun,adet) returning id into e;end if;
 if u.esya_sinifi='benzersiz' then insert into e4.esya_benzersiz values(urun,e);end if;
 insert into e4.esya_hareket(id,esya,yeni,tur,aktor,miktar,gerekce) values(anahtar,e,kisi,'edinim',aktor,adet,neden);
 select id into k from public.karakterler where kullanici_id=kisi;
 if k is not null then perform e4.kaynak('esya',anahtar,neden,now(),aktor,k);end if;
 return e;
end $$;
create function e4.gorev_odul_teslim(hedef uuid,aktor uuid) returns void language plpgsql security definer set search_path='' as $$
declare h e4.gorev_hakedis; o e4.gorev_odul; d e4.gorev_deneme; kisi uuid; adet integer;
begin select * into strict h from e4.gorev_hakedis where id=hedef for update;
 if h.gecersiz then raise exception 'odul_gecersiz';end if;
 if h.teslim_at is not null then return;end if;
 select * into strict o from e4.gorev_odul where id=h.odul;
 select * into strict d from e4.gorev_deneme where id=h.deneme;
 adet:=case when o.dagitim='esit' then o.miktar else h.pay end;
 if adet is null then raise exception 'odul_payi_bekliyor';end if;
 if adet=0 then update e4.gorev_hakedis set gecersiz=true where id=hedef;return;end if;
 select kullanici_id into strict kisi from public.karakterler where id=d.persona;
 if o.tur='toz' then perform e4.toz_isle(h.id,kisi,adet,'gorev_odulu','Görev hakedişi',aktor);
 elsif o.tur='esya' then perform e4.gorev_esya_edin(h.id,kisi,o.urun,adet,'Görev hakedişi',aktor);
 else insert into e4.gorev_odul_erisimi values(d.id,o.id,d.persona,o.hedef_gorev) on conflict do nothing;end if;
 update e4.gorev_hakedis set teslim_at=now() where id=hedef;
end $$;
create or replace function public.e4_gorev_odul_teslim(hedef uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();perform e4.gorev_odul_teslim(hedef,auth.uid());end $$;
alter table e4.gorev_hakedis add column hata text,add column tekrar_at timestamptz not null default now();
create function e4.gorev_otomatik_odul() returns integer language plpgsql security definer set search_path='' as $$
declare r record;n integer:=0;
begin
 for r in select h.id,g.olusturan from e4.gorev_hakedis h join e4.gorev_odul o on o.id=h.odul join e4.gorev g on g.id=o.gorev
 where h.teslim_at is null and not h.gecersiz and o.teslim='otomatik' and g.olusturan is not null and h.tekrar_at<=now() limit 50 for update of h skip locked loop
  begin
   perform e4.gorev_odul_teslim(r.id,r.olusturan);update e4.gorev_hakedis set hata=null where id=r.id;n:=n+1;
  exception when others then update e4.gorev_hakedis set hata=sqlstate,tekrar_at=now()+interval '1 minute' where id=r.id;
  end;
 end loop;return n;
end $$;
create function public.e4_gorev_sonuc_duzelt(hedef uuid,yeni text,neden text) returns uuid language plpgsql security definer set search_path='' as $$
declare d e4.gorev_deneme; x uuid; o uuid;
begin perform e4.yonetici();select * into strict d from e4.gorev_deneme where id=hedef for update;
 if d.durum not in ('tamamlandi','basarisiz','terk','iptal','ret') or yeni not in ('basarisiz','iptal','tamamlandi') or coalesce(btrim(neden),'')='' then raise exception 'duzeltme_gecersiz';end if;
 if d.durum=yeni then return null;end if;
 insert into e4.gorev_duzeltme(deneme,eski,yeni,gerekce,aktor) values(hedef,d.durum,yeni,neden,auth.uid()) returning id into x;
 update e4.gorev_deneme set durum=yeni,gerekce=neden,sonuc_at=now() where id=hedef;
 select id into o from e4.olay where kaynak_turu='gorev_sonuc' and kaynak_id=hedef;
 if o is null then perform e4.kaynak('gorev_sonuc',hedef,'Görev · '||yeni,now(),auth.uid(),d.persona);
 else perform public.e4_olay_duzelt(o,'Görev · '||yeni,case when yeni='iptal' then 'iptal' else 'gecerli' end,neden);end if;
 if yeni<>'tamamlandi' then
  update e4.gorev_hakedis set gecersiz=true where deneme=hedef and odul in (select id from e4.gorev_odul where asama is null);
  delete from e4.gorev_odul_erisimi where deneme=hedef and odul in (select id from e4.gorev_odul where asama is null);
  insert into e4.gorev_odul_inceleme(deneme,hareket,tur,gerekce)
   select hedef,id,'toz',neden from e4.toz_hareket where id=hedef or id in (select h.id from e4.gorev_hakedis h where deneme=hedef and gecersiz)
   on conflict do nothing;
  insert into e4.gorev_odul_inceleme(deneme,hareket,tur,gerekce)
   select hedef,id,'esya',neden from e4.esya_hareket where id in (select h.id from e4.gorev_hakedis h where deneme=hedef and gecersiz) on conflict do nothing;
 end if;
 return x;
end $$;
create function public.e4_gorev_odul_incele(hedef uuid,hareket uuid,tur text,karar text,neden text) returns void language plpgsql security definer set search_path='' as $$
declare h e4.esya_hareket; e public.karakter_envanteri; anahtar uuid:=gen_random_uuid(); k uuid;
begin perform e4.yonetici();
 if karar not in ('koru','duzelt') or coalesce(btrim(neden),'')='' then raise exception 'karar_gecersiz';end if;
 if not exists(select from e4.gorev_odul_inceleme i where i.deneme=hedef and i.hareket=e4_gorev_odul_incele.hareket and i.tur=e4_gorev_odul_incele.tur and sonuc is null for update) then raise exception 'inceleme_yok';end if;
 if karar='duzelt' then
  if tur='toz' then perform public.e4_toz_duzelt(hareket,gen_random_uuid(),neden);
  else
   select * into strict h from e4.esya_hareket where id=hareket;
   select * into strict e from public.karakter_envanteri where id=h.esya for update;
   if e.kullanici_id is distinct from h.yeni or e.e4_durum<>'sahipli' or h.miktar is null or e.miktar<h.miktar
    or exists(select from e4.esya_hareket x where x.esya=h.esya and x.id<>h.id and x.tarih>=h.tarih)
    or exists(select from e4.devir d where d.esya=e.id and not d.iptal and not d.tamamlandi) then
     raise exception 'esya_baglantili_hareket_incelemesi_gerekli';
   end if;
   if e.miktar=h.miktar then update public.karakter_envanteri set e4_durum='yok',takili_mi=false where id=e.id;
   else update public.karakter_envanteri set miktar=miktar-h.miktar where id=e.id;end if;
   insert into e4.esya_hareket(id,esya,eski,tur,aktor,miktar,gerekce) values(anahtar,e.id,e.kullanici_id,'gorev_odulu_duzelt',auth.uid(),h.miktar,neden);
   select id into k from public.karakterler where kullanici_id=e.kullanici_id;
   if k is not null then perform e4.kaynak('esya',anahtar,'Görev eşya ödülü düzeltmesi',now(),auth.uid(),k);end if;
  end if;
 end if;
 update e4.gorev_odul_inceleme i set sonuc=karar,karar_gerekcesi=neden where i.deneme=hedef and i.hareket=e4_gorev_odul_incele.hareket and i.tur=e4_gorev_odul_incele.tur;
end $$;
create function public.e4_gorev_iptal_iade(hedef uuid,anahtar uuid,neden text) returns uuid language plpgsql security definer set search_path='' as $$
declare d e4.gorev_deneme;
begin
 perform e4.yonetici();
 select * into strict d from e4.gorev_deneme where id=hedef for update;
 if d.durum<>'iptal' or d.giris_hareket is null then raise exception 'iade_gecersiz';end if;
 return public.e4_toz_duzelt(d.giris_hareket,anahtar,neden);
end $$;
create function e4.gorev_sure_isle() returns integer language plpgsql security definer set search_path='' as $$
declare d record;n integer:=0;
begin
 for d in select x.*,g.sure_sonucu,g.olusturan,g.baslik from e4.gorev_deneme x join e4.gorev g on g.id=x.gorev where x.durum='aktif' and x.son<=clock_timestamp() and not x.sure_inceleme and not exists(select from e4.gorev_asama_sonuc a where a.deneme=x.id and a.durum='bekliyor') limit 100 for update of x skip locked loop
  if d.sure_sonucu='inceleme' or d.olusturan is null then update e4.gorev_deneme set sure_inceleme=true where id=d.id;
  else update e4.gorev_deneme set durum='basarisiz',sonuc_at=now(),gerekce='Süre doldu' where id=d.id;perform e4.kaynak('gorev_sonuc',d.id,d.baslik||' · basarisiz',now(),d.olusturan,d.persona);end if;
  n:=n+1;
 end loop;return n;
end $$;
create or replace function public.e4_gorev_sure_dolumu() returns integer language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();return e4.gorev_sure_isle();end $$;
alter function e4.teslim(uuid,boolean) rename to teslim_onceki;
create function e4.teslim(kisi uuid default null,zorla boolean default false) returns integer language plpgsql security definer set search_path='' as $$
begin perform e4.gorev_sure_isle();perform e4.gorev_otomatik_odul();return e4.teslim_onceki(kisi,zorla);end $$;
create function public.e4_gorev_kanit_kapsam(hedef uuid,yeni text,kisiler uuid[] default '{}') returns void language plpgsql security definer set search_path='' as $$
declare d e4.gorev_deneme;s uuid;
begin select x.* into strict d from e4.gorev_deneme x join public.karakterler k on k.id=x.persona where x.id=hedef and (k.kullanici_id=auth.uid() or public.is_admin()) for update of x;
 s:=d.kanit_kapsam;if s is null then insert into e4.kapsam(sahip) values(d.persona) returning id into s;update e4.gorev_deneme set kanit_kapsam=s where id=hedef;end if;
 perform e4.paylas(s,yeni,kisiler,null);
end $$;
create function public.e4_gorev_kanit_oku(hedef uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('metin',p.metin,'tarih',p.tarih)),'[]') from e4.gorev_kanit p join e4.gorev_deneme d on d.id=p.deneme join public.karakterler k on k.id=d.persona where d.id=hedef and (k.kullanici_id=auth.uid() or public.is_admin() or e4.okur(d.kanit_kapsam))
$$;
create or replace function public.e4_medya_izin(ad text,yaz boolean) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from e4.medya m join e4.medya_iz b on b.medya=m.id join public.karakterler k on k.id=m.sahip where m.yol=ad and e4.iz_okur(b.iz) and (not yaz or (k.kullanici_id=auth.uid() and m.olusturma>now()-interval '15 minutes')))
 or exists(select from e4.gorev_medya m join e4.gorev_deneme d on d.id=m.deneme join public.karakterler k on k.id=d.persona where m.yol=ad and ((not yaz and (public.is_admin() or e4.okur(d.kanit_kapsam))) or k.kullanici_id=auth.uid()) and (not yaz or (d.durum='aktif' and d.son>=clock_timestamp() and m.tarih>now()-interval '15 minutes')))
$$;
create function public.e4_gorev_medya_liste(hedef uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(m.yol),'[]') from e4.gorev_medya m join storage.objects o on o.bucket_id='e4-private' and o.name=m.yol where m.deneme=hedef and public.e4_medya_izin(m.yol,false)
$$;
create function public.e4_gorev_yonetim_ek() returns jsonb language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();return jsonb_build_object('asamalar',coalesce((select jsonb_agg(to_jsonb(a)) from e4.gorev_asama_sonuc a),'[]'),'hakedis',coalesce((select jsonb_agg(to_jsonb(h)) from e4.gorev_hakedis h),'[]'),'oduller',coalesce((select jsonb_agg(to_jsonb(o)) from e4.gorev_odul o),'[]'),'inceleme',coalesce((select jsonb_agg(to_jsonb(i)) from e4.gorev_odul_inceleme i),'[]'),'ortak',coalesce((select jsonb_agg(to_jsonb(o)) from e4.gorev_ortak o),'[]'));end $$;
do $$declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname like 'e4_gorev_%' loop execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;end$$;
revoke all on all tables in schema e4 from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
