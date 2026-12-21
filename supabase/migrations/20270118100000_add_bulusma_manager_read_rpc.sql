begin;
create function public.bulusma_kabul_uygunlugu_oku(
    hedef uuid,
    oyuncu uuid,
    bagli_persona uuid
)
returns text
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
    etkinlik public.bulusmalar%rowtype;
    oyuncu_rolu text;
    persona_onayli boolean := false;
begin

    -- Salt okunur ekran tahmini; yazma yetkisi vermez.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef;

    if not found then
        return 'bulusma_bulunamadi';
    end if;

    -- Oyuncunun guncel rolu.

    select p.rol::text
    into oyuncu_rolu
    from public.profiles p
    where p.id = oyuncu
    ;

    if not found then
        return 'oyuncu_bulunamadi';
    end if;

    -- Guncel gorunurluk kosullari.

    if not (
        etkinlik.gizlilik_seviyesi = 'herkese_acik'

        or (
            etkinlik.gizlilik_seviyesi =
                'oyun_arkadasi'
            and oyuncu_rolu in (
                'oyun_arkadasi',
                'kabileli'
            )
        )

        or (
            etkinlik.gizlilik_seviyesi = 'kabileli'
            and oyuncu_rolu = 'kabileli'
        )
    ) then
        return 'bulusma_erisim_disinda';
    end if;

    -- Kabileli olma kosulu.

    if etkinlik.katilim_kosulu = 'kabileli'
        and oyuncu_rolu <> 'kabileli'
    then
        return 'kabileli_gerekli';
    end if;

    -- Ilk Gecis uygunlugu.

    if etkinlik.katilim_kosulu = 'ilk_gecis'
    then

        if oyuncu_rolu not in ('oyun_arkadasi', 'kabileli') then
            return 'oyun_arkadasi_gerekli';
        end if;
        if oyuncu_rolu = 'kabileli' then
            return 'ilk_gecis_gerekmiyor';
        end if;

        if exists (
            select 1
            from public.bulusma_katilimlari bk
            where bk.kullanici_id = oyuncu
            and bk.ilk_gecis_tamamlandi
        ) then
            return 'ilk_gecis_tamamlanmis';
        end if;

    end if;

    -- Gecerli Ilk Gecis kosulu.
    if etkinlik.katilim_kosulu = 'gecis_yapmis'
        and oyuncu_rolu <> 'kabileli'
    then
        if oyuncu_rolu <> 'oyun_arkadasi' then
            return 'oyun_arkadasi_gerekli';
        end if;
        perform 1 from public.bulusma_katilimlari bk
        where bk.kullanici_id = oyuncu and bk.ilk_gecis_tamamlandi
        ;
        if not found then
            return 'gecis_dogrulamasi_bekleniyor';
        end if;
    end if;

    -- Basvuruya bagli personanin guncel durumu.

    if bagli_persona is not null then

        perform 1
        from public.karakterler k
        where k.id = bagli_persona
        and k.kullanici_id = oyuncu
        and k.durum = 'tamamlandi'
        ;

        persona_onayli := found;

    end if;

    -- Ruh Gecidi icin onayli persona zorunlu.

    if etkinlik.ruh_gecidi_planli
        or etkinlik.katilim_kosulu = 'ilk_gecis'
    then

        if not persona_onayli then
            return 'persona_gerekli';
        end if;

    end if;

    return 'uygun';

end;
$$;

revoke all on function
    public.bulusma_kabul_uygunlugu_oku(
        uuid, uuid, uuid
    )
    from public, anon, authenticated;



create function public.bulusma_sorumlu_listele()
returns setof public.bulusmalar language sql stable security definer set search_path = '' as $$
 select b.* from public.bulusmalar b join public.profiles p on p.id=auth.uid()
 where p.is_admin is true or (p.rol='kabileli' and b.sorumlu_id=p.id)
 order by b.baslangic_at desc,b.id;
$$;
create function public.bulusma_sorumlu_detay(hedef uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare b public.bulusmalar%rowtype;
begin
 select x.* into b from public.bulusmalar x join public.profiles p on p.id=auth.uid()
 where x.id=hedef and (p.is_admin is true or (p.rol='kabileli' and x.sorumlu_id=p.id));
 if not found then raise exception using errcode='42501',message='gorev_yetkisi_gerekli'; end if;
 return jsonb_build_object(
 'bulusma',to_jsonb(b),
 'doluluk',public.bulusma_doluluk(hedef,null::uuid),
 'basvurular',coalesce((select jsonb_agg(to_jsonb(k)||jsonb_build_object('persona_adi',c.karakter_adi,'persona_durumu',c.durum,'oyuncu_rolu',p.rol,'guncel_kabul_uygunlugu',public.bulusma_kabul_uygunlugu_oku(hedef,k.kullanici_id,k.persona_id)) order by k.basvuru_at,k.id) from public.bulusma_katilimlari k join public.profiles p on p.id=k.kullanici_id left join public.karakterler c on c.id=k.persona_id and c.kullanici_id=k.kullanici_id where k.bulusma_id=hedef),'[]'::jsonb),
 'gorevliler',coalesce((select jsonb_agg(to_jsonb(g) order by g.kullanici_id) from public.bulusma_kabilelileri g where g.bulusma_id=hedef),'[]'::jsonb),
 'oturumlar',coalesce((select jsonb_agg(to_jsonb(o) order by o.acilis_at desc,o.id) from public.ruh_gecidi_oturumlari o where o.bulusma_id=hedef),'[]'::jsonb),
 'durum_gecmisi',coalesce((select jsonb_agg(to_jsonb(h) order by h.islem_at,h.id) from public.bulusma_durum_gecmisi h where h.bulusma_id=hedef),'[]'::jsonb));
end;
$$;
revoke all on function public.bulusma_sorumlu_listele() from public,anon,authenticated;
revoke all on function public.bulusma_sorumlu_detay(uuid) from public,anon,authenticated;
grant execute on function public.bulusma_sorumlu_listele() to authenticated;
grant execute on function public.bulusma_sorumlu_detay(uuid) to authenticated;

commit;
