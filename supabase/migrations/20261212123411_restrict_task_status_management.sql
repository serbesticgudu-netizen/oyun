begin;

-- Players can accept their own tasks at the initial state.
alter policy "Kullanici gorev kabul eder" on public.gorev_kabulleri
  to authenticated
  with check ((select auth.uid()) = kullanici_id and durum = 'aktif');

drop policy "Kullanici gorev gunceller" on public.gorev_kabulleri;
revoke update on public.gorev_kabulleri from public, anon, authenticated;
revoke update (id, kullanici_id, gorev_id, kabul_tarihi, durum) on public.gorev_kabulleri from public, anon, authenticated;
grant update (durum) on public.gorev_kabulleri to authenticated;

-- PostgREST needs SELECT permission on the updated row to return it.
create policy "Adminler gorev kabullerini gorur" on public.gorev_kabulleri
  for select to authenticated using ((select public.is_admin()));

create policy "Adminler gorev durumunu gunceller" on public.gorev_kabulleri
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

notify pgrst, 'reload schema';
commit;
