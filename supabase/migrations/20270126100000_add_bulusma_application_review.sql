-- E.3.1-A / 64e75f4. Tamamini tek seferde SQL Editor'de calistirin.
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE public.bulusmalar, public.bulusma_katilimlari, public.bulusma_kabilelileri IN SHARE ROW EXCLUSIVE MODE;
DO $guard$
BEGIN
  IF (SELECT md5(btrim(replace(prosrc,chr(13),''), E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.bulusma_basvuru_uygunlugu(uuid)')) IS DISTINCT FROM '558ed6efa7d744c6b8f037c659d3adfa' THEN
    RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: public.bulusma_basvuru_uygunlugu(uuid)';
  END IF;
  IF (SELECT md5(btrim(replace(prosrc,chr(13),''), E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.bulusma_kabul_uygunlugu(uuid,uuid,uuid)')) IS DISTINCT FROM '1a496eaec343bc7a5c7face98edc4197' THEN
    RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: public.bulusma_kabul_uygunlugu(uuid,uuid,uuid)';
  END IF;
  IF (SELECT md5(btrim(replace(prosrc,chr(13),''), E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.bulusma_kabul_uygunlugu_oku(uuid,uuid,uuid)')) IS DISTINCT FROM '6de34b057fc85ad33de00b879546ed4b' THEN
    RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: public.bulusma_kabul_uygunlugu_oku(uuid,uuid,uuid)';
  END IF;
  IF (SELECT md5(btrim(replace(prosrc,chr(13),''), E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.bulusma_basvuru_degerlendir(uuid,uuid,integer,text)')) IS DISTINCT FROM '866a2eb03b7db9312db6be7ce1f89e1f' THEN
    RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: public.bulusma_basvuru_degerlendir(uuid,uuid,integer,text)';
  END IF;
END;
$guard$;
ALTER TABLE public.bulusma_katilimlari ADD COLUMN ret_gerekcesi text;
ALTER TABLE public.bulusma_katilimlari ADD CONSTRAINT bulusma_ret_gerekcesi_kontrolu
    CHECK (ret_gerekcesi IS NULL OR (basvuru_durumu='reddedildi'
       AND char_length(ret_gerekcesi)<=2000 AND ret_gerekcesi ~ '[^[:space:]]'));

-- Eski ret kayitlarinda gerekce NULL kalir; yeni retler RPC icinde zorunlu.
CREATE TABLE public.bulusma_basvuru_karar_gecmisi (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    bulusma_id uuid NOT NULL REFERENCES public.bulusmalar(id),
    basvuru_id uuid NOT NULL REFERENCES public.bulusma_katilimlari(id),
    islem_yapan_id uuid NOT NULL REFERENCES public.profiles(id),
    islem_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    onceki_durum text NOT NULL CHECK (onceki_durum IN ('beklemede','kabul_edildi','yedek','reddedildi')),
    yeni_durum text NOT NULL CHECK (yeni_durum IN ('beklemede','kabul_edildi','yedek','reddedildi')),
    onceki_ret_gerekcesi text,
    ret_gerekcesi text,
    onceki_otomatik_kabul boolean NOT NULL,
    onceki_revizyon integer NOT NULL,
    yeni_revizyon integer NOT NULL,
    CHECK (onceki_durum<>yeni_durum AND yeni_revizyon>onceki_revizyon),
    CHECK ((yeni_durum='reddedildi' AND ret_gerekcesi IS NOT NULL AND char_length(ret_gerekcesi)<=2000
        AND ret_gerekcesi ~ '[^[:space:]]') OR (yeni_durum<>'reddedildi' AND ret_gerekcesi IS NULL))
);
ALTER TABLE public.bulusma_basvuru_karar_gecmisi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bulusma_basvuru_karar_gecmisi FROM PUBLIC, anon, authenticated;
CREATE INDEX bulusma_basvuru_karar_gecmisi_bulusma_idx ON public.bulusma_basvuru_karar_gecmisi(bulusma_id,islem_at,id);
CREATE INDEX bulusma_basvuru_karar_gecmisi_basvuru_idx ON public.bulusma_basvuru_karar_gecmisi(basvuru_id);

CREATE OR REPLACE FUNCTION public.bulusma_basvuru_uygunlugu(hedef uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
    kimlik uuid := auth.uid();
    oyuncu_rolu text;
    etkinlik public.bulusmalar%rowtype;
    onayli_persona boolean;
begin
    select coalesce(p.rol::text, 'ziyaretci') into oyuncu_rolu
    from public.profiles p where p.id = kimlik;
    oyuncu_rolu := coalesce(oyuncu_rolu, 'ziyaretci');
    select b.* into etkinlik from public.bulusmalar b
    where b.id = hedef
    and b.durum in ('yayinlandi','gerceklesiyor','tamamlandi','iptal')
    and (b.gizlilik_seviyesi = 'herkese_acik'
        or (b.gizlilik_seviyesi = 'oyun_arkadasi' and oyuncu_rolu in ('oyun_arkadasi','kabileli'))
        or (b.gizlilik_seviyesi = 'kabileli' and oyuncu_rolu = 'kabileli'));
    if not found then return 'bulusma_erisim_disinda'; end if;
    if etkinlik.durum <> 'yayinlandi' or etkinlik.baslangic_at <= now()
    then return 'basvuru_kapali'; end if;
    if kimlik is null then return 'oturum_gerekli'; end if;
    if not exists (select 1 from public.profiles p where p.id = kimlik)
    then return 'oturum_gerekli'; end if;
    if exists (select 1 from public.bulusma_katilimlari bk where bk.bulusma_id = hedef and bk.kullanici_id = kimlik)
    then return 'mevcut_basvuru'; end if;
    if etkinlik.basvuru_baslangic_at > now() then return 'basvuru_baslamadi'; end if;
    if etkinlik.basvuru_bitis_at <= now() then return 'basvuru_kapali'; end if;
    if etkinlik.katilim_kosulu = 'kabileli' and oyuncu_rolu <> 'kabileli'
    then return 'kabileli_gerekli'; end if;
    if etkinlik.katilim_kosulu = 'ilk_gecis' then
        if oyuncu_rolu not in ('oyun_arkadasi', 'kabileli') then
            return 'oyun_arkadasi_gerekli';
        end if;
        if oyuncu_rolu <> 'kabileli' and exists (select 1 from public.bulusma_katilimlari bk where bk.kullanici_id = kimlik and bk.ilk_gecis_tamamlandi)
        then return 'ilk_gecis_tamamlanmis'; end if;
    end if;
    -- Gecerli Ilk Gecis kosulu.
    if etkinlik.katilim_kosulu = 'gecis_yapmis'
        and oyuncu_rolu <> 'kabileli'
    then
        if oyuncu_rolu <> 'oyun_arkadasi' then
            return 'oyun_arkadasi_gerekli';
        end if;
        if not exists (
            select 1 from public.bulusma_katilimlari bk
            where bk.kullanici_id = kimlik and bk.ilk_gecis_tamamlandi
        ) then
            return 'gecis_dogrulamasi_bekleniyor';
        end if;
    end if;
    select exists (select 1 from public.karakterler k where k.kullanici_id = kimlik and k.durum = 'tamamlandi') into onayli_persona;
    if (etkinlik.ruh_gecidi_planli or etkinlik.katilim_kosulu = 'ilk_gecis') and not onayli_persona
    then return 'persona_gerekli'; end if;
    return 'uygun';
end;
$function$;

CREATE OR REPLACE FUNCTION public.bulusma_kabul_uygunlugu(hedef uuid, oyuncu uuid, bagli_persona uuid)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
    etkinlik public.bulusmalar%rowtype;
    oyuncu_rolu text;
    persona_onayli boolean := false;
begin

    -- Cagiran fonksiyon bulusmayi kilitlemis olmali.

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
    for share;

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

        if oyuncu_rolu <> 'kabileli' and exists (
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
        for share;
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
        for share;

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
$function$;

CREATE OR REPLACE FUNCTION public.bulusma_kabul_uygunlugu_oku(hedef uuid, oyuncu uuid, bagli_persona uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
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

        if oyuncu_rolu <> 'kabileli' and exists (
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
$function$;
CREATE OR REPLACE FUNCTION public.bulusma_basvuru_degerlendir(hedef uuid, basvuru uuid, beklenen integer, yeni_durum text, gerekce text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    kimlik uuid := auth.uid();
    etkinlik public.bulusmalar%rowtype;
    kayit public.bulusma_katilimlari%rowtype;
    kabul_sayisi bigint;
    yeni_revizyon integer;
    kabul_uygunlugu text;
    oyuncu_rolu text;
    temiz_gerekce text := nullif(btrim(gerekce), '');
begin

    if current_setting('transaction_isolation') <> 'read committed' then
        raise exception using errcode = '0A000', message = 'read_committed_gerekli';
    end if;

    -- Parametre kontrolleri.

    if beklenen is null or beklenen < 1 then
        raise exception using
            errcode = '22023',
            message = 'gecersiz_revizyon';
    end if;

    if yeni_durum is null
        or yeni_durum not in (
            'kabul_edildi',
            'yedek',
            'reddedildi',
            'beklemede'
        )
    then
        raise exception using
            errcode = '22023',
            message = 'gecersiz_basvuru_durumu';
    end if;

    -- Atanmis Kabileli sorumlu veya admin. Buluşma ve profil kilidi mevcut helper ile.
    etkinlik := public.bulusma_gorev_yetkisi(hedef, true);

    IF yeni_durum = 'reddedildi' THEN
        IF temiz_gerekce IS NULL OR temiz_gerekce !~ '[^[:space:]]'
           OR char_length(temiz_gerekce) > 2000 THEN
            RAISE EXCEPTION USING errcode='22023', message='ret_gerekcesi_gerekli';
        END IF;
    ELSIF temiz_gerekce IS NOT NULL THEN
        RAISE EXCEPTION USING errcode='22023', message='ret_gerekcesi_yalnizca_ret';
    END IF;

    -- Ardindan ilgili basvuruyu kilitle.

    select bk.*
    into kayit
    from public.bulusma_katilimlari bk
    where bk.id = basvuru
    and bk.bulusma_id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'basvuru_bulunamadi';
    end if;

    -- Eski ekran korumasi.

    if kayit.revizyon <> beklenen then
        raise exception using
            errcode = 'PT409',
            message = 'revizyon_cakismasi';
    end if;

    -- Yalnizca baslamamis bulusmalar.

    if etkinlik.durum <> 'yayinlandi'
        or etkinlik.baslangic_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'degerlendirme_kapali';
    end if;

    -- Katilim gecmisi degistirilemez.

    if kayit.katilim_durumu <> 'bekleniyor'
        or kayit.ilk_gecis_tamamlandi
    then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_kaydi_kilitli';
    end if;

    -- Geri cekilen basvuru kesinlikle korunur; ret yeniden degerlendirilebilir.

    if kayit.basvuru_durumu not in (
        'beklemede',
        'kabul_edildi',
        'yedek',
        'reddedildi'
    ) then
        raise exception using
            errcode = 'PT409',
            message = 'basvuru_durumu_kilitli';
    end if;

    IF yeni_durum = 'beklemede' AND kayit.basvuru_durumu <> 'reddedildi' THEN
        RAISE EXCEPTION USING errcode='PT409', message='yeniden_degerlendirme_uygun_degil';
    END IF;

    -- Kabul aninda guncel uygunlugu dogrula.

    if yeni_durum = 'kabul_edildi' then

        kabul_uygunlugu :=
            public.bulusma_kabul_uygunlugu(
                hedef,
                kayit.kullanici_id,
                kayit.persona_id
            );

        if kabul_uygunlugu is distinct from 'uygun'
        then
            raise exception using
                errcode = 'PT409',
                message = kabul_uygunlugu;
        end if;

    end if;

    -- Degisiklik yoksa yeni revizyon olusturma.

    if kayit.basvuru_durumu = yeni_durum then
        return kayit.revizyon;
    end if;

    -- Kabul uygunlugu fonksiyonu oyuncu profilini kilitlemistir.
    IF yeni_durum = 'kabul_edildi' THEN
        SELECT p.rol::text INTO oyuncu_rolu FROM public.profiles p WHERE p.id=kayit.kullanici_id FOR SHARE;
    END IF;

    -- Kontenjan korumasi.

    if yeni_durum = 'kabul_edildi'
        and oyuncu_rolu IS DISTINCT FROM 'kabileli'
        and etkinlik.kapasite is not null
    then

        kabul_sayisi := public.bulusma_doluluk(hedef, kayit.kullanici_id);

        if kabul_sayisi >= etkinlik.kapasite then
            raise exception using
                errcode = 'PT409',
                message = 'kontenjan_dolu';
        end if;

    end if;

    -- Son zaman kontrolu.

    if etkinlik.baslangic_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'degerlendirme_kapali';
    end if;

    IF yeni_durum <> 'kabul_edildi' THEN
    -- Otomatik kaynak kaldirilir; manuel gorev ve kilitli hazirlik korunur.
    IF EXISTS (
        SELECT 1 FROM public.bulusma_kabilelileri g
        WHERE g.bulusma_id=hedef AND g.kullanici_id=kayit.kullanici_id
          AND g.otomatik_katilim AND NOT g.manuel_gorevlendirme
          AND (g.hazir_bulundu OR EXISTS (
              SELECT 1 FROM public.ruh_gecidi_oturumlari s
              WHERE s.bulusma_id=hedef AND kayit.kullanici_id=ANY(s.acan_kabileliler)
          ))
    ) THEN
        RAISE EXCEPTION USING errcode='PT409', message='gorev_kaydi_kilitli';
    END IF;
    DELETE FROM public.bulusma_kabilelileri g
    WHERE g.bulusma_id=hedef AND g.kullanici_id=kayit.kullanici_id
      AND g.otomatik_katilim AND NOT g.manuel_gorevlendirme;
    UPDATE public.bulusma_kabilelileri g
    SET otomatik_katilim=false,
        revizyon=nextval('public.bulusma_gorev_revizyon_seq'::regclass)
    WHERE g.bulusma_id=hedef AND g.kullanici_id=kayit.kullanici_id
      AND g.otomatik_katilim AND g.manuel_gorevlendirme;
    END IF;

    -- Degerlendirmeyi kaydet.

    update public.bulusma_katilimlari bk
    set
        basvuru_durumu = yeni_durum,
        otomatik_kabul = false,
        ret_gerekcesi = CASE WHEN yeni_durum='reddedildi' THEN temiz_gerekce ELSE NULL END,
        degerlendiren_id = kimlik,
        degerlendirme_at = clock_timestamp()
    where bk.id = kayit.id
    returning bk.revizyon into yeni_revizyon;

    INSERT INTO public.bulusma_basvuru_karar_gecmisi
        (bulusma_id, basvuru_id, islem_yapan_id, onceki_durum, yeni_durum,
         onceki_ret_gerekcesi, ret_gerekcesi, onceki_otomatik_kabul, onceki_revizyon, yeni_revizyon)
    VALUES (hedef, kayit.id, kimlik, kayit.basvuru_durumu, yeni_durum,
            kayit.ret_gerekcesi, CASE WHEN yeni_durum='reddedildi' THEN temiz_gerekce ELSE NULL END,
            kayit.otomatik_kabul, kayit.revizyon, yeni_revizyon);

    return yeni_revizyon;

end;
$function$;
CREATE OR REPLACE FUNCTION public.bulusma_basvuru_degerlendir(hedef uuid, basvuru uuid, beklenen integer, yeni_durum text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
    -- Eski arayuzle uyumluluk. Gerekcesiz ret yeni fonksiyon tarafindan reddedilir.
    RETURN public.bulusma_basvuru_degerlendir(hedef, basvuru, beklenen, yeni_durum, NULL::text);
END;
$function$;
CREATE FUNCTION public.bulusma_kendi_ret_gerekcesi(hedef uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
    SELECT k.ret_gerekcesi FROM public.bulusma_katilimlari k
    WHERE auth.uid() IS NOT NULL AND k.kullanici_id=auth.uid()
      AND k.bulusma_id=hedef AND k.basvuru_durumu='reddedildi';
$function$;
CREATE FUNCTION public.bulusma_basvuru_karar_gecmisi_oku(hedef uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
    PERFORM public.bulusma_gorev_yetkisi(hedef,false);
    RETURN coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.islem_at,g.id)
      FROM public.bulusma_basvuru_karar_gecmisi g WHERE g.bulusma_id=hedef),'[]'::jsonb);
END;
$function$;
REVOKE ALL ON FUNCTION public.bulusma_basvuru_degerlendir(uuid,uuid,integer,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bulusma_basvuru_degerlendir(uuid,uuid,integer,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.bulusma_kendi_ret_gerekcesi(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bulusma_kendi_ret_gerekcesi(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.bulusma_basvuru_karar_gecmisi_oku(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bulusma_basvuru_karar_gecmisi_oku(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
