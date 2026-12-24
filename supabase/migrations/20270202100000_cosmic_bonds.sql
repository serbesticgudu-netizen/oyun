begin;
-- New bond processes are independent of the historical relationship rows.
revoke insert,update,delete on public.karakter_baglari from public,anon,authenticated;
revoke insert(gonderen_persona_id,alici_persona_id,bag_tipi),update(durum) on public.karakter_baglari from public,anon,authenticated;
create table e4.bag_tur(
 id uuid primary key default gen_random_uuid(),ad text unique not null, kategori text not null check(kategori in ('dayanisma','ruhsal_yakinlik','koruma','bilgi_aktarimi','karsitlik','kolektif')),
 yapi text not null check(yapi in ('ikili','kolektif','beyan')),simetrik boolean not null,roller text[] not null,
 rituel text check(rituel in ('fiziksel','dijital','karma')), kurulus text not null check(kurulus in ('tum_kurucular','kurucu_sonra')),
 kimlik text not null check(kimlik in ('standart','ozgun')), coklu boolean not null, kosullar text not null default '', aktif boolean not null default true
);
create table e4.bag_uyumsuz(tur1 uuid references e4.bag_tur,tur2 uuid references e4.bag_tur,primary key(tur1,tur2),check(tur1<tur2));
create table e4.kozmik_bag(
 id uuid primary key default gen_random_uuid(),tur uuid not null references e4.bag_tur,kurucu uuid not null references public.karakterler,
 kapsam uuid unique not null references e4.kapsam, ad text, sembol text, hikaye text, ant text not null, kosullar text not null,
 durum text not null check(durum in ('bekliyor','iade','muhurlu','sona_erdi','beyan_kapaniyor','iptal')),
 rituel_at timestamptz, rituel_kanit text, rituel_bulusma uuid references public.bulusmalar, ruh_oturum uuid references public.ruh_gecidi_oturumlari,
 muhur_at timestamptz, muhurleyen uuid references public.profiles, bitis_at timestamptz, gerekce text,
 onceki uuid references e4.kozmik_bag, eski_bag uuid unique references public.karakter_baglari, hedef_beyan uuid references public.karakterler
);
create table e4.bag_uye(
 id uuid primary key default gen_random_uuid(),bag uuid not null references e4.kozmik_bag,persona uuid not null references public.karakterler,rol text,
 onay_at timestamptz,baslangic_at timestamptz,bitis_at timestamptz,ayrilma_gerekce text
);
create unique index e4_bag_tek_uye on e4.bag_uye(bag,persona) where bitis_at is null;
create table e4.bag_gecmis(id uuid primary key default gen_random_uuid(),bag uuid not null references e4.kozmik_bag,tur text not null,aktor uuid not null references public.profiles,onceki jsonb,yeni jsonb,gerekce text,tarih timestamptz not null default now());
create table e4.bag_gorev(tur uuid references e4.bag_tur,gorev uuid references e4.gorev,primary key(tur,gorev));
create table e4.bag_ant_degisimi(id uuid primary key default gen_random_uuid(),bag uuid not null references e4.kozmik_bag,ant text not null,kosullar text not null,durum text not null default 'bekliyor' check(durum in ('bekliyor','muhurlu','iade')),gerekce text);
create table e4.bag_ant_onay(degisiklik uuid references e4.bag_ant_degisimi,persona uuid references public.karakterler,tarih timestamptz not null default now(),primary key(degisiklik,persona));
create function e4.bag_uygun(kisi uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.karakterler k where k.id=kisi and e4.onayli(k) and exists(
 select from public.bulusma_katilimlari p join public.ilk_gecis_denetim_kayitlari d on d.katilim_id=p.id
 where p.persona_id=k.id and p.ilk_gecis_tamamlandi and d.islem='dogrulandi' and not exists(select from public.ilk_gecis_denetim_kayitlari i where i.onceki_dogrulama_id=d.id)))
$$;

create function e4.bag_uyumluluk(
 hedef uuid,
 kisi uuid,
 diger uuid,
 haric_bag uuid default null
) returns boolean
language sql stable set search_path='' as $$
 select not exists(
  select
  from e4.kozmik_bag b
  join e4.bag_tur t on t.id=hedef
  where b.durum in ('bekliyor','muhurlu')
    and b.id is distinct from haric_bag
    and (
      (
        exists(
          select from e4.bag_uye u
          where u.bag=b.id
            and u.persona=kisi
            and u.bitis_at is null
        )
        and (
          b.hedef_beyan=diger
          or exists(
            select from e4.bag_uye v
            where v.bag=b.id
              and v.persona=diger
              and v.bitis_at is null
          )
        )
      )
      or (
        b.hedef_beyan=kisi
        and exists(
          select from e4.bag_uye u
          where u.bag=b.id
            and u.persona=diger
            and u.bitis_at is null
        )
      )
    )
    and (
      (b.tur=hedef and not t.coklu)
      or exists(
        select from e4.bag_uyumsuz z
        where z.tur1=least(b.tur,hedef)
          and z.tur2=greatest(b.tur,hedef)
      )
    )
 );
$$;

create function public.e4_bag_tur_ekle(ad text,kategori text,yapi text,simetrik boolean,roller text[],rituel text,kurulus text,kimlik text,coklu boolean,kosullar text) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;
begin perform e4.yonetici();
 if coalesce(btrim(ad),'')='' or (not simetrik and cardinality(roller)<2) or (yapi<>'kolektif' and kurulus<>'tum_kurucular') then raise exception 'tur_gecersiz';end if;
 insert into e4.bag_tur(ad,kategori,yapi,simetrik,roller,rituel,kurulus,kimlik,coklu,kosullar) values(ad,kategori,yapi,simetrik,roller,rituel,kurulus,kimlik,coklu,kosullar) returning id into i;return i;
end $$;
create function public.e4_bag_uyumsuzluk(a uuid,b uuid,engelle boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 perform e4.yonetici();
 perform pg_advisory_xact_lock(42803,9);
 if engelle then insert into e4.bag_uyumsuz values(least(a,b),greatest(a,b)) on conflict do nothing;
 else delete from e4.bag_uyumsuz where tur1=least(a,b) and tur2=greatest(a,b);
 end if;end $$;
create function public.e4_bag_teklif(tur uuid,kisiler uuid[],ant text,ad text default null,hikaye text default null,onceki uuid default null,sembol text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare t e4.bag_tur;k uuid;s uuid;i uuid;p uuid;r integer:=1;
begin
 select id into strict k from public.karakterler where kullanici_id=auth.uid();
 select * into strict t from e4.bag_tur where id=tur and aktif;
 if not e4.bag_uygun(k) or kisiler is null or k=any(kisiler) or cardinality(kisiler)<>(select count(distinct x) from unnest(kisiler)x) or (t.yapi in ('ikili','beyan') and cardinality(kisiler)<>1) or (t.yapi='kolektif' and t.kurulus='tum_kurucular' and cardinality(kisiler)=0) then raise exception 'bag_uygun_degil';end if;
 perform pg_advisory_xact_lock(42803,9);
 foreach p in array kisiler loop
  if not e4.bag_uygun(p) or not e4.bag_uyumluluk(t.id,k,p) then raise exception 'bag_uygun_degil';end if;
 end loop;
 if onceki is not null and not exists(select from e4.kozmik_bag b join e4.bag_uye u on u.bag=b.id where b.id=e4_bag_teklif.onceki and b.durum='sona_erdi' and u.persona=k) then raise exception 'onceki_bag_gecersiz';end if;
 insert into e4.kapsam(sahip,tur,secilen) values(k,'secili',case when t.yapi='beyan' then '{}'::uuid[] else kisiler end) returning id into s;
 insert into e4.kozmik_bag(tur,kurucu,kapsam,ad,sembol,hikaye,ant,kosullar,durum,onceki,hedef_beyan) values(t.id,k,s,case when t.kimlik='standart' then t.ad else ad end,sembol,hikaye,ant,t.kosullar,'bekliyor',onceki,case when t.yapi='beyan' then kisiler[1] end) returning id into i;
 insert into e4.bag_uye(bag,persona,rol,onay_at) values(i,k,t.roller[1],now());
 if t.yapi<>'beyan' then foreach p in array kisiler loop
   insert into e4.bag_uye(bag,persona,rol) values(i,p,case when t.simetrik then t.roller[1] else t.roller[least(r+1,cardinality(t.roller))] end);r:=r+1;
 end loop;end if;
 return i;
end $$;
create function public.e4_bag_onay(hedef uuid,onay boolean) returns void language plpgsql security definer set search_path='' as $$
declare b e4.kozmik_bag;k uuid;
begin
 select id into strict k from public.karakterler where kullanici_id=auth.uid();
 select * into strict b from e4.kozmik_bag where id=hedef for update;
 if b.durum not in ('bekliyor','muhurlu') or not e4.bag_uygun(k) then raise exception 'bag_uygun_degil';end if;
 update e4.bag_uye set onay_at=case when onay then now() end,bitis_at=case when not onay then now() end where bag=hedef and persona=k and baslangic_at is null and bitis_at is null;
 if not found then raise exception 'onay_yok';end if;
 if not onay and b.durum='bekliyor' then update e4.kozmik_bag set durum='iade',gerekce='Taraf onayı tamamlanmadı' where id=hedef;end if;
end $$;
create function public.e4_bag_rituel(hedef uuid,tarih timestamptz,kanit text,bulusma uuid default null,oturum uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare b e4.kozmik_bag;t e4.bag_tur;
begin perform e4.yonetici();select * into strict b from e4.kozmik_bag where id=hedef and durum='bekliyor' for update;select * into strict t from e4.bag_tur where id=b.tur;
 if tarih is null or tarih>now() or coalesce(btrim(kanit),'')='' then raise exception 'rituel_gecersiz';end if;
 if t.rituel in ('fiziksel','karma') and not exists(select from public.bulusmalar where id=bulusma and durum='tamamlandi' and ortam in ('fiziksel','karma')) then raise exception 'bulusma_kaniti_gerekli';end if;
 if oturum is not null and not exists(select from public.ruh_gecidi_oturumlari where id=oturum and bulusma_id=bulusma and kapanis_at is not null) then raise exception 'gecit_kaniti_gecersiz';end if;
 update e4.kozmik_bag set rituel_at=tarih,rituel_kanit=kanit,rituel_bulusma=bulusma,ruh_oturum=oturum where id=hedef;
end $$;
create function public.e4_bag_muhur(hedef uuid,karar text,neden text default null) returns void language plpgsql security definer set search_path='' as $$
declare b e4.kozmik_bag;t e4.bag_tur;u record;o uuid;
begin
 perform e4.yonetici();
 perform pg_advisory_xact_lock(42803,9);
 select * into strict b from e4.kozmik_bag where id=hedef for update;
 select * into strict t from e4.bag_tur where id=b.tur;
 if b.durum='muhurlu' and karar='muhurlu' then return;end if;
 if b.durum='beyan_kapaniyor' and karar='sona_erdi' then update e4.kozmik_bag set durum='sona_erdi',gerekce=neden where id=hedef;return;end if;
 if b.durum<>'bekliyor' or karar not in ('muhurlu','iade','iptal') then raise exception 'karar_gecersiz';end if;
 if karar<>'muhurlu' then
  if coalesce(btrim(neden),'')='' then raise exception 'gerekce_gerekli';end if;
  update e4.kozmik_bag set durum=karar,gerekce=neden where id=hedef;
 else
  if (t.rituel is not null and b.rituel_at is null) or exists(select from e4.bag_uye where bag=hedef and bitis_at is null and (onay_at is null or not e4.bag_uygun(persona))) or (t.yapi='ikili' and (select count(*) from e4.bag_uye where bag=hedef and bitis_at is null)<>2) then raise exception 'onay_veya_rituel_eksik';end if;

   if not t.aktif then
    raise exception 'bag_turu_pasif';
   end if;

   if exists(
    select
    from e4.bag_uye a
    join e4.bag_uye z
      on z.bag=a.bag and a.persona<z.persona
    where a.bag=hedef
      and a.bitis_at is null
      and z.bitis_at is null
      and not e4.bag_uyumluluk(
       b.tur,a.persona,z.persona,b.id
      )
   ) then
    raise exception 'bag_uyumsuz';
   end if;

   if t.yapi='beyan' and (
    not e4.bag_uygun(b.hedef_beyan)
    or not e4.bag_uyumluluk(
     b.tur,b.kurucu,b.hedef_beyan,b.id
    )
   ) then
    raise exception 'beyan_uygun_degil';
   end if;

  update e4.kozmik_bag set durum='muhurlu',muhur_at=now(),muhurleyen=auth.uid() where id=hedef;
  update e4.bag_uye set baslangic_at=coalesce(b.rituel_at,now()) where bag=hedef and bitis_at is null;
  for u in select persona from e4.bag_uye where bag=hedef and bitis_at is null loop
   o:=e4.kaynak('kozmik_bag',hedef,t.ad,coalesce(b.rituel_at,now()),auth.uid(),u.persona,'kisisel');
  end loop;
  if o is not null and t.yapi<>'beyan' then
   update e4.kapsam set (tur,secilen,filtre_rol)=(select tur,secilen,filtre_rol from e4.kapsam where id=b.kapsam) where id=(select kapsam from e4.olay where id=o);
  end if;
 end if;
 insert into e4.bag_gecmis(bag,tur,aktor,onceki,yeni,gerekce) values(hedef,karar,auth.uid(),to_jsonb(b),(select to_jsonb(x) from e4.kozmik_bag x where id=hedef),neden);
end $$;
create function public.e4_bag_kapsam(hedef uuid,yeni text,kisiler uuid[] default '{}') returns void language plpgsql security definer set search_path='' as $$
declare b e4.kozmik_bag;
begin perform e4.yonetici();select * into strict b from e4.kozmik_bag where id=hedef and durum in ('muhurlu','sona_erdi') for update;
 if b.hedef_beyan is not null and yeni<>'kisisel' then raise exception 'beyan_kisisel';end if;
 perform e4.paylas(b.kapsam,yeni,kisiler,null);
 if exists(select from e4.olay where kaynak_turu='kozmik_bag' and kaynak_id=hedef) then
  perform e4.paylas((select kapsam from e4.olay where kaynak_turu='kozmik_bag' and kaynak_id=hedef),yeni,kisiler,null);
 end if;
end $$;
create function public.e4_bag_yeniden_sun(hedef uuid,ant text,hikaye text) returns void language plpgsql security definer set search_path='' as $$
declare b e4.kozmik_bag;
begin select x.* into strict b from e4.kozmik_bag x join public.karakterler k on k.id=x.kurucu where x.id=hedef and x.durum='iade' and k.kullanici_id=auth.uid() for update of x;
 if exists(select from e4.bag_uye where bag=hedef and bitis_at is not null) then raise exception 'yeni_teklif_gerekli';end if;
 update e4.kozmik_bag set ant=e4_bag_yeniden_sun.ant,hikaye=e4_bag_yeniden_sun.hikaye,durum='bekliyor',gerekce=null,rituel_at=null,rituel_kanit=null where id=hedef;
 update e4.bag_uye set onay_at=case when persona=b.kurucu then now() end where bag=hedef;
end $$;
create function public.e4_bag_ant_teklif(hedef uuid,ant text,kosullar text) returns uuid language plpgsql security definer set search_path='' as $$
declare k uuid;i uuid;
begin select id into strict k from public.karakterler where kullanici_id=auth.uid();
 perform 1 from e4.kozmik_bag b where b.id=hedef and b.durum='muhurlu' and exists(select from e4.bag_uye u where u.bag=b.id and u.persona=k and u.baslangic_at is not null and u.bitis_at is null) for update;
 if not found then raise exception 'yetki_yok';end if;
 insert into e4.bag_ant_degisimi(bag,ant,kosullar) values(hedef,ant,kosullar) returning id into i;
 insert into e4.bag_ant_onay(degisiklik,persona) values(i,k);return i;
end $$;
create function public.e4_bag_ant_onay(hedef uuid) returns void language plpgsql security definer set search_path='' as $$
declare k uuid;b uuid;
begin select id into strict k from public.karakterler where kullanici_id=auth.uid();select bag into strict b from e4.bag_ant_degisimi where id=hedef and durum='bekliyor' for update;
 if not exists(select from e4.kozmik_bag x join e4.bag_uye u on u.bag=x.id where x.id=b and x.durum='muhurlu' and u.persona=k and u.baslangic_at is not null and u.bitis_at is null) then raise exception 'yetki_yok';end if;
 insert into e4.bag_ant_onay(degisiklik,persona) values(hedef,k) on conflict do nothing;
end $$;
create function public.e4_bag_ant_muhur(hedef uuid,neden text default null) returns void language plpgsql security definer set search_path='' as $$
declare d e4.bag_ant_degisimi;b e4.kozmik_bag;
begin perform e4.yonetici();select * into strict d from e4.bag_ant_degisimi where id=hedef and durum='bekliyor' for update;
 select * into strict b from e4.kozmik_bag where id=d.bag and durum='muhurlu' for update;
 if exists(select from e4.bag_uye u where u.bag=b.id and u.baslangic_at is not null and u.bitis_at is null and not exists(select from e4.bag_ant_onay a where a.degisiklik=hedef and a.persona=u.persona)) then raise exception 'onay_eksik';end if;
 update e4.kozmik_bag set ant=d.ant,kosullar=d.kosullar where id=b.id;
 update e4.bag_ant_degisimi set durum='muhurlu',gerekce=neden where id=hedef;
 insert into e4.bag_gecmis(bag,tur,aktor,onceki,yeni,gerekce) values(b.id,'ant_degisimi',auth.uid(),jsonb_build_object('ant',b.ant,'kosullar',b.kosullar),jsonb_build_object('ant',d.ant,'kosullar',d.kosullar),neden);
end $$;
create function public.e4_bag_katilim(hedef uuid,persona uuid) returns void language plpgsql security definer set search_path='' as $$
declare b e4.kozmik_bag;t e4.bag_tur;
begin
 perform e4.yonetici();
 perform pg_advisory_xact_lock(42803,9);
 select * into strict b from e4.kozmik_bag where id=hedef and durum='muhurlu' for update;
 select * into strict t from e4.bag_tur where id=b.tur;
 if t.yapi<>'kolektif' or t.kurulus<>'kurucu_sonra' or not e4.bag_uygun(persona) then raise exception 'katilim_yok';end if;

  if not t.aktif then
   raise exception 'bag_turu_pasif';
  end if;

  if exists(
   select
   from e4.bag_uye u
   where u.bag=b.id
     and u.bitis_at is null
     and u.persona<>e4_bag_katilim.persona
     and not e4.bag_uyumluluk(
      b.tur,
      u.persona,
      e4_bag_katilim.persona,
      b.id
     )
  ) then
   raise exception 'bag_uyumsuz';
  end if;

 insert into e4.bag_uye(bag,persona,rol) values(hedef,persona,t.roller[1]);
 update e4.kapsam set secilen=array_append(secilen,persona) where id=b.kapsam and tur='secili';
end $$;
create function public.e4_bag_uye_muhur(hedef uuid,kisi uuid,kanit text) returns void language plpgsql security definer set search_path='' as $$
declare u e4.bag_uye;b e4.kozmik_bag;t e4.bag_tur;
begin
 perform e4.yonetici();
 perform pg_advisory_xact_lock(42803,9);
 select * into strict b from e4.kozmik_bag where id=hedef and durum='muhurlu' for update;
 select * into strict t from e4.bag_tur where id=b.tur;
 if t.yapi<>'kolektif' or coalesce(btrim(kanit),'')='' or not e4.bag_uygun(kisi) then raise exception 'katilim_yok';end if;

  if not t.aktif then
   raise exception 'bag_turu_pasif';
  end if;

  if exists(
   select
   from e4.bag_uye v
   where v.bag=b.id
     and v.bitis_at is null
     and v.persona<>kisi
     and not e4.bag_uyumluluk(
      b.tur,
      v.persona,
      kisi,
      b.id
     )
  ) then
   raise exception 'bag_uyumsuz';
  end if;

 update e4.bag_uye set baslangic_at=now() where bag=hedef and persona=kisi and onay_at is not null and baslangic_at is null and bitis_at is null returning * into u;
 if not found then raise exception 'onay_eksik';end if;
 perform e4.kaynak('bag_katilim',u.id,t.ad||' · Katılım',now(),auth.uid(),kisi);
end $$;
create function public.e4_bag_ayril(hedef uuid,neden text default null) returns void language plpgsql security definer set search_path='' as $$
declare b e4.kozmik_bag;t e4.bag_tur;k uuid;u record;
begin select id into strict k from public.karakterler where kullanici_id=auth.uid();
 select * into strict b from e4.kozmik_bag where id=hedef and durum='muhurlu' for update;select * into strict t from e4.bag_tur where id=b.tur;
 update e4.bag_uye set bitis_at=now(),ayrilma_gerekce=neden where bag=hedef and persona=k and baslangic_at is not null and bitis_at is null;
 if not found then raise exception 'uyelik_yok';end if;
 if t.yapi<>'kolektif' or not exists(select from e4.bag_uye where bag=hedef and baslangic_at is not null and bitis_at is null) then
  update e4.kozmik_bag set durum=case when t.yapi='beyan' then 'beyan_kapaniyor' else 'sona_erdi' end,bitis_at=now() where id=hedef;
  update e4.bag_uye set bitis_at=now() where bag=hedef and bitis_at is null;
 end if;
 insert into e4.bag_gecmis(bag,tur,aktor,gerekce) values(hedef,'ayrilma',auth.uid(),neden);
 for u in select id,persona from e4.bag_uye where bag=hedef and bitis_at=now() and baslangic_at is not null loop
  perform e4.kaynak('bag_ayrilma',u.id,t.ad||' · Ayrılma',now(),auth.uid(),u.persona);
 end loop;
end $$;
create function e4.bag_etkin(hedef uuid,kisi uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from e4.kozmik_bag b join e4.bag_uye u on u.bag=b.id where b.tur=hedef and b.durum='muhurlu' and u.persona=kisi and u.baslangic_at is not null and u.bitis_at is null)
$$;
create function public.e4_bag_gorev(tur uuid,gorev uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform e4.yonetici();insert into e4.bag_gorev values(tur,gorev) on conflict do nothing;end $$;
create or replace function e4.gorev_uygun(hedef uuid,kisi uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from e4.gorev g join public.karakterler k on k.id=kisi join public.profiles p on p.id=k.kullanici_id
 where g.id=hedef and e4.onayli(k) and (not g.kabile_gerekli or p.rol='kabileli')
 and coalesce(p.yildiz_tozu,0)>=greatest(g.gerekli_toz,g.giris_maliyeti)
 and (g.gerekli_urun is null or exists(select from public.karakter_envanteri e where e.kullanici_id=p.id and e.urun_id=g.gerekli_urun and e.e4_durum='sahipli'))
 and not exists(select from e4.bag_gorev b where b.gorev=g.id and not e4.bag_etkin(b.tur,kisi)))
$$;
create function public.e4_bag_turleri() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(t) order by ad),'[]') from e4.bag_tur t where aktif and auth.uid() is not null
$$;
create function public.e4_bag_ant_liste(hedef uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(d)),'[]') from e4.bag_ant_degisimi d where d.bag=hedef and
 (public.is_admin() or exists(select from e4.bag_uye u join public.karakterler k on k.id=u.persona where u.bag=hedef and u.bitis_at is null and k.kullanici_id=auth.uid()))
$$;
create function public.e4_bag_liste(hedef uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'tur',t.ad,'yapi',t.yapi,'durum',b.durum,'ad',b.ad,'ant',b.ant,'hikaye',b.hikaye,'gerekce',b.gerekce,'rituel_at',b.rituel_at,'muhur_at',b.muhur_at,'uyeler',(select jsonb_agg(jsonb_build_object('persona',u.persona,'ad',k.karakter_adi,'rol',u.rol,'onay_at',u.onay_at,'baslangic_at',u.baslangic_at,'bitis_at',u.bitis_at)) from e4.bag_uye u join public.karakterler k on k.id=u.persona where u.bag=b.id))),'[]')
 from e4.kozmik_bag b join e4.bag_tur t on t.id=b.tur where (public.is_admin() or exists(select from e4.bag_uye u join public.karakterler k on k.id=u.persona where u.bag=b.id and k.kullanici_id=auth.uid()) or (b.durum in ('muhurlu','sona_erdi') and t.yapi<>'beyan' and e4.okur(b.kapsam))) and (hedef is null or exists(select from e4.bag_uye where bag=b.id and persona=hedef))
$$;
create function public.e4_bag_eski_muhur(hedef uuid,tur uuid,neden text,tarih timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare b public.karakter_baglari;t e4.bag_tur;s uuid;i uuid;
begin perform e4.yonetici();
 select * into strict b from public.karakter_baglari where id=hedef and durum='onaylandi' for update;select * into strict t from e4.bag_tur where id=tur and yapi='ikili';
 if coalesce(btrim(neden),'')='' or tarih is null or tarih>now() then raise exception 'gecmis_kanit_gerekli';end if;
 select id into i from e4.kozmik_bag where eski_bag=hedef;if found then return i;end if;
 insert into e4.kapsam(sahip,tur,secilen) values(b.gonderen_persona_id,'secili',array[b.alici_persona_id]) returning id into s;
 insert into e4.kozmik_bag(tur,kurucu,kapsam,ant,kosullar,durum,muhur_at,muhurleyen,gerekce,eski_bag) values(t.id,b.gonderen_persona_id,s,'Tarihsel kayıt',t.kosullar,'muhurlu',now(),auth.uid(),neden,hedef) returning id into i;
 insert into e4.bag_uye(bag,persona,baslangic_at) values(i,b.gonderen_persona_id,tarih),(i,b.alici_persona_id,tarih);
 return i;
end $$;
do $$declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname like 'e4_bag_%' loop execute format('revoke all on function %s from public,anon',f);execute format('grant execute on function %s to authenticated',f);end loop;end$$;
commit;
