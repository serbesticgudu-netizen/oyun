begin;
set local plpgsql.check_asserts = on;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

do $$
declare
  affected integer;
  task uuid := '30000000-0000-0000-0000-000000000001';
begin
  insert into public.gorev_kabulleri (kullanici_id, gorev_id, durum)
    values (auth.uid(), task, 'aktif')
    on conflict (kullanici_id, gorev_id) do nothing;
  assert (select durum from public.gorev_kabulleri where gorev_id = task) = 'aktif';

  update public.gorev_kabulleri set durum = durum where gorev_id = task;
  get diagnostics affected = row_count;
  assert affected = 0, 'A player cannot change the recorded state';

  begin
    insert into public.gorev_kabulleri (kullanici_id, gorev_id, durum)
      values (auth.uid(), gen_random_uuid(), 'tamamlandi');
    raise exception 'Initial state must be active';
  exception when insufficient_privilege then null;
  end;
end
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$
declare affected integer;
begin
  assert not has_column_privilege(current_user, 'public.gorev_kabulleri', 'kullanici_id', 'UPDATE');
  assert not has_column_privilege(current_user, 'public.gorev_kabulleri', 'gorev_id', 'UPDATE');
  assert not has_column_privilege(current_user, 'public.gorev_kabulleri', 'kabul_tarihi', 'UPDATE');
  update public.gorev_kabulleri set durum = 'tamamlandi'
    where kullanici_id = '00000000-0000-0000-0000-000000000001'
      and gorev_id = '30000000-0000-0000-0000-000000000001';
  get diagnostics affected = row_count;
  assert affected = 1, 'An administrator can change another player’s task status';
end
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into public.gorev_kabulleri (kullanici_id, gorev_id, durum)
  values (auth.uid(), '30000000-0000-0000-0000-000000000001','aktif')
  on conflict (kullanici_id, gorev_id) do nothing;
do $$
begin
  assert (select durum from public.gorev_kabulleri where gorev_id = '30000000-0000-0000-0000-000000000001') = 'tamamlandi',
    'Retrying an acceptance must preserve the admin decision';
end
$$;
rollback;
