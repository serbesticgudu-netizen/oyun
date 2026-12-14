-- Extend security-fixture.sql before applying the persona and relationship migrations.
create policy "Kullanici kendi karakterini gorur" on public.karakterler for select using (auth.uid() = kullanici_id);
alter table public.karakterler add constraint karakterler_durum_check
  check (durum in ('beklemede', 'hazirlaniyor', 'tamamlandi'));
insert into public.profiles (id, rol, is_admin) values
  ('00000000-0000-0000-0000-000000000004', 'oyun_arkadasi', false);
update public.karakterler set karakter_adi = 'Ortak ad', durum = 'tamamlandi'
  where kullanici_id = '00000000-0000-0000-0000-000000000003';
insert into public.karakterler (id, kullanici_id, karakter_adi, durum) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Gönderen', 'tamamlandi'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004', 'Ortak ad', 'tamamlandi');

create table public.karakter_baglari (
  id uuid primary key default gen_random_uuid(),
  gonderen_id uuid,
  alici_id uuid,
  bag_tipi text not null,
  durum text default 'beklemede' check (durum in ('beklemede', 'onaylandi', 'reddedildi')),
  gonderen_karakter text,
  created_at timestamptz default now()
);
grant all on public.karakter_baglari to anon, authenticated;
alter table public.karakter_baglari enable row level security;
create policy "Bağlar herkes tarafından okunabilir" on public.karakter_baglari for select using (true);
create policy "Herkes sadece kendi adına bağ talebi gönderebilir" on public.karakter_baglari for insert with check (auth.uid() = gonderen_id);
create policy "Sadece alıcı bağı güncelleyebilir" on public.karakter_baglari for update using (auth.uid() = alici_id);
insert into public.karakter_baglari (id, gonderen_id, alici_id, bag_tipi, durum) values
  ('20000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'es', 'onaylandi');
