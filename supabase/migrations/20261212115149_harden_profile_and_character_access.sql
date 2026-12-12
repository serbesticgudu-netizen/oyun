begin;

-- Auth creates profiles through its existing database-side signup flow.
-- The existing admin policy still permits trusted operators to change player roles.
drop policy if exists "Kullanici kendi profilini gunceller" on public.profiles;
revoke insert, update, delete on public.profiles from public, anon, authenticated;
revoke update (rol, is_admin) on public.profiles from public, anon, authenticated;
grant update (rol) on public.profiles to authenticated;

-- Character creation can still collect a WhatsApp number. Data API reads
-- exclude the phone column, including when a row is otherwise visible.
revoke select on public.karakterler from public, anon, authenticated;
revoke select (telefon) on public.karakterler from public, anon, authenticated;
grant select (
  id, kullanici_id, karakter_adi, tur, koken, koken_hikayesi, gucler,
  zayifliklar, motivasyon, olusturma_yontemi, test_cevaplari, durum,
  iletisim_tercihi, created_at, gorsel_url
) on public.karakterler to anon, authenticated;

-- Keep management actions and self-edits, removing the unrestricted update.
alter policy "Kabileli karakter gunceller" on public.karakterler
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

alter policy "Kullanici karakterini gunceller" on public.karakterler
  to authenticated
  using ((select auth.uid()) = kullanici_id)
  with check ((select auth.uid()) = kullanici_id);

notify pgrst, 'reload schema';
commit;
