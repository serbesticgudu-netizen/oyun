begin;
-- Sandık: teslim yalnız güvenilir mevcut sunucu yazıcılarına ait.
drop policy "Herkes envanterleri görebilir" on public.karakter_envanteri;
drop policy "Sistem envantere eşya ekleyebilir" on public.karakter_envanteri;
drop policy "Kullanıcı kendi eşyasını kuşanabilir/çıkarabilir" on public.karakter_envanteri;
revoke all on public.karakter_envanteri, public.gorev_kabulleri from public,anon,authenticated;
revoke all(id,kullanici_id,urun_id,takili_mi,created_at) on public.karakter_envanteri from public,anon,authenticated;
revoke all(id,kullanici_id,gorev_id,durum,kabul_tarihi) on public.gorev_kabulleri from public,anon,authenticated;
grant select on public.karakter_envanteri, public.gorev_kabulleri to authenticated;
grant update(durum) on public.gorev_kabulleri to authenticated;
create policy sandik_sahibi on public.karakter_envanteri for select to authenticated using (kullanici_id=(select auth.uid()));

create function public.esya_kusan(esya uuid, tak boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if tak is null then raise exception 'gecersiz_islem'; end if;
 update public.karakter_envanteri e set takili_mi=tak where e.id=esya and e.kullanici_id=auth.uid()
 and (not tak or exists (select from public.magaza_urunleri u where u.id=e.urun_id and u.esya_tipi is not null));
 if not found then raise exception 'esya_kullanilamiyor'; end if;
end $$;

-- Portal'ın mevcut persona SELECT koşulunu uygula. Satır kimliği yerine katalog kimliği.
create function public.portal_kusanim(hedef uuid) returns table(id uuid,magaza_urunleri jsonb)
language sql stable security definer set search_path='' as $$
 select u.id,jsonb_build_object('isim',u.isim,'esya_tipi',u.esya_tipi,'aciklama',u.aciklama,'gorsel_url',u.gorsel_url,'model_url',u.model_url)
 from public.karakter_envanteri e join public.magaza_urunleri u on u.id=e.urun_id
 where e.kullanici_id=hedef and e.takili_mi and auth.uid() is not null and
 (hedef=auth.uid() or public.is_admin() or (exists(select from public.karakterler k where k.kullanici_id=hedef and k.durum='tamamlandi')
 and exists(select from public.profiles p where p.id=auth.uid() and p.rol in ('oyun_arkadasi','kabileli'))))
$$;

drop policy "Kullanici gorev kabul eder" on public.gorev_kabulleri;
-- B0 nokta SELECT yalnız herkese_acik. kapali mevcut ekranda teyitle kabul ediliyor.
create function public.gorev_kabul_et(hedef uuid) returns public.gorev_kabulleri
language plpgsql security definer set search_path='' as $$
declare k public.gorev_kabulleri; kisi uuid:=auth.uid();
begin
 if kisi is null then raise exception 'oturum_gerekli'; end if;
 perform 1 from public.gecit_noktalari where id=hedef and tip='gorev' and gizlilik_seviyesi='herkese_acik' for share;
 if not found then raise exception 'gorev_kullanilamiyor'; end if;
 insert into public.gorev_kabulleri(kullanici_id,gorev_id,durum,kabul_tarihi)
 values(kisi,hedef,'aktif',now()) on conflict (kullanici_id,gorev_id) do nothing;
 select * into strict k from public.gorev_kabulleri where kullanici_id=kisi and gorev_id=hedef;
 return k;
end $$;

create schema e4;
revoke all on schema e4 from public,anon,authenticated;
alter default privileges in schema e4 revoke execute on functions from public;
create function e4.ad_gecerli(ad text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(btrim(ad,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'),'')<>''
$$;
-- Eski istisna, statü değiştirilse bile yetkili teyidine kadar karantinada kalır.
create table e4.teyit(persona uuid primary key references public.karakterler(id), yetkili uuid, tarih timestamptz);
insert into e4.teyit(persona) select id from public.karakterler where durum='tamamlandi' and not e4.ad_gecerli(karakter_adi);
create function e4.teyit_koru() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.durum='tamamlandi' and exists(select from e4.teyit where persona=new.id and tarih is null)
    and (new.karakter_adi is distinct from old.karakter_adi or old.durum is distinct from new.durum) then
   if not coalesce(public.is_admin(),false) or not e4.ad_gecerli(new.karakter_adi) then raise exception 'yetkili_teyidi_gerekli'; end if;
   update e4.teyit set yetkili=auth.uid(),tarih=now() where persona=new.id;
 end if;
 return new;
end $$;
create trigger e4_teyit before update of karakter_adi,durum on public.karakterler for each row execute function e4.teyit_koru();
revoke truncate,trigger on public.karakterler,public.profiles from public,anon,authenticated;
revoke all on function public.esya_kusan(uuid,boolean),public.portal_kusanim(uuid),public.gorev_kabul_et(uuid) from public,anon;
grant execute on function public.esya_kusan(uuid,boolean),public.portal_kusanim(uuid),public.gorev_kabul_et(uuid) to authenticated;
commit;
