-- Run against theia-oyun with the existing A fixture. The transaction rolls back.
begin;
set local lock_timeout = '3s';

do $$
declare
  oyuncu uuid;
  gorev uuid := gen_random_uuid();
begin
  select id into strict oyuncu from auth.users
    where email = 'theia-e2e-f1809f0b-a@example.invalid';

  insert into public.gecit_noktalari
    (id, isim, koordinat_lat, koordinat_lng, tip, durum)
  values (gorev, 'QA transaction-only archive task', 0, 0, 'gorev', 'aktif');

  execute format(
    'alter table public.kisisel_arsiv add constraint qa_archive_failure check (referans_id <> %L) not valid',
    gorev::text
  );

  begin
    insert into public.gorev_kabulleri (kullanici_id, gorev_id, durum)
    values (oyuncu, gorev, 'aktif');
    raise exception 'Expected forced archive failure';
  exception when check_violation then
    if sqlerrm not like '%qa_archive_failure%' then raise; end if;
  end;

  if exists (select 1 from public.gorev_kabulleri where gorev_id = gorev) then
    raise exception 'Task acceptance survived archive failure';
  end if;

  alter table public.kisisel_arsiv drop constraint qa_archive_failure;
  insert into public.gorev_kabulleri (kullanici_id, gorev_id, durum)
    values (oyuncu, gorev, 'aktif');

  update public.gecit_noktalari
    set isim = 'QA hidden title', gizlilik_seviyesi = 'kabileli'
    where id = gorev;
  if not exists (
    select 1 from public.kisisel_arsiv a
    where a.kullanici_id = oyuncu and a.tip = 'gorev' and a.referans_id = gorev::text
      and to_jsonb(a)::text not like '%QA hidden title%'
  ) then raise exception 'Hidden source changed or leaked into history'; end if;

  delete from public.gorev_kabulleri where gorev_id = gorev;
  delete from public.gecit_noktalari where id = gorev;
  if not exists (select 1 from public.kisisel_arsiv where referans_id = gorev::text) then
    raise exception 'Deleting source destroyed history';
  end if;
end;
$$;

select 'archive atomicity and source retention passed' as result;
rollback;
