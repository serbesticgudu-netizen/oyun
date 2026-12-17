begin;

-- A derivative is readable only while its exact source is linked to a
-- persona visible to the caller under the existing karakterler RLS.
create policy "Visible persona portrait derivatives are readable"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'persona-portreleri'
    and exists (
      select 1 from public.karakterler k
      cross join lateral unnest(array[
        k.kimlik_portresi_url || '.v1-display.webp',
        k.kimlik_portresi_url || '.v1-avatar.webp',
        k.portal_portresi_url || '.v1-display.webp',
        k.tam_boy_portre_url || '.v1-display.webp'
      ]) as variants(path)
      where k.id::text = split_part(name, '/', 1)
        and variants.path = name
    )
  );

commit;
