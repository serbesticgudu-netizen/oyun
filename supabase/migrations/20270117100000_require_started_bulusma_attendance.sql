begin;
CREATE OR REPLACE FUNCTION public.bulusma_katilim_onayla(hedef uuid, basvuru uuid, beklenen integer, yeni_durum text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    etkinlik public.bulusmalar%rowtype;
    katilim public.bulusma_katilimlari%rowtype;
    kimlik uuid := auth.uid();
    uygunluk text;
    sonuc integer;
begin
    -- Yetki ve bulusma kilidi.

    etkinlik :=
        public.bulusma_gorev_yetkisi(hedef, true);

    -- Parametre kontrolu.

    if basvuru is null
       or beklenen is null
       or beklenen < 1
       or yeni_durum is null
       or yeni_durum not in ('katildi', 'katilmadi')
    then
        raise exception using
            errcode = '22023',
            message = 'gecersiz_parametre';
    end if;

    -- Yalnizca baslamis bulusmalar.

    if etkinlik.durum not in (
        'yayinlandi',
        'gerceklesiyor',
        'tamamlandi'
    )
    or clock_timestamp() < etkinlik.baslangic_at
    then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_onayi_kapali';
    end if;

    -- Katilim kaydini kilitle.

    select *
    into katilim
    from public.bulusma_katilimlari
    where id = basvuru
    and bulusma_id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_bulunamadi';
    end if;

    -- Eski ekran verisiyle degisiklik yapilamaz.

    if katilim.revizyon <> beklenen then
        raise exception using
            errcode = 'PT409',
            message = 'revizyon_cakismasi';
    end if;

    -- Yalnizca kabul edilen basvurular.

    if katilim.basvuru_durumu <> 'kabul_edildi'
    then
        raise exception using
            errcode = 'PT409',
            message = 'kabul_edilmis_basvuru_gerekli';
    end if;

    -- Ayni onayin tekrari yeni kayit uretmez.

    if katilim.katilim_durumu = yeni_durum then
        return katilim.revizyon;
    end if;

    -- Mevcut onay sessizce degistirilemez.

    if katilim.katilim_durumu <> 'bekleniyor'
       or katilim.ilk_gecis_tamamlandi
    then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_onayi_kilitli';
    end if;

    if etkinlik.durum <> 'gerceklesiyor' then
        raise exception using errcode = 'PT409', message = 'katilim_onayi_kapali';
    end if;

    -- Katildi onayinda guncel uygunluk.

    if yeni_durum = 'katildi' then

        uygunluk :=
            public.bulusma_kabul_uygunlugu(
                hedef,
                katilim.kullanici_id,
                katilim.persona_id
            );

        if uygunluk is distinct from 'uygun' then
            raise exception using
                errcode = 'PT409',
                message = uygunluk;
        end if;

    end if;

    -- Katilim sonucu ve onay bilgileri.

    update public.bulusma_katilimlari
    set katilim_durumu = yeni_durum,
        katilim_onaylayan_id = kimlik,
        katilim_onay_at = clock_timestamp()
    where id = basvuru
    returning revizyon into sonuc;

    return sonuc;
end;
$function$;
revoke all on function public.bulusma_katilim_onayla(uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.bulusma_katilim_onayla(uuid,uuid,integer,text) to authenticated;
commit;
