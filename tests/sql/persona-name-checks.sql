-- Run only on the test project. Exercise an existing QA persona inside a rollback.
begin;
set local lock_timeout = '3s';

do $$
declare
  persona uuid;
  bos_ad text;
begin
  select k.id into strict persona
  from public.karakterler as k join auth.users as u on u.id = k.kullanici_id
  where u.email = 'theia-e2e-f1809f0b-a@example.invalid';

  update public.karakterler set durum = 'beklemede', karakter_adi = null where id = persona;
  foreach bos_ad in array array[null, '', U&' \0009\00A0\2003\FEFF'] loop
    update public.karakterler set karakter_adi = bos_ad where id = persona;
    begin
      update public.karakterler set durum = 'tamamlandi' where id = persona;
      raise exception 'Blank name was approved';
    exception when check_violation then
      if sqlerrm <> 'THEIA_APPROVED_PERSONA_NAME_REQUIRED' then raise; end if;
    end;
  end loop;

  update public.karakterler set durum = 'reddedildi', karakter_adi = null where id = persona;
  update public.karakterler set karakter_adi = 'QA ad düzeltmesi' where id = persona;
  update public.karakterler set durum = 'tamamlandi' where id = persona;

  begin
    update public.karakterler set karakter_adi = ' ' where id = persona;
    raise exception 'Approved persona name was cleared';
  exception when check_violation then
    if sqlerrm <> 'THEIA_APPROVED_PERSONA_NAME_REQUIRED' then raise; end if;
  end;
end;
$$;

select 'blank approvals rejected and editable drafts preserved' as result;
rollback;
