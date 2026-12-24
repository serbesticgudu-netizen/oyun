begin;
alter table e4.ozne add column teslim_at timestamptz, add column deneme integer not null default 0,
 add column tekrar_at timestamptz not null default now(), add column hata text;
create index teslim_sirasi on e4.ozne(tekrar_at) where teslim_at is null;
create table e4.bildirim(iz uuid primary key references e4.iz, tarih timestamptz not null default now(), okundu_at timestamptz);

-- Eski görev arşivinin başarısız yazımlarını kabul satırından yeniden kur.
-- Eski kabuller geriye dönük deneyim sayılmaz.
alter table public.gorev_kabulleri add column arsiv_bekliyor boolean not null default false;
alter table public.gorev_kabulleri alter column arsiv_bekliyor set default true;
create or replace function public.gorev_kabulunu_arsive_yaz() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.durum='aktif' and exists(select from public.gecit_noktalari where id=new.gorev_id and tip='gorev' and gizlilik_seviyesi='herkese_acik') then
   insert into public.kisisel_arsiv(kullanici_id,tip,referans_id) values(new.kullanici_id,'gorev',new.gorev_id::text) on conflict do nothing;
 end if;
 update public.gorev_kabulleri set arsiv_bekliyor=false where id=new.id;
 return new;
exception when others then return new;
end $$;

create function e4.teslim(kisi uuid default null,zorla boolean default false) returns integer
language plpgsql security definer set search_path='' as $$
declare j record; kayit uuid; sinir uuid; adet integer:=0;
begin
 for j in select x.olay,x.persona,o.aile from e4.ozne x join e4.olay o on o.id=x.olay
 join public.karakterler k on k.id=x.persona
 where x.teslim_at is null and (kisi is null or k.kullanici_id=kisi)
 and (zorla or x.tekrar_at<=clock_timestamp())
 and (select durum from e4.surum where olay=x.olay order by no desc limit 1)<>'iptal'
 order by x.tekrar_at,x.olay,x.persona limit 50 for update of x skip locked
 loop
  begin
   select id into kayit from e4.iz where olay=j.olay and persona=j.persona;
   if not found then
    sinir:=null;
    if j.aile in ('theia_izi','donusum') then
     insert into e4.kapsam(sahip,tur) values(j.persona,'genel') returning id into sinir;
    end if;
    insert into e4.iz(olay,persona,daraltma) values(j.olay,j.persona,sinir) returning id into kayit;
   end if;
   insert into e4.bildirim(iz) values(kayit) on conflict do nothing;
   update e4.ozne set teslim_at=clock_timestamp(),deneme=deneme+1,hata=null where olay=j.olay and persona=j.persona;
   adet:=adet+1;
  exception when others then
   update e4.ozne set deneme=deneme+1,hata=sqlstate,tekrar_at=clock_timestamp()+least(deneme+1,30)*interval '1 minute'
   where olay=j.olay and persona=j.persona;
  end;
 end loop;
 for j in select * from public.gorev_kabulleri where arsiv_bekliyor and (kisi is null or kullanici_id=kisi)
  limit 50 for update skip locked loop
  begin
   if j.durum='aktif' and exists(
  select from public.gecit_noktalari
  where id=j.gorev_id
    and tip='gorev'
    and gizlilik_seviyesi='herkese_acik'
) then
  insert into public.kisisel_arsiv(kullanici_id,tip,referans_id)
  values(j.kullanici_id,'gorev',j.gorev_id::text)
  on conflict do nothing;
end if;
   update public.gorev_kabulleri set arsiv_bekliyor=false where id=j.id;
  exception when others then continue;
  end;
 end loop;
 return adet;
end $$;
create function public.e4_teslimat_yonet(yeniden boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform e4.yonetici();
 if yeniden then perform e4.teslim(null,true); end if;
 return jsonb_build_object('bekleyen',(select count(*) from e4.ozne where teslim_at is null),
 'gorev',(select count(*) from public.gorev_kabulleri where arsiv_bekliyor),
 'hatalar',coalesce((select jsonb_agg(x) from (select olay,persona,deneme,hata,tekrar_at from e4.ozne
 where hata is not null order by tekrar_at limit 50) x),'[]'::jsonb));
end $$;
-- Portal çağrısı sadece kendi teslimlerini ilerletir. Bildirim metni izin kaybında bilgi sızdırmaz.
create function public.e4_bildirimler(okunan uuid[] default '{}') returns table(iz_id uuid,tarih timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'oturum_gerekli'; end if;
 perform e4.teslim(auth.uid());
 update e4.bildirim b set okundu_at=now() from e4.iz i join public.karakterler k on k.id=i.persona
 where b.iz=i.id and k.kullanici_id=auth.uid() and b.iz=any(okunan) and b.okundu_at is null;
 return query select b.iz,b.tarih from e4.bildirim b join e4.iz i on i.id=b.iz join public.karakterler k on k.id=i.persona
 where k.kullanici_id=auth.uid() and b.okundu_at is null and e4.iz_okur(i.id) order by b.tarih desc limit 50;
end $$;
revoke all on e4.bildirim from public,anon,authenticated;
revoke all on function e4.teslim(uuid,boolean) from public,anon,authenticated;
revoke all on function public.e4_teslimat_yonet(boolean),public.e4_bildirimler(uuid[]) from public,anon;
grant execute on function public.e4_teslimat_yonet(boolean),public.e4_bildirimler(uuid[]) to authenticated;
-- Mevcutsa yerleşik zamanlayıcı, aksi halde Portal ve yönetim tüketicileri.
do $$ begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('theia-e4-teslim','* * * * *','select e4.teslim()');
 end if;
end $$;
commit;
