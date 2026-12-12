-- Run after the fixture and both migrations, using a disposable database.
begin;

set local role anon;
do $$
begin
  assert not has_column_privilege(current_user, 'public.karakterler', 'telefon', 'SELECT'),
    'Anonymous clients must not read character phones';
  assert not has_column_privilege(current_user, 'public.siparisler', 'telefon', 'SELECT'),
    'Anonymous clients must not read order phones';
  assert not has_column_privilege(current_user, 'public.siparisler', 'urun_id', 'INSERT'),
    'Order creation must require authentication';
  assert exists (select karakter_adi from public.karakterler where karakter_adi = 'Örnek'),
    'The existing public character fields must remain readable';
end;
$$;

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$
declare
  affected integer;
  buyer uuid := auth.uid();
begin
  assert not has_column_privilege(current_user, 'public.profiles', 'is_admin', 'UPDATE'),
    'Browser clients must not have direct write access to is_admin';
  assert not has_column_privilege(current_user, 'public.profiles', 'is_admin', 'INSERT'),
    'Browser clients must not set is_admin during profile creation';
  assert not has_column_privilege(current_user, 'public.karakterler', 'telefon', 'SELECT'),
    'Authenticated clients must not read character phones';
  assert not has_column_privilege(current_user, 'public.siparisler', 'fiyat', 'UPDATE'),
    'Browser clients must not change saved order prices';
  assert not has_column_privilege(current_user, 'public.siparisler', 'durum', 'INSERT'),
    'Checkout must use the default order status';

  update public.profiles set rol = 'aday' where id = buyer;
  get diagnostics affected = row_count;
  assert affected = 0, 'A player must not be able to write their role';

  insert into public.karakterler (kullanici_id, karakter_adi, telefon)
    values (buyer, 'Yeni karakter', '5550000001');
  update public.karakterler set koken = 'Gaia' where kullanici_id = buyer;
  get diagnostics affected = row_count;
  assert affected = 1, 'Character creation and owner updates must work';
  update public.karakterler set koken = 'Gaia' where karakter_adi = 'Örnek';
  get diagnostics affected = row_count;
  assert affected = 0, 'A player must not be able to edit another character';

  -- A stale quote on one line must reject the batch in full.
  begin
    insert into public.siparisler (kullanici_id, urun_id, fiyat, miktar) values
      (buyer, '20000000-0000-0000-0000-000000000001', 25.50, 1),
      (buyer, '20000000-0000-0000-0000-000000000002', 9, 1);
    raise exception 'The stale quote was accepted';
  exception when sqlstate 'PT409' then
    assert sqlerrm = 'THEIA_PRICE_CHANGED';
  end;
  assert not exists (select id from public.siparisler), 'A rejected cart must leave no order lines';

  begin
    insert into public.siparisler (kullanici_id, urun_id, fiyat, miktar)
      values (buyer, '20000000-0000-0000-0000-000000000003', 5, 1);
    raise exception 'The inactive product was accepted';
  exception when check_violation then
    assert sqlerrm = 'THEIA_PRODUCT_UNAVAILABLE';
  end;

  begin
    insert into public.siparisler (kullanici_id, urun_id, fiyat, miktar)
      values (buyer, '20000000-0000-0000-0000-000000000002', 10, 0);
    raise exception 'The invalid quantity was accepted';
  exception when check_violation then
    assert sqlerrm = 'THEIA_INVALID_QUANTITY';
  end;

  insert into public.siparisler (kullanici_id, urun_id, urun_isim, fiyat, miktar, telefon) values
    (buyer, '20000000-0000-0000-0000-000000000001', 'Eski ürün adı', 25.50, 1, '5550000001'),
    (buyer, '20000000-0000-0000-0000-000000000002', 'İkinci ürün', 10, 2, '5550000001');
  assert (select count(*) from public.siparisler) = 2, 'The valid checkout batch must be saved';
  assert exists (select id from public.siparisler where urun_isim = 'Birinci ürün' and fiyat = 25.50 and durum = 'beklemede'),
    'Stored product information and initial status must come from the database';
  update public.siparisler set durum = 'onaylandi';
  get diagnostics affected = row_count;
  assert affected = 0, 'A customer must not approve orders';
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$
begin
  assert not exists (select telefon from public.siparisler),
    'A different customer must not read order contact details';
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$
declare affected integer;
begin
  update public.profiles set rol = 'oyun_arkadasi' where id = '00000000-0000-0000-0000-000000000001';
  get diagnostics affected = row_count;
  assert affected = 1, 'Administrator role management must still work';

  update public.karakterler set durum = 'tamamlandi' where karakter_adi = 'Yeni karakter';
  get diagnostics affected = row_count;
  assert affected = 1, 'Administrator character review must still work';

  assert (select count(telefon) from public.siparisler) = 2, 'Fulfillment admins must be able to read order contact details';
  update public.siparisler set durum = 'onaylandi';
  get diagnostics affected = row_count;
  assert affected = 2, 'Administrator fulfillment must still work';
end;
$$;

rollback;
