begin;

create function public.onayli_persona_adini_dogrula()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.durum <> 'tamamlandi' then return new; end if;

  -- Allow unrelated updates to legacy rows without rewriting their status.
  if tg_op = 'UPDATE' then
    if new.durum is not distinct from old.durum
      and new.karakter_adi is not distinct from old.karakter_adi then
      return new;
    end if;
  end if;

  -- Match the whitespace and line terminators removed by JavaScript trim().
  if coalesce(btrim(new.karakter_adi,
      U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'), '') = '' then
    raise exception using errcode = '23514', message = 'THEIA_APPROVED_PERSONA_NAME_REQUIRED';
  end if;
  return new;
end;
$$;

revoke all on function public.onayli_persona_adini_dogrula() from public, anon, authenticated;

create trigger onayli_persona_adini_dogrula
  before insert or update on public.karakterler
  for each row execute function public.onayli_persona_adini_dogrula();

commit;
