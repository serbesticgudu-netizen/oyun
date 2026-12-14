begin;

-- The constraints abort the migration on conflicting legacy rows.
alter table public.karakterler
  alter column kullanici_id set not null,
  alter column durum set not null,
  add constraint karakterler_tek_persona unique (kullanici_id),
  add column yeniden_inceleme_istendi boolean not null default false,
  drop constraint karakterler_durum_check,
  add constraint karakterler_durum_check
    check (durum in ('beklemede', 'hazirlaniyor', 'tamamlandi', 'reddedildi'));

alter policy "Kullanici karakter olusturur" on public.karakterler
  to authenticated
  with check ((select auth.uid()) = kullanici_id and durum = 'beklemede' and not yeniden_inceleme_istendi);

alter policy "Kabileli tum karakterleri gorur" on public.karakterler
  to authenticated using (durum = 'tamamlandi' or (select public.is_admin()));

grant select (yeniden_inceleme_istendi) on public.karakterler to authenticated;

create function public.persona_basvurusunu_koru()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.kullanici_id is distinct from old.kullanici_id then
    raise exception using errcode = '42501', message = 'THEIA_PERSONA_ID_IMMUTABLE';
  end if;

  if new.durum is distinct from old.durum then
    if current_user in ('anon', 'authenticated') and not coalesce(public.is_admin(), false) then
      raise exception using errcode = '42501', message = 'THEIA_PERSONA_REVIEW_ADMIN_ONLY';
    end if;
    new.yeniden_inceleme_istendi := false;
  elsif new.yeniden_inceleme_istendi is distinct from old.yeniden_inceleme_istendi
    and (old.durum <> 'reddedildi' or not new.yeniden_inceleme_istendi) then
    raise exception using errcode = '42501', message = 'THEIA_PERSONA_REVIEW_REQUEST_INVALID';
  end if;
  return new;
end;
$$;

revoke execute on function public.persona_basvurusunu_koru() from public, anon, authenticated;
create trigger persona_basvurusunu_koru
  before update on public.karakterler
  for each row execute function public.persona_basvurusunu_koru();

notify pgrst, 'reload schema';
commit;
