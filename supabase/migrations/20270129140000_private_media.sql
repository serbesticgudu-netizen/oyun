begin;
-- Ayrı, değişmez yol. Başka bucket veya portre kurallarını değiştirme.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('e4-private','e4-private',false,10485760,array['image/png','image/jpeg','image/webp']);
create table e4.medya(
 id uuid primary key default gen_random_uuid(),
 sahip uuid not null references public.karakterler, yol text not null unique,
 mime text not null, olusturma timestamptz not null default now()
);
create table e4.medya_iz(
 medya uuid references e4.medya, iz uuid references e4.iz, primary key(medya,iz)
);
create index medya_iz_hedef on e4.medya_iz(iz);
create function public.e4_medya_ayir(hedef uuid,tip text) returns text
language plpgsql security definer set search_path='' as $$
declare kisi uuid; dosya uuid:=gen_random_uuid(); uzanti text; ad text;
begin
 uzanti:=case tip when 'image/png' then 'png' when 'image/jpeg' then 'jpg' when 'image/webp' then 'webp' end;
 select i.persona into strict kisi from e4.iz i join public.karakterler k on k.id=i.persona
 where i.id=hedef and k.kullanici_id=auth.uid() and e4.iz_okur(hedef);
 if uzanti is null then raise exception 'desteklenmeyen_medya'; end if;
 ad:=kisi::text||'/'||dosya::text||'.'||uzanti;
 insert into e4.medya(id,sahip,yol,mime) values(dosya,kisi,ad,tip);
 insert into e4.medya_iz values(dosya,hedef);
 return ad;
end $$;
-- Aynı dosya farklı arşivlerde kullanılabilir. Yalnız aynı ortak olaya, yönetim doğrulamasıyla.
create function public.e4_medya_bagla(dosya uuid,hedef uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform e4.yonetici();
 if not exists(select from e4.medya_iz b join e4.iz a on a.id=b.iz join e4.iz h on h.olay=a.olay
   join e4.medya m on m.id=b.medya join storage.objects o on o.bucket_id='e4-private' and o.name=m.yol
   where m.id=dosya and h.id=hedef and a.persona=m.sahip) then raise exception 'ortak_olay_gerekli'; end if;
 insert into e4.medya_iz values(dosya,hedef) on conflict do nothing;
end $$;
create function public.e4_medya_izin(ad text,yaz boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from e4.medya m join e4.medya_iz b on b.medya=m.id
 join public.karakterler k on k.id=m.sahip
 where m.yol=ad and e4.iz_okur(b.iz) and (not yaz or
  (k.kullanici_id=auth.uid() and m.olusturma>now()-interval '15 minutes')))
$$;
create function public.e4_medya_liste(hedef uuid) returns table(id uuid,yol text)
language sql stable security definer set search_path='' as $$
 select m.id,m.yol from e4.medya m join e4.medya_iz b on b.medya=m.id
 join storage.objects o on o.bucket_id='e4-private' and o.name=m.yol
 where b.iz=hedef and e4.iz_okur(hedef)
$$;
revoke all on e4.medya,e4.medya_iz from public,anon,authenticated;
revoke all on function public.e4_medya_ayir(uuid,text), public.e4_medya_bagla(uuid,uuid),
 public.e4_medya_izin(text,boolean),public.e4_medya_liste(uuid) from public,anon;
grant execute on function public.e4_medya_ayir(uuid,text), public.e4_medya_bagla(uuid,uuid),
 public.e4_medya_izin(text,boolean),public.e4_medya_liste(uuid) to authenticated;
create policy e4_ekle on storage.objects for insert to authenticated
 with check(bucket_id='e4-private' and public.e4_medya_izin(name,true));
create policy e4_oku on storage.objects for select to authenticated
 using(bucket_id='e4-private' and public.e4_medya_izin(name,false));
create policy e4_sinir_oku on storage.objects as restrictive for select to authenticated
 using(case when bucket_id='e4-private' then public.e4_medya_izin(name,false) else true end);
create policy e4_sinir_ekle on storage.objects as restrictive for insert to authenticated
 with check(case when bucket_id='e4-private' then public.e4_medya_izin(name,true) else true end);
create policy e4_anon on storage.objects as restrictive for all to anon
 using(bucket_id<>'e4-private') with check(bucket_id<>'e4-private');
create policy e4_degisiklik_yok on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'e4-private') with check(bucket_id<>'e4-private');
create policy e4_silme_yok on storage.objects as restrictive for delete to authenticated
 using(bucket_id<>'e4-private');
notify pgrst,'reload schema';
commit;
