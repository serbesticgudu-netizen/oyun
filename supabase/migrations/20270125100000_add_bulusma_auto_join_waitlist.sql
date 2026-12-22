BEGIN;
SET LOCAL lock_timeout = '5s';
-- Bakim penceresinde calistirin. Mevcut yazarlari bekletir.
LOCK TABLE public.bulusmalar, public.bulusma_katilimlari, public.bulusma_kabilelileri IN SHARE ROW EXCLUSIVE MODE;
DO $check$
BEGIN
    IF md5(btrim(replace((SELECT prosrc FROM pg_proc WHERE oid='public.bulusma_basvur(uuid)'::regprocedure), chr(13), ''), E' \n\t')) IS DISTINCT FROM 'ebd11f389037c4e090357bac7b263ec6' THEN
        RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: bulusma_basvur';
    END IF;
    IF md5(btrim(replace((SELECT prosrc FROM pg_proc WHERE oid='public.bulusma_basvuru_degerlendir(uuid,uuid,integer,text)'::regprocedure), chr(13), ''), E' \n\t')) IS DISTINCT FROM 'cdfa3be790ec55fe2a0afa5d3e1ce8c3' THEN
        RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: bulusma_basvuru_degerlendir';
    END IF;
    IF md5(btrim(replace((SELECT prosrc FROM pg_proc WHERE oid='public.bulusma_basvuru_geri_cek(uuid)'::regprocedure), chr(13), ''), E' \n\t')) IS DISTINCT FROM '897962883677c3f6860cdd96a4f136a5' THEN
        RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: bulusma_basvuru_geri_cek';
    END IF;
    IF md5(btrim(replace((SELECT prosrc FROM pg_proc WHERE oid='public.bulusma_kabileli_gorevlendir(uuid,uuid,integer,text)'::regprocedure), chr(13), ''), E' \n\t')) IS DISTINCT FROM '4866b3742b12f1566b10b5f950ba8956' THEN
        RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: bulusma_kabileli_gorevlendir';
    END IF;
    IF md5(btrim(replace((SELECT prosrc FROM pg_proc WHERE oid='public.bulusma_kabileli_gorevden_al(uuid,uuid,integer)'::regprocedure), chr(13), ''), E' \n\t')) IS DISTINCT FROM 'c80cfb824d875b557736984d1af896bb' THEN
        RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: bulusma_kabileli_gorevden_al';
    END IF;
    IF md5(btrim(replace((SELECT prosrc FROM pg_proc WHERE oid='public.bulusma_kapasite_guncelle(uuid,integer,integer)'::regprocedure), chr(13), ''), E' \n\t')) IS DISTINCT FROM '3d2eb879b549590f4f980e8098276f5d' THEN
        RAISE EXCEPTION 'Beklenmeyen fonksiyon surumu: bulusma_kapasite_guncelle';
    END IF;
END;
$check$;

DO $check$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='bulusma_katilimlari' AND column_name='otomatik_kabul')
 OR (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='bulusma_kabilelileri' AND column_name IN ('otomatik_katilim','manuel_gorevlendirme'))<>2
 OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.bulusma_kabilelileri'::regclass AND conname='bulusma_kabileli_kaynak_kontrolu')
 OR to_regprocedure('public.bulusma_yedek_basvur(uuid)') IS NOT NULL
 OR to_regprocedure('public.bulusma_kontenjan_ozeti()') IS NOT NULL
 THEN RAISE EXCEPTION 'Paket 1 veya beklenen API durumu uyusmuyor'; END IF;
 IF position('NEW.kapasite IS NOT DISTINCT FROM OLD.kapasite' in pg_get_functiondef('public.bulusma_kapasite_koru()'::regprocedure))=0
 THEN RAISE EXCEPTION 'Paket 2 bulunamadi'; END IF;
END;
$check$;

CREATE OR REPLACE FUNCTION public.bulusma_basvur(hedef uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    kimlik uuid := auth.uid();
    uygunluk text;
    oyuncu_rolu text;
    yeni_durum text;
    secilen_persona uuid;
    yeni_basvuru uuid;
    etkinlik public.bulusmalar%rowtype;
begin

    if kimlik is null then
        raise exception using
            errcode = '42501',
            message = 'oturum_gerekli';
    end if;

    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION USING errcode='0A000', message='read_committed_gerekli';
    END IF;

    -- Gorunurluk ve ilk uygunluk kontrolu.

    uygunluk :=
        public.bulusma_basvuru_uygunlugu(hedef);

    if uygunluk is distinct from 'uygun' then
        raise exception using
            errcode = 'PT409',
            message = uygunluk;
    end if;

    -- Bulusma bazinda islem kilidi.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'bulusma_erisim_disinda';
    end if;

    -- Hesap ve persona durumunu islem boyunca koru.

    select p.rol::text into oyuncu_rolu
    from public.profiles p
    where p.id = kimlik
    for share;

    if not found then
        raise exception using
            errcode = '42501',
            message = 'oturum_gerekli';
    end if;

    select k.id
    into secilen_persona
    from public.karakterler k
    where k.kullanici_id = kimlik
    and k.durum = 'tamamlandi'
    for share;

    -- Kilitler alindiktan sonra yeniden kontrol.

    uygunluk :=
        public.bulusma_basvuru_uygunlugu(hedef);

    if uygunluk is distinct from 'uygun' then
        raise exception using
            errcode = 'PT409',
            message = uygunluk;
    end if;

    -- Kilit beklerken basvuru suresi dolmus olabilir.

    if etkinlik.baslangic_at <= clock_timestamp()
        or etkinlik.basvuru_bitis_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'basvuru_kapali';
    end if;

    if (
        etkinlik.ruh_gecidi_planli
        or etkinlik.katilim_kosulu = 'ilk_gecis'
    )
        and secilen_persona is null
    then
        raise exception using
            errcode = 'PT409',
            message = 'persona_gerekli';
    end if;

    IF oyuncu_rolu = 'kabileli' THEN
        uygunluk := public.bulusma_kabul_uygunlugu(hedef, kimlik, secilen_persona);
        IF uygunluk IS DISTINCT FROM 'uygun' THEN
            RAISE EXCEPTION USING errcode='PT409', message=uygunluk;
        END IF;
        yeni_durum := 'kabul_edildi';
    ELSE
        IF etkinlik.kapasite IS NOT NULL AND public.bulusma_doluluk(hedef, kimlik) >= etkinlik.kapasite THEN
            RAISE EXCEPTION USING errcode='PT409', message='kontenjan_dolu';
        END IF;
        yeni_durum := 'beklemede';
    END IF;

    insert into public.bulusma_katilimlari (
        bulusma_id,
        kullanici_id,
        persona_id,
        basvuru_durumu,
        katilim_durumu,
        ilk_gecis_tamamlandi,
        basvuru_at,
        otomatik_kabul,
        degerlendirme_at
    )
    values (
        hedef,
        kimlik,
        secilen_persona,
        yeni_durum,
        'bekleniyor',
        false,
        clock_timestamp(),
        yeni_durum = 'kabul_edildi',
        CASE WHEN yeni_durum = 'kabul_edildi' THEN clock_timestamp() ELSE NULL END
    )
    on conflict (bulusma_id, kullanici_id)
    do nothing
    returning id into yeni_basvuru;

    if yeni_basvuru is null then
        raise exception using
            errcode = 'PT409',
            message = 'mevcut_basvuru';
    end if;

    IF yeni_durum = 'kabul_edildi' THEN
        INSERT INTO public.bulusma_kabilelileri AS g
            (bulusma_id, kullanici_id, otomatik_katilim, manuel_gorevlendirme)
        VALUES (hedef, kimlik, true, false)
        ON CONFLICT (bulusma_id, kullanici_id) DO UPDATE SET
            otomatik_katilim = true,
            revizyon = nextval('public.bulusma_gorev_revizyon_seq'::regclass)
        WHERE NOT g.otomatik_katilim;
    END IF;

    return yeni_basvuru;

end;
$function$;

CREATE OR REPLACE FUNCTION public.bulusma_basvuru_degerlendir(hedef uuid, basvuru uuid, beklenen integer, yeni_durum text)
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
begin

    -- Yonetici yetkisi.

    if kimlik is null
        or public.is_admin() is not true
    then
        raise exception using
            errcode = '42501',
            message = 'yonetici_yetkisi_gerekli';
    end if;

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
            'reddedildi'
        )
    then
        raise exception using
            errcode = '22023',
            message = 'gecersiz_basvuru_durumu';
    end if;

    -- Once bulusmayi kilitle.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'bulusma_bulunamadi';
    end if;

    -- Yonetici yetkisini kilit altinda dogrula.

    perform 1
    from public.profiles p
    where p.id = kimlik
    and p.is_admin is true
    for share;

    if not found then
        raise exception using
            errcode = '42501',
            message = 'yonetici_yetkisi_gerekli';
    end if;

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

    -- Nihai durumlar korunur.

    if kayit.basvuru_durumu not in (
        'beklemede',
        'kabul_edildi',
        'yedek'
    ) then
        raise exception using
            errcode = 'PT409',
            message = 'basvuru_durumu_kilitli';
    end if;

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
        degerlendiren_id = kimlik,
        degerlendirme_at = clock_timestamp()
    where bk.id = kayit.id
    returning bk.revizyon into yeni_revizyon;

    return yeni_revizyon;

end;
$function$;

CREATE OR REPLACE FUNCTION public.bulusma_basvuru_geri_cek(hedef uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    kimlik uuid := auth.uid();
    etkinlik public.bulusmalar%rowtype;
    basvuru public.bulusma_katilimlari%rowtype;
begin

    if kimlik is null then
        raise exception using
            errcode = '42501',
            message = 'oturum_gerekli';
    end if;

    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION USING errcode='0A000', message='read_committed_gerekli';
    END IF;

    -- Yalnizca kendi basvurusu uzerinde islem.

    if not exists (
        select 1
        from public.bulusma_katilimlari bk
        where bk.bulusma_id = hedef
        and bk.kullanici_id = kimlik
    ) then
        raise exception using
            errcode = 'P0002',
            message = 'basvuru_bulunamadi';
    end if;

    -- Ortak kilitleme sirasi: once bulusma.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'basvuru_bulunamadi';
    end if;

    -- Ardindan katilim kaydi.

    select bk.*
    into basvuru
    from public.bulusma_katilimlari bk
    where bk.bulusma_id = hedef
    and bk.kullanici_id = kimlik
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'basvuru_bulunamadi';
    end if;

    -- Tekrarlanan geri cekme guvenli.

    if basvuru.basvuru_durumu = 'geri_cekildi' then
        return true;
    end if;

    -- Yalnizca baslamamis bulusmalar.

    if etkinlik.durum <> 'yayinlandi'
        or etkinlik.baslangic_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'geri_cekme_kapali';
    end if;

    -- Katilim gecmisi korunur.

    if basvuru.katilim_durumu <> 'bekleniyor'
        or basvuru.ilk_gecis_tamamlandi
    then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_kaydi_kilitli';
    end if;

    if basvuru.basvuru_durumu not in (
        'beklemede',
        'kabul_edildi',
        'yedek'
    ) then
        raise exception using
            errcode = 'PT409',
            message = 'geri_cekme_uygun_degil';
    end if;

    -- Otomatik kaynak kaldirilir; manuel gorev ve kilitli hazirlik korunur.
    IF EXISTS (
        SELECT 1 FROM public.bulusma_kabilelileri g
        WHERE g.bulusma_id=hedef AND g.kullanici_id=kimlik
          AND g.otomatik_katilim AND NOT g.manuel_gorevlendirme
          AND (g.hazir_bulundu OR EXISTS (
              SELECT 1 FROM public.ruh_gecidi_oturumlari s
              WHERE s.bulusma_id=hedef AND kimlik=ANY(s.acan_kabileliler)
          ))
    ) THEN
        RAISE EXCEPTION USING errcode='PT409', message='gorev_kaydi_kilitli';
    END IF;
    DELETE FROM public.bulusma_kabilelileri g
    WHERE g.bulusma_id=hedef AND g.kullanici_id=kimlik
      AND g.otomatik_katilim AND NOT g.manuel_gorevlendirme;
    UPDATE public.bulusma_kabilelileri g
    SET otomatik_katilim=false,
        revizyon=nextval('public.bulusma_gorev_revizyon_seq'::regclass)
    WHERE g.bulusma_id=hedef AND g.kullanici_id=kimlik
      AND g.otomatik_katilim AND g.manuel_gorevlendirme;

    update public.bulusma_katilimlari
    set basvuru_durumu = 'geri_cekildi', otomatik_kabul = false
    where id = basvuru.id
    and kullanici_id = kimlik;

    return true;

end;
$function$;

CREATE OR REPLACE FUNCTION public.bulusma_kabileli_gorevlendir(hedef uuid, kisi uuid, beklenen integer, yeni_gorev text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    b public.bulusmalar%rowtype;
    g public.bulusma_kabilelileri%rowtype;
    mevcut boolean;
    sonuc integer;
    metin text := nullif(btrim(yeni_gorev),'');
begin
    b := public.bulusma_gorev_yetkisi(hedef,true);
    if kisi is null or beklenen is null or beklenen < 0 or char_length(metin) > 500 then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    if b.durum not in ('taslak','yayinlandi') or b.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'gorevlendirme_kapali';
    end if;
    perform 1 from public.profiles p where p.id = kisi and p.rol = 'kabileli' for share;
    if not found then
        raise exception using errcode = 'PT409', message = 'kabileli_gerekli';
    end if;
    select * into g from public.bulusma_kabilelileri x where x.bulusma_id = hedef and x.kullanici_id = kisi for update;
    mevcut := found;
    if (mevcut and g.revizyon <> beklenen) or (not mevcut and beklenen <> 0) then
        raise exception using errcode = 'PT409', message = 'revizyon_cakismasi';
    end if;
    if mevcut and g.manuel_gorevlendirme and g.gorev is not distinct from metin then return g.revizyon; end if;
    -- Kabileli gorevlendirmesinde kapasite ust siniri uygulanmaz.
    if b.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'gorevlendirme_kapali';
    end if;
    if mevcut then
        update public.bulusma_kabilelileri x set gorev = metin, manuel_gorevlendirme = true,
            gorevlendiren_id = auth.uid(), gorevlendirme_at = clock_timestamp(), revizyon = nextval('public.bulusma_gorev_revizyon_seq'::regclass)
        where x.bulusma_id = hedef and x.kullanici_id = kisi returning x.revizyon into sonuc;
    else
        insert into public.bulusma_kabilelileri(bulusma_id,kullanici_id,gorev,gorevlendiren_id,gorevlendirme_at)
        values(hedef,kisi,metin,auth.uid(),clock_timestamp()) returning revizyon into sonuc;
    end if;
    return sonuc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bulusma_kabileli_gorevden_al(hedef uuid, kisi uuid, beklenen integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    b public.bulusmalar%rowtype;
    g public.bulusma_kabilelileri%rowtype;
begin
    b := public.bulusma_gorev_yetkisi(hedef,true);
    if kisi is null or beklenen is null or beklenen < 1 then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    if b.durum not in ('taslak','yayinlandi') or b.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'gorevlendirme_kapali';
    end if;
    select * into g from public.bulusma_kabilelileri x where x.bulusma_id = hedef and x.kullanici_id = kisi for update;
    if not found or g.revizyon <> beklenen then
        raise exception using errcode = 'PT409', message = 'revizyon_cakismasi';
    end if;
    if g.hazir_bulundu or exists(select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id = hedef and kisi = any(s.acan_kabileliler)) then
        raise exception using errcode = 'PT409', message = 'gorev_kaydi_kilitli';
    end if;
    if b.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'gorevlendirme_kapali';
    end if;
    IF NOT g.manuel_gorevlendirme THEN
        RAISE EXCEPTION USING errcode='PT409', message='manuel_gorev_yok';
    END IF;
    IF g.otomatik_katilim THEN
        UPDATE public.bulusma_kabilelileri x
        SET manuel_gorevlendirme=false, gorev=NULL,
            gorevlendiren_id=NULL, gorevlendirme_at=NULL,
            revizyon=nextval('public.bulusma_gorev_revizyon_seq'::regclass)
        WHERE x.bulusma_id=hedef AND x.kullanici_id=kisi;
    ELSE
        DELETE FROM public.bulusma_kabilelileri x WHERE x.bulusma_id=hedef AND x.kullanici_id=kisi;
    END IF;
    return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bulusma_kapasite_guncelle(hedef uuid, beklenen integer, yeni_kapasite integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    kimlik uuid := auth.uid();
    etkinlik public.bulusmalar%rowtype;
    yeni_revizyon integer;
begin
    if kimlik is null or public.is_admin() is not true then
        raise exception using errcode = '42501', message = 'yonetici_yetkisi_gerekli';
    end if;
    if current_setting('transaction_isolation') <> 'read committed' then
        raise exception using errcode = '0A000', message = 'read_committed_gerekli';
    end if;
    if beklenen is null or beklenen < 1 or yeni_kapasite <= 0 then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    select b.* into etkinlik from public.bulusmalar b where b.id = hedef for update;
    if not found then
        raise exception using errcode = 'P0002', message = 'bulusma_bulunamadi';
    end if;
    perform 1 from public.profiles p where p.id = kimlik and p.is_admin is true for share;
    if not found then
        raise exception using errcode = '42501', message = 'yonetici_yetkisi_gerekli';
    end if;
    if etkinlik.revizyon <> beklenen then
        raise exception using errcode = 'PT409', message = 'revizyon_cakismasi';
    end if;
    if etkinlik.durum <> 'yayinlandi' or etkinlik.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'kapasite_duzenleme_kapali';
    end if;
    if etkinlik.kapasite is not distinct from yeni_kapasite then
        return etkinlik.revizyon;
    end if;
    if yeni_kapasite is not null and yeni_kapasite < public.bulusma_doluluk(hedef, null) then
        raise exception using errcode = 'PT409', message = 'kapasite_dolulugun_altinda';
    end if;
    if etkinlik.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'kapasite_duzenleme_kapali';
    end if;
    update public.bulusmalar b set kapasite = yeni_kapasite, revizyon = b.revizyon + 1, updated_at = clock_timestamp()
    where b.id = hedef returning b.revizyon into yeni_revizyon;
    return yeni_revizyon;
end;
$function$;
CREATE FUNCTION public.bulusma_yedek_basvur(hedef uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    kimlik uuid := auth.uid();
    uygunluk text;
    oyuncu_rolu text;
    yeni_durum text;
    secilen_persona uuid;
    yeni_basvuru uuid;
    etkinlik public.bulusmalar%rowtype;
begin

    if kimlik is null then
        raise exception using
            errcode = '42501',
            message = 'oturum_gerekli';
    end if;

    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION USING errcode='0A000', message='read_committed_gerekli';
    END IF;

    -- Gorunurluk ve ilk uygunluk kontrolu.

    uygunluk :=
        public.bulusma_basvuru_uygunlugu(hedef);

    if uygunluk is distinct from 'uygun' then
        raise exception using
            errcode = 'PT409',
            message = uygunluk;
    end if;

    -- Bulusma bazinda islem kilidi.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'P0002',
            message = 'bulusma_erisim_disinda';
    end if;

    -- Hesap ve persona durumunu islem boyunca koru.

    select p.rol::text into oyuncu_rolu
    from public.profiles p
    where p.id = kimlik
    for share;

    if not found then
        raise exception using
            errcode = '42501',
            message = 'oturum_gerekli';
    end if;

    select k.id
    into secilen_persona
    from public.karakterler k
    where k.kullanici_id = kimlik
    and k.durum = 'tamamlandi'
    for share;

    -- Kilitler alindiktan sonra yeniden kontrol.

    uygunluk :=
        public.bulusma_basvuru_uygunlugu(hedef);

    if uygunluk is distinct from 'uygun' then
        raise exception using
            errcode = 'PT409',
            message = uygunluk;
    end if;

    -- Kilit beklerken basvuru suresi dolmus olabilir.

    if etkinlik.baslangic_at <= clock_timestamp()
        or etkinlik.basvuru_bitis_at <= clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'basvuru_kapali';
    end if;

    if (
        etkinlik.ruh_gecidi_planli
        or etkinlik.katilim_kosulu = 'ilk_gecis'
    )
        and secilen_persona is null
    then
        raise exception using
            errcode = 'PT409',
            message = 'persona_gerekli';
    end if;

    IF oyuncu_rolu = 'kabileli' THEN
        RAISE EXCEPTION USING errcode='PT409', message='kabileli_katil_kullanmali';
    END IF;
    IF etkinlik.kapasite IS NULL OR public.bulusma_doluluk(hedef, kimlik) < etkinlik.kapasite THEN
        RAISE EXCEPTION USING errcode='PT409', message='kontenjan_musait';
    END IF;
    yeni_durum := 'yedek';

    insert into public.bulusma_katilimlari (
        bulusma_id,
        kullanici_id,
        persona_id,
        basvuru_durumu,
        katilim_durumu,
        ilk_gecis_tamamlandi,
        basvuru_at,
        otomatik_kabul,
        degerlendirme_at
    )
    values (
        hedef,
        kimlik,
        secilen_persona,
        yeni_durum,
        'bekleniyor',
        false,
        clock_timestamp(),
        yeni_durum = 'kabul_edildi',
        CASE WHEN yeni_durum = 'kabul_edildi' THEN clock_timestamp() ELSE NULL END
    )
    on conflict (bulusma_id, kullanici_id)
    do nothing
    returning id into yeni_basvuru;

    if yeni_basvuru is null then
        raise exception using
            errcode = 'PT409',
            message = 'mevcut_basvuru';
    end if;

    return yeni_basvuru;

end;
$function$;
CREATE FUNCTION public.bulusma_kontenjan_ozeti()
RETURNS TABLE(bulusma_id uuid, kapasite integer, doluluk bigint, kontenjan_dolu boolean, kendi_kabileli boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
    SELECT b.id, b.kapasite, d.sayi,
           COALESCE(d.sayi >= b.kapasite, false),
           EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.rol='kabileli')
    FROM public.bulusma_listele() b
    CROSS JOIN LATERAL (SELECT public.bulusma_doluluk(b.id,NULL::uuid) AS sayi) d;
$function$;
REVOKE ALL ON FUNCTION public.bulusma_yedek_basvur(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.bulusma_yedek_basvur(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.bulusma_kontenjan_ozeti() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.bulusma_kontenjan_ozeti() TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
