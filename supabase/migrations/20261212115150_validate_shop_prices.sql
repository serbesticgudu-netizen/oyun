begin;

-- The quoted price only detects stale carts. The catalogue determines the
-- stored price and product name, including for direct Data API inserts.
create function public.siparis_katalog_dogrula()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  katalog_isim text;
  katalog_fiyat numeric;
begin
  select isim, fiyat into katalog_isim, katalog_fiyat
  from public.magaza_urunleri
  where id = new.urun_id and aktif is true;

  if not found or katalog_fiyat is null
     or katalog_fiyat < 0 or katalog_fiyat >= 'Infinity'::numeric then
    raise exception using errcode = '23514', message = 'THEIA_PRODUCT_UNAVAILABLE';
  end if;

  if new.miktar is null or new.miktar <= 0 then
    raise exception using errcode = '23514', message = 'THEIA_INVALID_QUANTITY';
  end if;

  if new.fiyat is distinct from katalog_fiyat then
    raise exception using errcode = 'PT409', message = 'THEIA_PRICE_CHANGED';
  end if;

  new.fiyat := katalog_fiyat;
  new.urun_isim := katalog_isim;
  return new;
end;
$$;

revoke execute on function public.siparis_katalog_dogrula() from public, anon, authenticated;
create trigger siparis_katalog_dogrula
  before insert on public.siparisler
  for each row execute function public.siparis_katalog_dogrula();

-- Checkout already requires an authenticated row owner via the existing
-- INSERT policy. Administrators can read fulfillment details and update status.
revoke select, insert, update, delete on public.siparisler from public, anon;
revoke insert, update, delete on public.siparisler from authenticated;
grant insert (
  kullanici_id, urun_id, urun_isim, fiyat, miktar, ad_soyad,
  email, telefon, adres, notlar
) on public.siparisler to authenticated;
grant update (durum) on public.siparisler to authenticated;

create policy "Adminler siparisleri gorur" on public.siparisler
  for select to authenticated using ((select public.is_admin()));

create policy "Adminler siparis durumunu gunceller" on public.siparisler
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

notify pgrst, 'reload schema';
commit;
