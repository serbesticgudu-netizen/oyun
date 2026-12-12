-- Apply after security-fixture.sql in a disposable database.
create table public.gorev_kabulleri (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid references public.profiles(id),
  gorev_id uuid,
  kabul_tarihi timestamptz default now(),
  durum text check (durum in ('aktif', 'tamamlandi', 'iptal')),
  unique (kullanici_id, gorev_id)
);
grant all on public.gorev_kabulleri to anon, authenticated;
alter table public.gorev_kabulleri enable row level security;
create policy "Kullanici gorev kabul eder" on public.gorev_kabulleri
  for insert with check (auth.uid() = kullanici_id);
create policy "Kullanici kendi gorevlerini gorur" on public.gorev_kabulleri
  for select using (auth.uid() = kullanici_id);
create policy "Kullanici gorev gunceller" on public.gorev_kabulleri
  for update using (auth.uid() = kullanici_id);
