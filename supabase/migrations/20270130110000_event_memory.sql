begin;
-- Trusted internal event writer, with a permanent source identity.
create function e4.kaynak(tur text,kaynak uuid,baslik text,tarih timestamptz,aktor uuid,persona uuid,erisim text default 'kisisel') returns uuid
language plpgsql security definer set search_path='' as $$
declare o uuid; s uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(tur||kaynak::text,0));
 select id into o from e4.olay where kaynak_turu=tur and kaynak_id=kaynak;
 if o is null then
  insert into e4.kapsam(tur) values(erisim) returning id into s;
  insert into e4.olay(kaynak_turu,kaynak_id,aile,olay_at,dogrulayan,kanit,kapsam) values(tur,kaynak,'yasanmislik',tarih,aktor,'Doğrulanmış kaynak',s) returning id into o;
  insert into e4.surum values(o,1,baslik,'gecerli','Kaynak doğrulandı',aktor,now());
 end if;
 insert into e4.ozne(olay,persona) values(o,persona) on conflict do nothing;
 return o;
end $$;
alter table e4.ozne add column gecerli boolean not null default true;
create or replace function e4.iz_okur(hedef uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from e4.iz i join e4.olay o on o.id=i.olay join public.karakterler k on k.id=i.persona join e4.ozne z on z.olay=i.olay and z.persona=i.persona
 where i.id=hedef and (public.is_admin() or (z.gecerli and (select durum from e4.surum where olay=o.id order by no desc limit 1)<>'iptal'
 and (k.kullanici_id=auth.uid() or (e4.okur(o.kapsam) and (i.daraltma is null or e4.okur(i.daraltma)))))))
$$;
create table e4.ruh_katilim(id uuid primary key default gen_random_uuid(),oturum uuid not null references public.ruh_gecidi_oturumlari,persona uuid not null references public.karakterler,aktor uuid not null references public.profiles,kanit text not null check(btrim(kanit)<>''),gecerli boolean not null,tarih timestamptz default now(),unique(oturum,persona));
create table e4.bulusma_bekleyen(hedef uuid primary key references public.bulusmalar(id),aktarildi timestamptz);
create function e4.bulusma_isaretle() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.durum in ('tamamlandi','iptal') then insert into e4.bulusma_bekleyen values(new.id,null) on conflict(hedef) do update set aktarildi=null; end if;
 return new;
end $$;
create trigger e4_bulusma_kaynak after update of durum,baslik,gizlilik_seviyesi,ortam on public.bulusmalar for each row execute function e4.bulusma_isaretle();
create function e4.bulusma_aktar() returns integer language plpgsql security definer set search_path='' as $$
declare b record; k record; d record; o uuid; adet integer:=0; gorunum text; aktor uuid;
begin
 for b in select e.* from public.bulusmalar e join e4.bulusma_bekleyen q on q.hedef=e.id where q.aktarildi is null for update of q skip locked loop
  begin
  aktor:=coalesce((select islem_yapan_id from public.bulusma_durum_gecmisi where bulusma_id=b.id order by islem_at desc,id desc limit 1),b.sorumlu_id);
  gorunum:=case b.gizlilik_seviyesi when 'herkese_acik' then 'genel' when 'kabileli' then 'kabile' else 'kisisel' end;
  select id into o from e4.olay where kaynak_turu='bulusma' and kaynak_id=b.id for update;
  if o is not null then
   update e4.kapsam set tur=gorunum where id=(select kapsam from e4.olay where id=o) and tur<>gorunum;
   update e4.ozne z set gecerli=exists(select from public.bulusma_katilimlari k2 where k2.bulusma_id=b.id and k2.persona_id=z.persona and k2.katilim_durumu='katildi' and k2.basvuru_durumu='kabul_edildi') and b.durum='tamamlandi' and b.ortam in ('fiziksel','karma') where z.olay=o;
   if exists(select from e4.surum v where v.olay=o and v.no=(select max(no) from e4.surum where olay=o) and (v.baslik<>b.baslik or v.durum<>case when b.durum='iptal' then 'iptal' else 'gecerli' end)) then
    insert into e4.surum select o,max(no)+1,b.baslik,case when b.durum='iptal' then 'iptal' else 'gecerli' end,'Kaynak değişikliği',aktor,now() from e4.surum where olay=o;
   end if;
  end if;
  if b.durum='tamamlandi' and b.ortam in ('fiziksel','karma') then
   for k in select * from public.bulusma_katilimlari where bulusma_id=b.id and katilim_durumu='katildi' and basvuru_durumu='kabul_edildi' and persona_id is not null loop
    perform e4.kaynak('bulusma',b.id,b.baslik,b.baslangic_at,coalesce(k.katilim_onaylayan_id,aktor),k.persona_id,gorunum);
   end loop;
  end if;
  for d in select a.*,bk.persona_id from public.ilk_gecis_denetim_kayitlari a join public.bulusma_katilimlari bk on bk.id=a.katilim_id join public.ruh_gecidi_oturumlari r on r.id=a.oturum_id where bk.bulusma_id=b.id and r.kapanis_at is not null and bk.persona_id is not null and a.islem='dogrulandi' and not exists(select from public.ilk_gecis_denetim_kayitlari i where i.onceki_dogrulama_id=a.id) loop
   perform e4.kaynak('ilk_gecis',d.id,'İlk Geçiş',d.islem_at,d.islem_yapan_id,d.persona_id,'kisisel');
  end loop;
  for d in select r.*,s.kapanis_at from e4.ruh_katilim r join public.ruh_gecidi_oturumlari s on s.id=r.oturum where s.bulusma_id=b.id and s.kapanis_at is not null loop
   if d.gecerli then
    o:=e4.kaynak('ruh_gecidi',d.id,'Ruh Geçidi',d.kapanis_at,d.aktor,d.persona,'kisisel');
    update e4.ozne set gecerli=true where olay=o and persona=d.persona;
   else update e4.ozne set gecerli=false where olay=(select id from e4.olay where kaynak_turu='ruh_gecidi' and kaynak_id=d.id); end if;
  end loop;
  if not exists(select from public.ruh_gecidi_oturumlari s where s.bulusma_id=b.id and s.kapanis_at is null) then
   update e4.bulusma_bekleyen set aktarildi=now() where hedef=b.id;
  end if;
  adet:=adet+1;
  exception when others then continue;
  end;
 end loop;
 return adet;
end $$;
-- Corrections preserve the separate physical attendance memory.
create function e4.ilk_gecis_isaretle() returns trigger language plpgsql security definer set search_path='' as $$
declare o uuid;
begin
 insert into e4.bulusma_bekleyen(hedef) select bulusma_id from public.bulusma_katilimlari where id=new.katilim_id on conflict(hedef) do update set aktarildi=null;
 if new.islem='iptal_edildi' then
  select id into o from e4.olay where kaynak_turu='ilk_gecis' and kaynak_id=new.onceki_dogrulama_id for update;
  if o is not null then insert into e4.surum select o,max(no)+1,'İlk Geçiş','iptal',new.gerekce,new.islem_yapan_id,now() from e4.surum where olay=o; end if;
 end if;
 return new;
end $$;
create trigger e4_gecis_kaynak after insert on public.ilk_gecis_denetim_kayitlari for each row execute function e4.ilk_gecis_isaretle();
create function e4.bulusma_alt_isaretle() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into e4.bulusma_bekleyen values(new.bulusma_id,null) on conflict(hedef) do update set aktarildi=null;
 return new;
end $$;
create trigger e4_oturum_kapanis after update of kapanis_at on public.ruh_gecidi_oturumlari for each row execute function e4.bulusma_alt_isaretle();
create trigger e4_katilim_duzelt after update of katilim_durumu,persona_id,basvuru_durumu on public.bulusma_katilimlari for each row execute function e4.bulusma_alt_isaretle();
create function public.e4_ruh_dogrula(oturum uuid,persona uuid,kanit text,gecerli boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare d uuid; b uuid;
begin
 perform e4.yonetici();
 select bulusma_id into strict b from public.ruh_gecidi_oturumlari where id=oturum;
 if coalesce(btrim(kanit),'')='' then raise exception 'kanit_gerekli';end if;
 insert into e4.ruh_katilim(oturum,persona,aktor,kanit,gecerli) values(oturum,persona,auth.uid(),kanit,gecerli)
 on conflict on constraint ruh_katilim_oturum_persona_key do update set aktor=excluded.aktor,kanit=excluded.kanit,gecerli=excluded.gecerli returning id into d;
 insert into e4.bulusma_bekleyen values(b,null) on conflict(hedef) do update set aktarildi=null;
 return d;
end $$;
create function public.e4_bulusma_aktar() returns integer language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();return e4.bulusma_aktar();end $$;
-- Use the existing delivery consumer, including its existing cron schedule and Portal fallback.
alter function e4.teslim(uuid,boolean) rename to teslim_iz;
create function e4.teslim(kisi uuid default null,zorla boolean default false) returns integer language plpgsql security definer set search_path='' as $$
begin perform e4.bulusma_aktar();return e4.teslim_iz(kisi,zorla);end $$;
revoke all on function e4.bulusma_aktar(),e4.teslim(uuid,boolean),e4.teslim_iz(uuid,boolean) from public,anon,authenticated;
revoke all on function public.e4_ruh_dogrula(uuid,uuid,text,boolean) from public,anon;
grant execute on function public.e4_ruh_dogrula(uuid,uuid,text,boolean) to authenticated;
revoke all on function public.e4_bulusma_aktar() from public,anon;
grant execute on function public.e4_bulusma_aktar() to authenticated;
revoke all on all tables in schema e4 from public,anon,authenticated;
commit;
