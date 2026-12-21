begin;

create function public.bulusma_detay_gecitli(hedef uuid)
returns table (
    id uuid,
    baslik text,
    aciklama text,
    tur text,
    ortam text,
    mekan_aciklamasi text,
    baslangic_at timestamptz,
    bitis_at timestamptz,
    basvuru_baslangic_at timestamptz,
    basvuru_bitis_at timestamptz,
    kapasite integer,
    ruh_gecidi_planli boolean,
    katilim_kosulu text,
    gizlilik_seviyesi text,
    durum text,
    gorsel_url text,
    kendi_basvuru_durumu text,
    kendi_katilim_durumu text,
    basvuru_uygunluk_durumu text,
    gecit_noktasi_adi text
)
language sql
stable
security definer
set search_path = ''
as $$
    select d.*, g.isim::text
    from public.bulusma_detay(hedef) d
    join public.bulusmalar b on b.id = d.id
    left join public.gecit_noktalari g
        on g.id = b.gecit_noktasi_id
        and g.gizlilik_seviyesi = 'herkese_acik';
$$;

revoke all on function
    public.bulusma_detay_gecitli(uuid)
    from public, anon, authenticated;

grant execute on function
    public.bulusma_detay_gecitli(uuid)
    to anon, authenticated;

notify pgrst, 'reload schema';

commit;