begin;

revoke select on public.karakterler from public, anon, authenticated;
revoke select (
  id, kullanici_id, karakter_adi, tur, koken, koken_hikayesi, gucler, zayifliklar,
  motivasyon, durum, kimlik_portresi_url, portal_portresi_url, tam_boy_portre_url,
  test_cevaplari, iletisim_tercihi, olusturma_yontemi, yeniden_inceleme_istendi, telefon, created_at
) on public.karakterler from public, anon, authenticated;
grant select (
  id, kullanici_id, karakter_adi, tur, koken, koken_hikayesi, gucler, zayifliklar,
  motivasyon, durum, kimlik_portresi_url, portal_portresi_url, tam_boy_portre_url
) on public.karakterler to authenticated;

alter policy "Kullanici kendi karakterini gorur" on public.karakterler
  to authenticated using ((select auth.uid()) = kullanici_id);

alter policy "Kabileli tum karakterleri gorur" on public.karakterler
  to authenticated using (
    (select public.is_admin())
    or (
      durum = 'tamamlandi' and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.rol in ('oyun_arkadasi', 'kabileli')
      )
    )
  );

-- A null UUID selects the caller's persona, or the review queue for an admin.
-- An explicit UUID is always constrained by the same ownership check.
create function public.persona_basvuru_kayitlari(persona_id uuid default null)
returns table (
  id uuid, kullanici_id uuid, karakter_adi text, tur text, koken text,
  koken_hikayesi text, gucler text, zayifliklar text, motivasyon text,
  durum text, olusturma_yontemi text, test_cevaplari jsonb, iletisim_tercihi text,
  yeniden_inceleme_istendi boolean, created_at timestamptz,
  kimlik_portresi_url text, portal_portresi_url text, tam_boy_portre_url text
)
language sql stable security definer set search_path = ''
as $$
  select k.id, k.kullanici_id, k.karakter_adi, k.tur, k.koken,
         k.koken_hikayesi, k.gucler, k.zayifliklar, k.motivasyon,
         k.durum, k.olusturma_yontemi, k.test_cevaplari, k.iletisim_tercihi,
         k.yeniden_inceleme_istendi, k.created_at,
         k.kimlik_portresi_url, k.portal_portresi_url, k.tam_boy_portre_url
    from public.karakterler k
   where (select auth.uid()) is not null
     and (persona_id is null or k.id = persona_id)
     and (k.kullanici_id = (select auth.uid()) or (select public.is_admin()));
$$;
revoke all on function public.persona_basvuru_kayitlari(uuid) from public, anon, authenticated;
grant execute on function public.persona_basvuru_kayitlari(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
