begin;

alter table public.karakter_baglari
  add column gonderen_persona_id uuid references public.karakterler(id),
  add column alici_persona_id uuid references public.karakterler(id);

-- Preserve legacy rows and their account IDs. Missing or conflicting mappings
-- fail the following constraints and roll back the migration.
update public.karakter_baglari as bag
set gonderen_persona_id = gonderen.id, alici_persona_id = alici.id
from public.karakterler as gonderen, public.karakterler as alici
where bag.gonderen_id = gonderen.kullanici_id and bag.alici_id = alici.kullanici_id;

alter table public.karakter_baglari
  alter column gonderen_persona_id set not null,
  alter column alici_persona_id set not null,
  alter column gonderen_id set not null,
  alter column alici_id set not null,
  alter column durum set not null,
  add constraint karakter_baglari_kendi_kendine_yasak
    check (gonderen_persona_id <> alici_persona_id and gonderen_id <> alici_id),
  drop constraint karakter_baglari_durum_check,
  add constraint karakter_baglari_durum_check
    check (durum in ('beklemede', 'onaylandi', 'reddedildi', 'iptal_edildi'));

create unique index karakter_baglari_tek_acik_bag
  on public.karakter_baglari (
    least(gonderen_persona_id, alici_persona_id),
    greatest(gonderen_persona_id, alici_persona_id),
    bag_tipi
  )
  where durum in ('beklemede', 'onaylandi');

alter policy "Bağlar herkes tarafından okunabilir" on public.karakter_baglari
  to authenticated
  using (durum = 'onaylandi' or (select auth.uid()) in (gonderen_id, alici_id));

alter policy "Herkes sadece kendi adına bağ talebi gönderebilir" on public.karakter_baglari
  to authenticated
  with check ((select auth.uid()) = gonderen_id and durum = 'beklemede');

drop policy "Sadece alıcı bağı güncelleyebilir" on public.karakter_baglari;
create policy "Taraflar bekleyen bag talebini sonuclandirabilir" on public.karakter_baglari
  for update to authenticated
  using (durum = 'beklemede' and (select auth.uid()) in (gonderen_id, alici_id))
  with check (
    ((select auth.uid()) = alici_id and durum in ('onaylandi', 'reddedildi'))
    or ((select auth.uid()) = gonderen_id and durum = 'iptal_edildi')
  );

revoke update, insert, delete on public.karakter_baglari from public, anon, authenticated;
grant update (durum) on public.karakter_baglari to authenticated;
grant insert (gonderen_persona_id, alici_persona_id, bag_tipi) on public.karakter_baglari to authenticated;

create function public.bag_personalarini_dogrula()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  select kullanici_id, karakter_adi into new.gonderen_id, new.gonderen_karakter
  from public.karakterler where id = new.gonderen_persona_id;
  select kullanici_id into new.alici_id
  from public.karakterler where id = new.alici_persona_id and durum = 'tamamlandi';
  if new.gonderen_id is null or new.alici_id is null then
    raise exception using errcode = '23514', message = 'THEIA_RELATIONSHIP_PERSONA_UNAVAILABLE';
  end if;
  return new;
end;
$$;

revoke execute on function public.bag_personalarini_dogrula() from public, anon, authenticated;
create trigger bag_personalarini_dogrula
  before insert on public.karakter_baglari
  for each row execute function public.bag_personalarini_dogrula();

notify pgrst, 'reload schema';
commit;
