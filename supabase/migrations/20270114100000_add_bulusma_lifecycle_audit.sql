begin;
alter table public.bulusmalar add column iptal_gerekcesi text;
alter table public.bulusmalar add constraint bulusma_iptal_gerekcesi_kontrolu check (
 (durum = 'iptal' and iptal_gerekcesi is not null and char_length(iptal_gerekcesi) <= 2000 and iptal_gerekcesi ~ '[^[:space:]]')
 or (durum <> 'iptal' and iptal_gerekcesi is null));
create table public.bulusma_durum_gecmisi (
 id uuid primary key default gen_random_uuid(),
 bulusma_id uuid not null references public.bulusmalar(id),
 onceki_durum text not null,
 yeni_durum text not null,
 islem_yapan_id uuid not null references public.profiles(id),
 islem_at timestamptz not null default clock_timestamp(),
 gerekce text,
 constraint bulusma_gecmis_gecis_kontrolu check (
 (onceki_durum = 'taslak' and yeni_durum in ('yayinlandi','iptal')) or
 (onceki_durum = 'yayinlandi' and yeni_durum in ('gerceklesiyor','iptal')) or
 (onceki_durum = 'gerceklesiyor' and yeni_durum in ('tamamlandi','iptal'))),
 constraint bulusma_gecmis_gerekce_kontrolu check (
 (yeni_durum = 'iptal' and gerekce is not null and char_length(gerekce) <= 2000 and gerekce ~ '[^[:space:]]') or
 (yeni_durum <> 'iptal' and gerekce is null))
);
create index bulusma_durum_gecmisi_idx on public.bulusma_durum_gecmisi(bulusma_id,islem_at,id);
alter table public.bulusma_durum_gecmisi enable row level security;
revoke all on public.bulusma_durum_gecmisi from public, anon, authenticated;
create function public.bulusma_durum_gecmisi_koru() returns trigger language plpgsql set search_path = '' as $$
begin
 raise exception using errcode = 'PT409', message = 'durum_gecmisi_degistirilemez';
end;
$$;
create trigger bulusma_durum_gecmisi_koru_trigger before update or delete on public.bulusma_durum_gecmisi for each row execute function public.bulusma_durum_gecmisi_koru();
create trigger bulusma_durum_gecmisi_truncate_trigger before truncate on public.bulusma_durum_gecmisi for each statement execute function public.bulusma_durum_gecmisi_koru();
create function public.bulusma_durum_gecisini_kaydet() returns trigger language plpgsql set search_path = '' as $$
declare kimlik uuid := auth.uid();
begin
 if old.durum = new.durum then
  if old.iptal_gerekcesi is distinct from new.iptal_gerekcesi then
   raise exception using errcode = 'PT409', message = 'iptal_gerekcesi_kilitli';
  end if;
  return new;
 end if;
 if not ((old.durum = 'taslak' and new.durum in ('yayinlandi','iptal')) or (old.durum = 'yayinlandi' and new.durum in ('gerceklesiyor','iptal')) or (old.durum = 'gerceklesiyor' and new.durum in ('tamamlandi','iptal'))) then
  raise exception using errcode = 'PT409', message = 'gecersiz_durum_gecisi';
 end if;
 perform 1 from public.profiles p where p.id = kimlik and (p.is_admin is true or (new.durum <> 'yayinlandi' and old.sorumlu_id = kimlik and p.rol = 'kabileli')) for share;
 if not found then raise exception using errcode = '42501', message = 'gorev_yetkisi_gerekli'; end if;
 if new.revizyon <> old.revizyon + 1 then raise exception using errcode = 'PT409', message = 'gecersiz_durum_revizyonu'; end if;
 if new.durum = 'gerceklesiyor' then
  if clock_timestamp() < old.baslangic_at then raise exception using errcode = 'PT409', message = 'bulusma_baslamadi'; end if;
  if old.ruh_gecidi_planli and not exists (select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id = old.id and s.kapanis_at is null) then raise exception using errcode = 'PT409', message = 'ruh_gecidi_gerekli'; end if;
 end if;
 if new.durum in ('tamamlandi','iptal') and exists (select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id = old.id and s.kapanis_at is null) then raise exception using errcode = 'PT409', message = 'ruh_gecidi_acik'; end if;
 if new.durum = 'tamamlandi' and exists (select 1 from public.bulusma_katilimlari k where k.bulusma_id = old.id and k.basvuru_durumu = 'kabul_edildi' and k.katilim_durumu = 'bekleniyor') then raise exception using errcode = 'PT409', message = 'katilim_sonuclari_bekleniyor'; end if;
 insert into public.bulusma_durum_gecmisi(bulusma_id,onceki_durum,yeni_durum,islem_yapan_id,gerekce) values(old.id,old.durum,new.durum,kimlik,new.iptal_gerekcesi);
 return new;
end;
$$;
create trigger bulusma_durum_gecisi_trigger after update of durum, iptal_gerekcesi on public.bulusmalar for each row execute function public.bulusma_durum_gecisini_kaydet();
revoke all on function public.bulusma_durum_gecmisi_koru() from public,anon,authenticated;
revoke all on function public.bulusma_durum_gecisini_kaydet() from public,anon,authenticated;
commit;
