begin;

create function public.bulusma_kabileli_adaylari(hedef uuid)
returns table (kullanici_id uuid, persona_adi text, atanabilir boolean)
language plpgsql
security definer
set search_path = ''
as $function$
declare b public.bulusmalar%rowtype;
begin
    b := public.bulusma_gorev_yetkisi(hedef, false);
    return query
    select p.id, c.karakter_adi, p.rol = 'kabileli'
    from public.profiles p
    left join lateral (
        select k.karakter_adi
        from public.karakterler k
        where k.kullanici_id = p.id and k.durum = 'tamamlandi'
        order by k.created_at desc nulls last, k.id
        limit 1
    ) c on true
    where (
        p.rol = 'kabileli'
        and b.durum in ('taslak', 'yayinlandi')
        and b.baslangic_at > clock_timestamp()
    ) or exists (
        select 1 from public.bulusma_kabilelileri g
        where g.bulusma_id = hedef and g.kullanici_id = p.id
    )
    order by c.karakter_adi nulls last, p.id;
end;
$function$;

revoke all on function public.bulusma_kabileli_adaylari(uuid) from public, anon, authenticated;
grant execute on function public.bulusma_kabileli_adaylari(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
