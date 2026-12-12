-- Run only in a fresh, disposable PostgreSQL database.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;
grant usage on schema auth to anon, authenticated;

create table public.profiles (
  id uuid primary key, email text, rol text default 'aday',
  created_at timestamptz default now(), is_admin boolean default false,
  yildiz_tozu integer default 0
);
create table public.karakterler (
  id uuid primary key default gen_random_uuid(), kullanici_id uuid,
  karakter_adi text, tur text, koken text, koken_hikayesi text, gucler text,
  zayifliklar text, motivasyon text, olusturma_yontemi text,
  test_cevaplari jsonb, durum text default 'beklemede',
  iletisim_tercihi text, telefon text, created_at timestamptz default now(), gorsel_url text
);
create table public.magaza_urunleri (
  id uuid primary key, isim text not null, fiyat numeric not null, aktif boolean default true
);
create table public.siparisler (
  id uuid primary key default gen_random_uuid(), kullanici_id uuid,
  urun_id uuid references public.magaza_urunleri(id), urun_isim text, fiyat numeric,
  miktar integer default 1, ad_soyad text, email text, telefon text,
  adres text, notlar text, durum text default 'beklemede', created_at timestamptz default now()
);

grant all on public.profiles, public.karakterler, public.magaza_urunleri, public.siparisler to anon, authenticated;
alter table public.profiles enable row level security;
alter table public.karakterler enable row level security;
alter table public.magaza_urunleri enable row level security;
alter table public.siparisler enable row level security;

create function public.is_admin() returns boolean language sql security definer set search_path = public as $$
  select is_admin from profiles where id = auth.uid()
$$;
create policy "Adminler her islemi yapabilir" on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Kullanici kendi profilini gorur" on public.profiles for select using (auth.uid() = id);
create policy "Kullanici kendi profilini gunceller" on public.profiles for update using (auth.uid() = id);
create policy "Kabileli tum karakterleri gorur" on public.karakterler for select using (true);
create policy "Kabileli karakter gunceller" on public.karakterler for update using (true);
create policy "Kullanici karakterini gunceller" on public.karakterler for update using (auth.uid() = kullanici_id);
create policy "Kullanici karakter olusturur" on public.karakterler for insert with check (auth.uid() = kullanici_id);
create policy "Herkes mağaza ürünlerini görebilir" on public.magaza_urunleri for select using (true);
create policy "Kullanici kendi siparisini olusturur" on public.siparisler for insert with check (auth.uid() = kullanici_id);
create policy "Kullanici kendi siparislerini gorur" on public.siparisler for select using (auth.uid() = kullanici_id);

insert into public.profiles (id, email, rol, is_admin) values
  ('00000000-0000-0000-0000-000000000001', 'player@example.invalid', 'aday', false),
  ('00000000-0000-0000-0000-000000000002', 'admin@example.invalid', 'kabileli', true),
  ('00000000-0000-0000-0000-000000000003', 'other@example.invalid', 'oyun_arkadasi', false);
insert into public.karakterler (id, kullanici_id, karakter_adi, telefon) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'Örnek', '5550000000');
insert into public.magaza_urunleri values
  ('20000000-0000-0000-0000-000000000001', 'Birinci ürün', 25.50, true),
  ('20000000-0000-0000-0000-000000000002', 'İkinci ürün', 10, true),
  ('20000000-0000-0000-0000-000000000003', 'Kapalı ürün', 5, false);
