begin;
alter table e4.kapsam drop constraint kapsam_tur_check;
alter table e4.kapsam add check(tur in ('kisisel','secili','kabile','genel','acik_tablet','oyun_arkadasi'));
create or replace function e4.okur(hedef uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from e4.kapsam s join public.profiles p on p.id=auth.uid()
 left join public.karakterler k on k.kullanici_id=p.id where s.id=hedef and (
 p.is_admin or k.id=s.sahip or s.tur='acik_tablet' or
 (e4.onayli(k) and (s.tur='genel' or (s.tur='oyun_arkadasi' and p.rol in ('oyun_arkadasi','kabileli')) or (s.tur='kabile' and p.rol='kabileli') or
 (s.tur='secili' and (k.id=any(s.secilen) or exists(
 select from e4.kazanim g where g.kapsam=s.id and g.surum=s.surum and g.persona=k.id)))))))
$$;
alter table e4.bulusma_bekleyen add column hata text,add column deneme integer not null default 0,add column tekrar_at timestamptz not null default now();
alter table e4.olay add column teknik_duzeltme boolean not null default false;
create or replace function public.e4_olay_duzelt(hedef uuid,yeni_baslik text,yeni_durum text,neden text)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform e4.yonetici();
 update e4.olay set teknik_duzeltme=true where id=hedef;
 if not found then raise exception 'olay_yok';end if;
 insert into e4.surum(olay,no,baslik,durum,gerekce,yetkili)
 select hedef,max(no)+1,yeni_baslik,yeni_durum,neden,auth.uid() from e4.surum where olay=hedef;
end $$;
create table e4.bulusma_dijital(katilim uuid primary key references public.bulusma_katilimlari,isteniyor boolean not null);
create function public.e4_bulusma_hafiza_tercih(hedef uuid,isteniyor boolean) returns void language plpgsql security definer set search_path='' as $$
declare k uuid;
begin
 select x.id into strict k from public.bulusma_katilimlari x join public.bulusmalar b on b.id=x.bulusma_id where b.id=hedef and b.ortam='dijital' and x.kullanici_id=auth.uid() and x.katilim_durumu='katildi';
 insert into e4.bulusma_dijital values(k,isteniyor) on conflict(katilim) do update set isteniyor=excluded.isteniyor;
 insert into e4.bulusma_bekleyen(hedef) values(hedef) on conflict on constraint bulusma_bekleyen_pkey do update set aktarildi=null,tekrar_at=now();
end $$;
create or replace function e4.bulusma_aktar() returns integer language plpgsql security definer set search_path='' as $$
declare b record; k record; d record; o uuid; adet integer:=0; gorunum text; aktor uuid;
begin
 for b in select e.* from public.bulusmalar e join e4.bulusma_bekleyen q on q.hedef=e.id where q.aktarildi is null and q.tekrar_at<=clock_timestamp() order by q.tekrar_at limit 50 for update of q skip locked loop
  begin
  aktor:=coalesce((select islem_yapan_id from public.bulusma_durum_gecmisi where bulusma_id=b.id order by islem_at desc,id desc limit 1),b.sorumlu_id);
  gorunum:=case b.gizlilik_seviyesi when 'herkese_acik' then 'genel' when 'kabileli' then 'kabile' else 'oyun_arkadasi' end;
  select id into o from e4.olay where kaynak_turu='bulusma' and kaynak_id=b.id for update;
  if o is not null then
   update e4.kapsam set tur=gorunum where id=(select kapsam from e4.olay where id=o) and tur<>gorunum;
   update e4.ozne z set gecerli=exists(select from public.bulusma_katilimlari k2 where k2.bulusma_id=b.id and k2.persona_id=z.persona and k2.katilim_durumu='katildi' and k2.basvuru_durumu='kabul_edildi' and (b.ortam in ('fiziksel','karma') or exists(select from e4.bulusma_dijital i where i.katilim=k2.id and i.isteniyor))) and b.durum='tamamlandi' where z.olay=o;
   if exists(select from e4.surum v where v.olay=o and v.no=(select max(no) from e4.surum where olay=o) and (v.baslik<>b.baslik or v.durum<>case when b.durum='iptal' then 'iptal' else 'gecerli' end))
      and (b.durum='iptal' or not (select teknik_duzeltme from e4.olay where id=o)) then
    insert into e4.surum select o,max(no)+1,b.baslik,case when b.durum='iptal' then 'iptal' else 'gecerli' end,'Kaynak değişikliği',aktor,now() from e4.surum where olay=o;
   end if;
  end if;
  if b.durum='tamamlandi' then
   for k in select * from public.bulusma_katilimlari where bulusma_id=b.id and katilim_durumu='katildi' and basvuru_durumu='kabul_edildi' and persona_id is not null and (b.ortam in ('fiziksel','karma') or exists(select from e4.bulusma_dijital i where i.katilim=bulusma_katilimlari.id and i.isteniyor)) loop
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
   update e4.bulusma_bekleyen set aktarildi=now(),hata=null where hedef=b.id;
  end if;
  adet:=adet+1;
  exception when others then
   update e4.bulusma_bekleyen set hata=sqlstate,deneme=deneme+1,tekrar_at=clock_timestamp()+interval '1 minute' where hedef=b.id;
  end;
 end loop;
 return adet;
end $$;
create function public.e4_kaynak_yonetim() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform e4.yonetici();
 return jsonb_build_object('bekleyen',coalesce((select jsonb_agg(to_jsonb(q)) from e4.bulusma_bekleyen q where aktarildi is null),'[]'),
 'olaylar',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'tur',o.kaynak_turu,'baslik',s.baslik,'durum',s.durum)) from e4.olay o cross join lateral(select * from e4.surum where olay=o.id order by no desc limit 1)s where o.kaynak_turu in ('bulusma','ruh_gecidi','ilk_gecis')),'[]'),
 'oturumlar',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'baslik',b.baslik,'kapali',r.kapanis_at is not null)) from public.ruh_gecidi_oturumlari r join public.bulusmalar b on b.id=r.bulusma_id),'[]'));
end $$;
create function public.e4_kaynak_tekrar(hedef uuid) returns integer language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();update e4.bulusma_bekleyen set tekrar_at=now(),aktarildi=null where e4.bulusma_bekleyen.hedef=e4_kaynak_tekrar.hedef;return e4.bulusma_aktar();end $$;
revoke all on function public.e4_kaynak_yonetim(),public.e4_kaynak_tekrar(uuid),public.e4_bulusma_hafiza_tercih(uuid,boolean) from public,anon;
grant execute on function public.e4_kaynak_yonetim(),public.e4_kaynak_tekrar(uuid),public.e4_bulusma_hafiza_tercih(uuid,boolean) to authenticated;
commit;
