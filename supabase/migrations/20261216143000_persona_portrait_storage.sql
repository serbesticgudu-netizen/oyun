begin;

alter table public.karakterler
  add column kimlik_portresi_url text,
  add column portal_portresi_url text,
  add column tam_boy_portre_url text;

grant select (kimlik_portresi_url, portal_portresi_url, tam_boy_portre_url)
  on public.karakterler to authenticated;

-- Existing public portrait links continue to work from their original bucket.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('persona-portreleri', 'persona-portreleri', false, array['image/png', 'image/webp']);

create policy "Visible persona portraits are readable"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'persona-portreleri'
    and (
      (select public.is_admin())
      or exists (
        select 1 from public.karakterler k
        where k.id::text = split_part(name, '/', 1)
          and name in (k.kimlik_portresi_url, k.portal_portresi_url, k.tam_boy_portre_url)
      )
    )
  );

create policy "Admins can add persona portrait files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'persona-portreleri'
    and (select public.is_admin())
    and exists (
      select 1 from public.karakterler k
      where k.id::text = split_part(name, '/', 1)
        and name ~ '^[^/]+/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(png|webp)$'
    )
  );

create function public.karakter_portrelerini_koru()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  degisen_yollar text[];
  yol text;
begin
  if tg_op = 'INSERT' then
    degisen_yollar := array[new.kimlik_portresi_url, new.portal_portresi_url, new.tam_boy_portre_url];
  else
    degisen_yollar := array[
      case when new.kimlik_portresi_url is distinct from old.kimlik_portresi_url then new.kimlik_portresi_url end,
      case when new.portal_portresi_url is distinct from old.portal_portresi_url then new.portal_portresi_url end,
      case when new.tam_boy_portre_url is distinct from old.tam_boy_portre_url then new.tam_boy_portre_url end
    ];
    if new.kimlik_portresi_url is not distinct from old.kimlik_portresi_url
      and new.portal_portresi_url is not distinct from old.portal_portresi_url
      and new.tam_boy_portre_url is not distinct from old.tam_boy_portre_url then
      return new;
    end if;
  end if;

  if (tg_op = 'UPDATE' or array_remove(degisen_yollar, null) <> '{}')
    and not coalesce(public.is_admin(), false)
    and coalesce(auth.role(), current_setting('role', true), '') in ('anon', 'authenticated') then
    raise exception 'THEIA_PERSONA_PORTRAIT_ADMIN_ONLY' using errcode = '42501';
  end if;

  foreach yol in array degisen_yollar loop
    if yol is not null and (
      split_part(yol, '/', 1) <> new.id::text
      or yol !~ '^[^/]+/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(png|webp)$'
      or not exists (
        select 1 from storage.objects o where o.bucket_id = 'persona-portreleri' and o.name = yol
      )
    ) then
      raise exception 'THEIA_PERSONA_PORTRAIT_PATH_INVALID' using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;

revoke all on function public.karakter_portrelerini_koru() from public, anon, authenticated;
create trigger karakter_portrelerini_koru
  before insert or update on public.karakterler
  for each row execute function public.karakter_portrelerini_koru();

comment on column public.karakterler.kimlik_portresi_url is 'Permanent object path in private persona-portreleri';
comment on column public.karakterler.portal_portresi_url is 'Permanent object path in private persona-portreleri';
comment on column public.karakterler.tam_boy_portre_url is 'Permanent object path in private persona-portreleri';

notify pgrst, 'reload schema';
commit;
