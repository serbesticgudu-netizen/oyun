begin;
alter table e4.esya_hareket add column miktar integer,add column gerekce text;
alter table public.karakter_envanteri add column kisisel_ad text, add column kisisel_anlati text;
alter table e4.devir add column anlati_aktar boolean not null default false;
create table e4.esya_gecmis_kapsam(esya uuid primary key references public.karakter_envanteri,kapsam uuid unique not null references e4.kapsam);
create function e4.benzersiz_sinif_koru() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.esya_sinifi is distinct from old.esya_sinifi and exists(select from public.karakter_envanteri where urun_id=new.id) then
  -- Existing item class is part of its ownership identity.
  if old.esya_sinifi is not null then raise exception 'esya_sinifi_kilitli';end if;
  if new.esya_sinifi='benzersiz' and (select count(*) from public.karakter_envanteri where urun_id=new.id)>1 then raise exception 'benzersiz_cakisma';end if;
 end if;
 return new;
end $$;
create trigger e4_esya_sinif_koru before update of esya_sinifi on public.magaza_urunleri for each row execute function e4.benzersiz_sinif_koru();
create or replace function public.e4_devir_onay(hedef uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare d e4.devir; sinif text; k uuid;
begin
 select * into strict d from e4.devir where id=hedef for update;
 if auth.uid() is null or (auth.uid()<>d.alici and not public.is_admin()) then raise exception 'yetki_yok'; end if;
 if d.iptal then raise exception 'devir_iptal';end if;
 if d.tamamlandi then return true;end if;
 select u.esya_sinifi into strict sinif from public.karakter_envanteri e join public.magaza_urunleri u on u.id=e.urun_id where e.id=d.esya and e.kullanici_id=d.gonderen and e.e4_durum='sahipli' for update of e;
 update e4.devir set alici_onay=alici_onay or auth.uid()=d.alici,muhur=muhur or public.is_admin() where id=hedef returning * into d;
 if d.alici_onay and (sinif='ozel' or (sinif='benzersiz' and d.muhur)) then
  update public.karakter_envanteri set kullanici_id=d.alici,takili_mi=false,
   kisisel_ad=case when d.anlati_aktar then kisisel_ad end,
   kisisel_anlati=case when d.anlati_aktar then kisisel_anlati end where id=d.esya;
  insert into e4.esya_hareket(id,esya,eski,yeni,tur,aktor) values(d.id,d.esya,d.gonderen,d.alici,'devir',auth.uid());
  update e4.devir set tamamlandi=true where id=d.id;
  for k in select id from public.karakterler where kullanici_id in (d.gonderen,d.alici) loop perform e4.kaynak('esya',d.id,'Eşya devri',now(),auth.uid(),k);end loop;
  return true;
 end if;return false;
end $$;
create or replace function public.e4_esya_edin(anahtar uuid,kisi uuid,urun uuid,adet integer,neden text) returns uuid language plpgsql security definer set search_path='' as $$
declare u public.magaza_urunleri; e uuid; k uuid;
begin
 perform e4.yonetici();
 if adet is null or adet<1 or coalesce(btrim(neden),'')='' then raise exception 'edinim_gecersiz';end if;
 select * into strict u from public.magaza_urunleri where id=urun for update;
 if u.esya_sinifi is null or (u.esya_sinifi<>'standart' and adet<>1) then raise exception 'sinif_gecersiz';end if;
 select esya into e from e4.esya_hareket where id=anahtar and yeni=kisi and tur='edinim' and miktar=adet and gerekce=neden;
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
 insert into e4.esya_hareket(id,esya,yeni,tur,aktor,miktar,gerekce) values(anahtar,e,kisi,'edinim',auth.uid(),adet,neden);
 select id into k from public.karakterler where kullanici_id=kisi;
 if k is not null then perform e4.kaynak('esya',anahtar,neden,now(),auth.uid(),k);end if;
 return e;
end $$;
create table e4.siparis_odeme(siparis uuid primary key references public.siparisler,aktor uuid not null references public.profiles,kanit text not null check(btrim(kanit)<>''),tarih timestamptz default now());
create table e4.siparis_teslim(siparis uuid primary key references public.siparisler,esya uuid references public.karakter_envanteri,tarih timestamptz default now());
create function public.e4_siparis_durum(hedef uuid,yeni text,kanit text default null) returns text language plpgsql security definer set search_path='' as $$
declare s public.siparisler; u public.magaza_urunleri; e uuid;
begin
 perform e4.yonetici();
 select * into strict s from public.siparisler where id=hedef for update;
 select * into strict u from public.magaza_urunleri where id=s.urun_id for update;
 if yeni not in ('beklemede','onaylandi','kargoda','teslim','iptal') then raise exception 'durum_gecersiz';end if;
 if exists(select from e4.siparis_teslim where siparis=hedef) then
  if yeni='teslim' then return yeni;end if;
  raise exception 'teslim_duzeltme_gerekli';
 end if;
 if yeni='onaylandi' and coalesce(btrim(kanit),'')<>'' then
  insert into e4.siparis_odeme(siparis,aktor,kanit) values(hedef,auth.uid(),kanit) on conflict do nothing;
 end if;
 if yeni='teslim' then
  if not exists(select from e4.siparis_odeme where siparis=hedef) then raise exception 'odeme_teyidi_gerekli';end if;
  if u.esya_sinifi is not null then
   if s.kullanici_id is null then raise exception 'hesap_gerekli';end if;
   e:=public.e4_esya_edin(hedef,s.kullanici_id,s.urun_id,s.miktar,'Mağaza siparişi');
  end if;
  if u.stok>=0 then
   update public.magaza_urunleri set stok=stok-s.miktar where id=u.id and stok>=s.miktar;
   if not found then raise exception 'stok_yetersiz';end if;
  end if;
  insert into e4.siparis_teslim(siparis,esya) values(hedef,e);
 end if;
 update public.siparisler set durum=yeni where id=hedef;
 return yeni;
end $$;
-- Keep the supported admin RPC as the sole client status writer.
revoke update(durum) on public.siparisler from authenticated;
create function public.e4_esya_kisisel(hedef uuid,ad text,anlati text) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.karakter_envanteri set kisisel_ad=ad,kisisel_anlati=anlati where id=hedef and kullanici_id=auth.uid() and e4_durum='sahipli';
 if not found then raise exception 'yetki_yok';end if;
end $$;
create function public.e4_devir_anlati(hedef uuid,aktar boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 update e4.devir set anlati_aktar=aktar where id=hedef and gonderen=auth.uid() and not tamamlandi and not iptal and not alici_onay;
 if not found then raise exception 'devir_yok';end if;
end $$;
create function public.e4_esya_gecmis_kapsam(hedef uuid,yeni text,kisiler uuid[] default '{}') returns void language plpgsql security definer set search_path='' as $$
declare s uuid;
begin perform e4.yonetici();
 if not exists(select from public.karakter_envanteri e join public.magaza_urunleri u on u.id=e.urun_id where e.id=hedef and u.esya_sinifi in ('ozel','benzersiz')) then raise exception 'esya_gecersiz';end if;
 select kapsam into s from e4.esya_gecmis_kapsam where esya=hedef;
 if s is null then insert into e4.kapsam default values returning id into s;insert into e4.esya_gecmis_kapsam values(hedef,s);end if;
 perform e4.paylas(s,yeni,kisiler,null);
end $$;
create function public.e4_esya_gecmis(hedef uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('tur',h.tur,'eski',h.eski,'yeni',h.yeni,'tarih',h.tarih) order by h.tarih),'[]')
 from e4.esya_hareket h join e4.esya_gecmis_kapsam s on s.esya=h.esya where h.esya=hedef and e4.okur(s.kapsam)
$$;
revoke all on function public.e4_esya_kisisel(uuid,text,text),public.e4_devir_anlati(uuid,boolean),public.e4_esya_gecmis_kapsam(uuid,text,uuid[]),public.e4_esya_gecmis(uuid) from public,anon;
grant execute on function public.e4_esya_kisisel(uuid,text,text),public.e4_devir_anlati(uuid,boolean),public.e4_esya_gecmis_kapsam(uuid,text,uuid[]),public.e4_esya_gecmis(uuid) to authenticated;
create function public.e4_uretim_liste() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(u)),'[]') from e4.uretim u where u.sahip=auth.uid() or public.is_admin()
$$;
create function public.e4_esya_yeniden(hedef uuid,kisi uuid,anahtar uuid,neden text) returns uuid language plpgsql security definer set search_path='' as $$
declare k uuid;
begin
 perform e4.yonetici();
 if coalesce(btrim(neden),'')='' then raise exception 'gerekce_gerekli';end if;
 if exists(select from e4.esya_hareket where id=anahtar and esya=hedef and yeni=kisi and tur='yeniden_var_etme') then return hedef;end if;
 update public.karakter_envanteri e set e4_durum='sahipli',kullanici_id=kisi,takili_mi=false from public.magaza_urunleri u where e.id=hedef and u.id=e.urun_id and u.esya_sinifi='benzersiz' and e.e4_durum='yok';
 if not found then raise exception 'yeniden_var_etme_yok';end if;
 insert into e4.esya_hareket(id,esya,yeni,tur,aktor,gerekce) values(anahtar,hedef,kisi,'yeniden_var_etme',auth.uid(),neden);
 select id into k from public.karakterler where kullanici_id=kisi;
 if k is not null then perform e4.kaynak('esya',anahtar,'Yeniden var etme',now(),auth.uid(),k);end if;
 return hedef;
end $$;
alter table e4.toz_hareket add column duzeltilen uuid unique references e4.toz_hareket;

create function public.e4_toz_duzelt(
    hedef uuid,
    anahtar uuid,
    neden text
) returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
    h e4.toz_hareket;
    a record;
    diger e4.toz_hareket;
    mevcut e4.toz_hareket;
    diger_anahtar uuid;
begin
    perform e4.yonetici();

    if hedef is null
       or anahtar is null
       or coalesce(btrim(neden),'')=''
    then
        raise exception 'duzeltme_gecersiz';
    end if;

    -- Aktarim hareketlerini birlikte kilitle.
    select *
    into a
    from e4.toz_aktarim
    where cikis=hedef or giris=hedef
    for update;

    if found then
        -- Hesap kilitleri aktarimla ayni sirada.
        perform 1
        from public.profiles
        where id in (a.gonderen,a.alici)
        order by id
        for update;

        select *
        into strict h
        from e4.toz_hareket
        where id=hedef
        for update;

        select *
        into strict diger
        from e4.toz_hareket
        where id=case
            when a.cikis=hedef then a.giris
            else a.cikis
        end
        for update;

        -- Aktarimin iki tarafi tutarli olmali.
        if h.miktar <> -diger.miktar
           or h.hesap=diger.hesap
        then
            raise exception 'aktarim_tutarsiz';
        end if;

        select *
        into mevcut
        from e4.toz_hareket
        where duzeltilen=hedef;

        if found then
            if mevcut.id=anahtar
               and mevcut.gerekce=neden
               and exists(
                   select 1
                   from e4.toz_hareket
                   where duzeltilen=diger.id
               )
            then
                return anahtar;
            end if;

            raise exception 'duzeltildi';
        end if;

        if exists(
            select 1
            from e4.toz_hareket
            where duzeltilen=diger.id
        ) then
            raise exception 'aktarim_duzeltmesi_tutarsiz';
        end if;

        if exists(
            select 1
            from e4.toz_hareket
            where id=anahtar
        ) then
            raise exception 'islem_uyusmazligi';
        end if;

        diger_anahtar:=gen_random_uuid();

        perform e4.toz_isle(
            anahtar,
            h.hesap,
            -h.miktar,
            'duzeltme',
            neden,
            auth.uid()
        );

        perform e4.toz_isle(
            diger_anahtar,
            diger.hesap,
            -diger.miktar,
            'duzeltme',
            neden,
            auth.uid()
        );

        update e4.toz_hareket
        set duzeltilen=hedef
        where id=anahtar;

        update e4.toz_hareket
        set duzeltilen=diger.id
        where id=diger_anahtar;

        return anahtar;
    end if;

    -- Bagimsiz hareketlerin mevcut duzeltme akisi.
    select *
    into strict h
    from e4.toz_hareket
    where id=hedef
    for update;

    if h.duzeltilen is not null then
        raise exception 'duzeltme_duzeltilemez';
    end if;

    select *
    into mevcut
    from e4.toz_hareket
    where duzeltilen=hedef;

    if found then
        if mevcut.id=anahtar
           and mevcut.gerekce=neden
        then
            return anahtar;
        end if;

        raise exception 'duzeltildi';
    end if;

    if exists(
        select 1
        from e4.toz_hareket
        where id=anahtar
    ) then
        raise exception 'islem_uyusmazligi';
    end if;

    perform e4.toz_isle(
        anahtar,
        h.hesap,
        -h.miktar,
        'duzeltme',
        neden,
        auth.uid()
    );

    update e4.toz_hareket
    set duzeltilen=hedef
    where id=anahtar;

    return anahtar;
end $$;

create or replace function public.e4_toz(hedef uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('rezerv',case when p.id=auth.uid() or public.is_admin() then p.yildiz_tozu end,
 'bilinen_kazanim',coalesce((select sum(h.miktar) from e4.toz_hareket h where h.hesap=p.id and h.miktar>0 and h.duzeltilen is null and not exists(select from e4.toz_hareket d where d.duzeltilen=h.id)),0),
 'acilis_belirsiz',exists(select from e4.toz_acilis a where a.hesap=p.id and a.rezerv<>0))
 from public.profiles p where p.id=hedef and auth.uid() is not null and (p.id=auth.uid() or public.is_admin() or exists(select from public.karakterler k where k.kullanici_id=p.id and e4.onayli(k)))
$$;
create function public.e4_ekonomi_gecmis(hedef uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is distinct from hedef and not public.is_admin() then raise exception 'yetki_yok';end if;
 return jsonb_build_object('toz',coalesce((select jsonb_agg(to_jsonb(h) order by h.tarih desc) from e4.toz_hareket h where hesap=hedef),'[]'),
 'esya',coalesce((select jsonb_agg(to_jsonb(h) order by h.tarih desc) from e4.esya_hareket h where hedef in (eski,yeni)),'[]'));
end $$;
create table e4.toz_aktarim(id uuid primary key,gonderen uuid references public.profiles,alici uuid references public.profiles,miktar integer not null check(miktar>0),cikis uuid unique not null,giris uuid unique not null);
create function public.e4_toz_aktar(anahtar uuid,alici uuid,miktar integer) returns void language plpgsql security definer set search_path='' as $$
declare a e4.toz_aktarim; g uuid:=auth.uid();
begin
 if g is null or alici=g or miktar is null or miktar<=0 then raise exception 'aktarim_gecersiz';end if;
 perform pg_advisory_xact_lock(hashtextextended(anahtar::text,1));
 select * into a from e4.toz_aktarim where id=anahtar;
 if found then
  if (a.gonderen,a.alici,a.miktar) is distinct from (g,alici,miktar) then raise exception 'islem_uyusmazligi';end if;
  return;
 end if;
 perform 1 from public.profiles where id in (g,alici) order by id for update;
 insert into e4.toz_aktarim values(anahtar,g,alici,miktar,gen_random_uuid(),gen_random_uuid()) returning * into a;
 perform e4.toz_isle(a.cikis,g,-miktar,'varliga_aktarim','Yıldız Tozu aktarımı',g);
 perform e4.toz_isle(a.giris,alici,miktar,'varliktan_aktarim','Yıldız Tozu aktarımı',g);
end $$;
revoke all on function public.e4_toz_aktar(uuid,uuid,integer) from public,anon;
grant execute on function public.e4_toz_aktar(uuid,uuid,integer) to authenticated;
do $$declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('e4_siparis_durum','e4_uretim_liste','e4_esya_yeniden','e4_toz_duzelt','e4_ekonomi_gecmis') loop execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;end$$;
revoke all on all tables in schema e4 from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
