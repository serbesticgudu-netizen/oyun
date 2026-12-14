begin;
set local plpgsql.check_asserts = on;

do $$
begin
  assert exists (select 1 from public.karakter_baglari where id = '20000000-0000-0000-0000-000000000009'
    and alici_persona_id = '10000000-0000-0000-0000-000000000001' and durum = 'onaylandi'),
    'The legacy relationship must survive under the same ID';
end
$$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$
declare
  own_persona constant uuid := '10000000-0000-0000-0000-000000000002';
  target constant uuid := '10000000-0000-0000-0000-000000000003';
  affected integer;
begin
  begin
    insert into public.karakterler (kullanici_id, karakter_adi) values (auth.uid(), 'Duplicate');
    raise exception 'A duplicate persona was accepted';
  exception when unique_violation then null;
  end;
  begin
    update public.karakterler set durum = 'reddedildi' where id = own_persona;
    raise exception 'The owner could write the review decision';
  exception when insufficient_privilege then null;
  end;
  update public.karakterler set motivasyon = 'Updated by owner' where id = own_persona;
  get diagnostics affected = row_count;
  assert affected = 1;
  begin
    insert into public.karakter_baglari (gonderen_persona_id, alici_persona_id, bag_tipi)
      values (own_persona, own_persona, 'muttefik');
    raise exception 'A self request was accepted';
  exception when check_violation then null;
  end;

  insert into public.karakter_baglari (gonderen_persona_id, alici_persona_id, bag_tipi)
    values (own_persona, target, 'muttefik'), (own_persona, target, 'koruyucu'), (own_persona, target, 'ikiz_ruh');
  assert exists (select 1 from public.karakter_baglari
    where bag_tipi = 'muttefik' and alici_id = '00000000-0000-0000-0000-000000000004'),
    'Same-name candidate must be resolved by persona ID';
  begin
    insert into public.karakter_baglari (gonderen_persona_id, alici_persona_id, bag_tipi) values (own_persona, target, 'muttefik');
    raise exception 'A duplicate request was accepted';
  exception when unique_violation then null;
  end;
  begin
    update public.karakter_baglari set durum = 'onaylandi' where bag_tipi = 'muttefik';
    raise exception 'The sender approved their own request';
  exception when insufficient_privilege then null;
  end;
  update public.karakter_baglari set durum = 'iptal_edildi' where bag_tipi = 'koruyucu';
  get diagnostics affected = row_count;
  assert affected = 1;
end
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$
begin
  assert (select count(*) from public.karakter_baglari) = 1, 'A third party only sees approved relationships';
end
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
do $$
declare affected integer;
begin
  begin
    insert into public.karakter_baglari (gonderen_persona_id, alici_persona_id, bag_tipi)
      values ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'muttefik');
    raise exception 'A reverse duplicate request was accepted';
  exception when unique_violation then null;
  end;
  update public.karakter_baglari set durum = 'onaylandi' where bag_tipi = 'muttefik';
  get diagnostics affected = row_count;
  assert affected = 1;
  update public.karakter_baglari set durum = 'reddedildi' where bag_tipi = 'ikiz_ruh';
  get diagnostics affected = row_count;
  assert affected = 1;
  update public.karakter_baglari set durum = 'onaylandi' where bag_tipi = 'koruyucu';
  get diagnostics affected = row_count;
  assert affected = 0, 'A cancelled request stays closed';
end
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$
begin
  assert (select count(*) from public.karakter_baglari) = 2, 'The newly approved relationship becomes visible';
end
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$
begin
  begin
    insert into public.karakterler (kullanici_id, karakter_adi, durum)
      values (auth.uid(), 'Invalid initial state', 'tamamlandi');
    raise exception 'A new application bypassed the review state';
  exception when insufficient_privilege then null;
  end;
  insert into public.karakterler (kullanici_id, karakter_adi) values (auth.uid(), 'New');
  assert exists (select 1 from public.karakterler where kullanici_id=auth.uid() and durum='beklemede');
  update public.karakterler set durum = 'reddedildi' where id = '10000000-0000-0000-0000-000000000002';
end
$$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
update public.karakterler set motivasyon = 'Revised', yeniden_inceleme_istendi = true where kullanici_id = auth.uid();
do $$
begin
  assert exists (select 1 from public.karakterler where kullanici_id = auth.uid()
    and durum='reddedildi' and yeniden_inceleme_istendi);
end
$$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
update public.karakterler set durum = 'beklemede' where id = '10000000-0000-0000-0000-000000000002';
do $$
begin
  assert exists (select 1 from public.karakterler where id = '10000000-0000-0000-0000-000000000002'
    and durum='beklemede' and not yeniden_inceleme_istendi);
end
$$;

set local role anon;
set local request.jwt.claim.sub = '';
do $$
begin
  assert not exists (select 1 from public.karakter_baglari), 'Relationships require a signed-in reader';
end
$$;
rollback;
