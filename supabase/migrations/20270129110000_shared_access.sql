begin;
create function e4.onayli(k public.karakterler) returns boolean language sql stable set search_path='' as $$
 select coalesce(k.durum='tamamlandi' and e4.ad_gecerli(k.karakter_adi)
   and not exists(select from e4.teyit t where t.persona=k.id and tarih is null),false)
$$;
create function public.e4_kimlik() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('hesap',p.id,'persona',k.id,'onayli',e4.onayli(k),
 'kabileli',p.rol='kabileli','yonetici',coalesce(p.is_admin,false))
 from public.profiles p left join public.karakterler k on k.kullanici_id=p.id where p.id=auth.uid()
$$;
revoke all on function public.e4_kimlik() from public,anon;
grant execute on function public.e4_kimlik() to authenticated;

create table e4.kapsam(
 id uuid primary key default gen_random_uuid(),
 sahip uuid references public.karakterler(id),
 tur text not null default 'kisisel' check(tur in ('kisisel','secili','kabile','genel','acik_tablet')),
 filtre_rol text check(filtre_rol in ('oyun_arkadasi','kabileli')),
 secilen uuid[] not null default '{}',
 surum integer not null default 1,
 check(tur='secili' or (filtre_rol is null and cardinality(secilen)=0))
);
create table e4.kazanim(
 kapsam uuid references e4.kapsam, surum integer, persona uuid references public.karakterler,
 tarih timestamptz not null default now(), primary key(kapsam,surum,persona)
);
-- Filtre kurulumu ve kimlik geçişlerini aynı sırada işle. Okuma hak yaratmaz.
create function e4.eslestir() returns trigger language plpgsql security definer set search_path='' as $$
declare hedef uuid; kisi uuid;
begin
 if tg_table_name='kapsam' then hedef:=new.id;
 elsif tg_table_name='profiles' then kisi:=new.id;
 else kisi:=new.kullanici_id; end if;
 perform pg_advisory_xact_lock(42803,2);
 insert into e4.kazanim(kapsam,surum,persona)
 select s.id,s.surum,k.id from e4.kapsam s join public.profiles p on s.filtre_rol=p.rol
 join public.karakterler k on k.kullanici_id=p.id
 where s.tur='secili' and (hedef is null or s.id=hedef) and (kisi is null or p.id=kisi) and e4.onayli(k)
 on conflict do nothing;
 return new;
end $$;
create trigger kapsam_esles after insert or update on e4.kapsam for each row execute function e4.eslestir();
create trigger persona_esles after insert or update of karakter_adi,durum on public.karakterler for each row execute function e4.eslestir();
create trigger rol_esles after update of rol on public.profiles for each row execute function e4.eslestir();

create function e4.okur(hedef uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from e4.kapsam s join public.profiles p on p.id=auth.uid()
 left join public.karakterler k on k.kullanici_id=p.id where s.id=hedef and (
 p.is_admin or k.id=s.sahip or s.tur='acik_tablet' or
 (e4.onayli(k) and (s.tur='genel' or (s.tur='kabile' and p.rol='kabileli') or
 (s.tur='secili' and (k.id=any(s.secilen) or exists(
 select from e4.kazanim g where g.kapsam=s.id and g.surum=s.surum and g.persona=k.id)))))))
$$;
-- Sadece güvenilir alan işlevleri çağırır. Tablet istisnası Hafıza için seçilemez.
create function e4.paylas(hedef uuid, yeni text, kisiler uuid[], filtre text) returns void
language plpgsql set search_path='' as $$
begin
 if yeni not in ('kisisel','secili','kabile','genel') or kisiler is null or exists(
   select from unnest(kisiler) x where not exists(select from public.karakterler k where k.id=x and e4.onayli(k)))
 then raise exception 'gecersiz_kapsam'; end if;
 update e4.kapsam set tur=yeni,secilen=kisiler,filtre_rol=filtre,
 surum=case when filtre is distinct from filtre_rol or tur<>yeni then surum+1 else surum end
 where id=hedef and tur<>'acik_tablet';
 if not found then raise exception 'kapsam_yok'; end if;
end $$;
revoke all on all tables in schema e4 from public,anon,authenticated;
revoke all on all functions in schema e4 from public,anon,authenticated;
commit;
