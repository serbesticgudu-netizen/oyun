begin;

lock table public.karakterler in access exclusive mode;

-- Stop on unfamiliar references or incomplete replacements rather than discarding them.
do $$
begin
  if exists (
    select 1
    from public.karakterler k
    where nullif(btrim(k.gorsel_url), '') is not null
      and (
        k.gorsel_url !~ '/karakter-gorselleri/Gemini_Generated_Image_(3umtvr3umtvr3umt|sawdavsawdavsawd)-Photoroom[.]png$'
        or array_length(array_remove(array[k.kimlik_portresi_url, k.portal_portresi_url, k.tam_boy_portre_url], null), 1)
           is distinct from 3
        or exists (
          select 1
          from unnest(array[k.kimlik_portresi_url, k.portal_portresi_url, k.tam_boy_portre_url]) as path(name)
          where not exists (
            select 1 from storage.objects o where o.bucket_id = 'persona-portreleri' and o.name = path.name
          )
        )
      )
  ) then
    raise exception 'THEIA_LEGACY_PORTRAIT_REQUIRES_REVIEW';
  end if;
end;
$$;

alter table public.karakterler drop column gorsel_url restrict;
notify pgrst, 'reload schema';

commit;
