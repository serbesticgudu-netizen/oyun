-- THEIA E.3.1-A3 / 20270128100000_add_bulusma_reapplication.sql
-- Supabase SQL Editor: run the entire file once. A1/A2 are prerequisites.
begin;
set local lock_timeout = '10s';
set local statement_timeout = '90s';
do $a3_preflight$
begin
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvuru_uygunlugu(uuid)')), E'\r\n', E'\n')) is distinct from '8039a6d6386a91c49b23490059e371b3' then
        raise exception 'A3: Beklenmeyen fonksiyon surumu: bulusma_basvuru_uygunlugu(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvur(uuid)')), E'\r\n', E'\n')) is distinct from 'b53ab48f01d32cf743d972407d3b9d6c' then
        raise exception 'A3: Beklenmeyen fonksiyon surumu: bulusma_basvur(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_yedek_basvur(uuid)')), E'\r\n', E'\n')) is distinct from '83e7f04f70762d3170e040b5fac42318' then
        raise exception 'A3: Beklenmeyen fonksiyon surumu: bulusma_yedek_basvur(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvuru_geri_cek(uuid)')), E'\r\n', E'\n')) is distinct from 'fa0edee5640e6fd14cff57b8f43539a7' then
        raise exception 'A3: Beklenmeyen fonksiyon surumu: bulusma_basvuru_geri_cek(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvuru_degerlendir(uuid,uuid,integer,text,text)')), E'\r\n', E'\n')) is distinct from '5c3832821c379038b31694d22e6f5f15' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_basvuru_degerlendir(uuid,uuid,integer,text,text)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvuru_degerlendir(uuid,uuid,integer,text)')), E'\r\n', E'\n')) is distinct from 'f792f3b53960c6cec15820757a5c3ebf' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_basvuru_degerlendir(uuid,uuid,integer,text)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvuru_karar_gecmisi_oku(uuid)')), E'\r\n', E'\n')) is distinct from '52182dc7648204d77c5216228a1091e1' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_basvuru_karar_gecmisi_oku(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_kabul_uygunlugu(uuid,uuid,uuid)')), E'\r\n', E'\n')) is distinct from '09a2ab4ff13b7393c4fb8c69dd76b465' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_kabul_uygunlugu(uuid,uuid,uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_doluluk(uuid,uuid)')), E'\r\n', E'\n')) is distinct from 'eb4a41718cb800e493c8da32ac5e0b2a' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_doluluk(uuid,uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_kontenjan_ozeti()')), E'\r\n', E'\n')) is distinct from 'a69f5d177586665384bd89f3cba25c35' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_kontenjan_ozeti()';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_listele()')), E'\r\n', E'\n')) is distinct from '074993cd73393f791bff29cc3fcb7afa' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_listele()';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_detay(uuid)')), E'\r\n', E'\n')) is distinct from '4efff8953e06fac1ff25670886316f14' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_detay(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_katilim_revizyon_artir()')), E'\r\n', E'\n')) is distinct from '4206f9c8a356bd3c72222333e266bbd6' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_katilim_revizyon_artir()';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_gorev_yetkisi(uuid,boolean)')), E'\r\n', E'\n')) is distinct from 'c1e72624c16e6e248917f32c9516d5bd' then
        raise exception 'A3: Bagimli fonksiyon farkli: bulusma_gorev_yetkisi(uuid,boolean)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.ilk_gecis_denetim_tutarliligi()')), E'\r\n', E'\n')) is distinct from 'af7bea9fc3ed25bb651a3b1868c87897' then
        raise exception 'A3: Bagimli fonksiyon farkli: ilk_gecis_denetim_tutarliligi()';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_kisiler(uuid)')), E'\r\n', E'\n')) is distinct from '902d1c0acd45b80d4d3a1bcfa06045ab' then raise exception 'A3: Bagimli fonksiyon farkli: bulusma_kisiler(uuid)'; end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_kendi_ret_gerekcesi(uuid)')), E'\r\n', E'\n')) is distinct from '40bb4a77bc0a6a340915b162d0718ade' then raise exception 'A3: Bagimli fonksiyon farkli: bulusma_kendi_ret_gerekcesi(uuid)'; end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.ilk_gecis_dogrula(uuid,uuid,uuid,integer)')), E'\r\n', E'\n')) is distinct from 'c428645f833d677c7ecb264fcbbe6bc8' then raise exception 'A3: Bagimli fonksiyon farkli: ilk_gecis_dogrula(uuid,uuid,uuid,integer)'; end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.ilk_gecis_iptal_et(uuid,uuid,integer,text)')), E'\r\n', E'\n')) is distinct from 'f2fc57095025ac95197e8ab5b2ed7ced' then raise exception 'A3: Bagimli fonksiyon farkli: ilk_gecis_iptal_et(uuid,uuid,integer,text)'; end if;
    if (select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.bulusma_basvuru_karar_gecmisi'::regclass and conname='bulusma_basvuru_karar_gecmisi_onceki_durum_check') is distinct from 'CHECK ((onceki_durum = ANY (ARRAY[''beklemede''::text, ''kabul_edildi''::text, ''yedek''::text, ''reddedildi''::text])))' then
        raise exception 'A3: Beklenmeyen kisit: bulusma_basvuru_karar_gecmisi_onceki_durum_check';
    end if;
    if (select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.bulusma_basvuru_karar_gecmisi'::regclass and conname='bulusma_basvuru_karar_gecmisi_yeni_durum_check') is distinct from 'CHECK ((yeni_durum = ANY (ARRAY[''beklemede''::text, ''kabul_edildi''::text, ''yedek''::text, ''reddedildi''::text])))' then
        raise exception 'A3: Beklenmeyen kisit: bulusma_basvuru_karar_gecmisi_yeni_durum_check';
    end if;
    if not (select relrowsecurity from pg_class where oid='public.bulusma_basvuru_karar_gecmisi'::regclass)
        or has_table_privilege('authenticated','public.bulusma_basvuru_karar_gecmisi','SELECT,INSERT,UPDATE,DELETE')
        or has_table_privilege('anon','public.bulusma_basvuru_karar_gecmisi','SELECT,INSERT,UPDATE,DELETE') then
        raise exception 'A3: Karar gecmisi erisim guvenligi beklenenden farkli';
    end if;
    if has_function_privilege('authenticated','public.bulusma_basvuru_uygunlugu(uuid)','EXECUTE')
        or has_function_privilege('anon','public.bulusma_basvuru_uygunlugu(uuid)','EXECUTE') then
        raise exception 'A3: Dahili uygunluk fonksiyonu istemciye acik';
    end if;
    if exists (select 1 from (values ('bulusma_basvur(uuid)'),('bulusma_yedek_basvur(uuid)'),('bulusma_basvuru_geri_cek(uuid)')) v(sig)
        where not has_function_privilege('authenticated','public.'||v.sig,'EXECUTE')
           or has_function_privilege('anon','public.'||v.sig,'EXECUTE')) then
        raise exception 'A3: Basvuru RPC izinleri beklenenden farkli';
    end if;
end;
$a3_preflight$;

-- Expand only the decision history; all prior decisions remain intact.
ALTER TABLE public.bulusma_basvuru_karar_gecmisi
    DROP CONSTRAINT bulusma_basvuru_karar_gecmisi_onceki_durum_check,
    DROP CONSTRAINT bulusma_basvuru_karar_gecmisi_yeni_durum_check,
    ADD CONSTRAINT bulusma_basvuru_karar_gecmisi_onceki_durum_check CHECK (onceki_durum IN ('beklemede','kabul_edildi','yedek','reddedildi','geri_cekildi')),
    ADD CONSTRAINT bulusma_basvuru_karar_gecmisi_yeni_durum_check CHECK (yeni_durum IN ('beklemede','kabul_edildi','yedek','reddedildi','geri_cekildi')),
    ADD COLUMN onceki_basvuru_at timestamptz,
    ADD COLUMN yeni_basvuru_at timestamptz,
    ADD COLUMN onceki_degerlendiren_id uuid,
    ADD COLUMN onceki_degerlendirme_at timestamptz,
    ADD COLUMN onceki_persona_id uuid,
    ADD CONSTRAINT bulusma_a3_gecmis_gecis_check CHECK (
        (onceki_durum <> 'geri_cekildi' and yeni_durum <> 'geri_cekildi')
        or (onceki_durum = 'geri_cekildi' and yeni_durum in ('beklemede','kabul_edildi','yedek')
            and onceki_basvuru_at is not null and yeni_basvuru_at is not null
            and yeni_basvuru_at >= onceki_basvuru_at)
        or (yeni_durum = 'geri_cekildi' and onceki_durum in ('beklemede','kabul_edildi','yedek')
            and onceki_basvuru_at is not null and yeni_basvuru_at is not null and yeni_basvuru_at = onceki_basvuru_at)
    );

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
    -- A3: Sadece geri cekilen, katilim sonucu verilmemis kayit yeniden acilabilir.
    if exists (
        select 1 from public.bulusma_katilimlari bk
        where bk.bulusma_id = hedef and bk.kullanici_id = kimlik
          and not (bk.basvuru_durumu = 'geri_cekildi'
                   and bk.katilim_durumu = 'bekleniyor'
                   and not bk.ilk_gecis_tamamlandi)
    ) then return 'mevcut_basvuru'; end if;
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
$function$
;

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
    onceki_kayit public.bulusma_katilimlari%rowtype;
    yeni_revizyon integer;
    yeni_basvuru_at timestamptz;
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

    -- A3: Bulusma ve profil kilitlerinden sonra mevcut kendi kaydini kilitle.
    select bk.* into onceki_kayit
    from public.bulusma_katilimlari bk
    where bk.bulusma_id = hedef and bk.kullanici_id = kimlik
    for update;

    if found and not (onceki_kayit.basvuru_durumu = 'geri_cekildi'
        and onceki_kayit.katilim_durumu = 'bekleniyor'
        and not onceki_kayit.ilk_gecis_tamamlandi) then
        raise exception using errcode='PT409', message='mevcut_basvuru';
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

    -- A3: Yeniden basvuru yeni zaman alir; kayit UUID ve gecmis korunur.
    yeni_basvuru_at := clock_timestamp();
    if etkinlik.baslangic_at <= yeni_basvuru_at
        or etkinlik.basvuru_bitis_at <= yeni_basvuru_at then
        raise exception using errcode='PT409', message='basvuru_kapali';
    end if;

    if onceki_kayit.id is not null then
        update public.bulusma_katilimlari bk
        set persona_id = secilen_persona,
            basvuru_durumu = yeni_durum,
            basvuru_at = yeni_basvuru_at,
            degerlendiren_id = null,
            degerlendirme_at = case when yeni_durum = 'kabul_edildi' then yeni_basvuru_at else null end,
            ret_gerekcesi = null,
            otomatik_kabul = (yeni_durum = 'kabul_edildi')
        where bk.id = onceki_kayit.id
          and bk.bulusma_id = hedef and bk.kullanici_id = kimlik
          and bk.basvuru_durumu = 'geri_cekildi'
          and bk.katilim_durumu = 'bekleniyor'
          and not bk.ilk_gecis_tamamlandi
        returning bk.id, bk.revizyon into yeni_basvuru, yeni_revizyon;

        if yeni_basvuru is null then
            raise exception using errcode='PT409', message='mevcut_basvuru';
        end if;

        insert into public.bulusma_basvuru_karar_gecmisi
            (bulusma_id, basvuru_id, islem_yapan_id, onceki_durum, yeni_durum,
         onceki_ret_gerekcesi, ret_gerekcesi, onceki_otomatik_kabul,
         onceki_revizyon, yeni_revizyon, onceki_basvuru_at, yeni_basvuru_at,
         onceki_degerlendiren_id, onceki_degerlendirme_at, onceki_persona_id)
        values (hedef, yeni_basvuru, kimlik, onceki_kayit.basvuru_durumu, yeni_durum,
            onceki_kayit.ret_gerekcesi, null, onceki_kayit.otomatik_kabul,
            onceki_kayit.revizyon, yeni_revizyon, onceki_kayit.basvuru_at, yeni_basvuru_at,
            onceki_kayit.degerlendiren_id, onceki_kayit.degerlendirme_at, onceki_kayit.persona_id);
    else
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
            yeni_basvuru_at,
            yeni_durum = 'kabul_edildi',
            CASE WHEN yeni_durum = 'kabul_edildi' THEN yeni_basvuru_at ELSE NULL END
        )
        on conflict (bulusma_id, kullanici_id)
        do nothing
        returning id into yeni_basvuru;
    end if;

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
$function$
;

CREATE OR REPLACE FUNCTION public.bulusma_yedek_basvur(hedef uuid)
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
    onceki_kayit public.bulusma_katilimlari%rowtype;
    yeni_revizyon integer;
    yeni_basvuru_at timestamptz;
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

    -- A3: Bulusma ve profil kilitlerinden sonra mevcut kendi kaydini kilitle.
    select bk.* into onceki_kayit
    from public.bulusma_katilimlari bk
    where bk.bulusma_id = hedef and bk.kullanici_id = kimlik
    for update;

    if found and not (onceki_kayit.basvuru_durumu = 'geri_cekildi'
        and onceki_kayit.katilim_durumu = 'bekleniyor'
        and not onceki_kayit.ilk_gecis_tamamlandi) then
        raise exception using errcode='PT409', message='mevcut_basvuru';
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

    -- A3: Yeniden basvuru yeni zaman alir; kayit UUID ve gecmis korunur.
    yeni_basvuru_at := clock_timestamp();
    if etkinlik.baslangic_at <= yeni_basvuru_at
        or etkinlik.basvuru_bitis_at <= yeni_basvuru_at then
        raise exception using errcode='PT409', message='basvuru_kapali';
    end if;

    if onceki_kayit.id is not null then
        update public.bulusma_katilimlari bk
        set persona_id = secilen_persona,
            basvuru_durumu = yeni_durum,
            basvuru_at = yeni_basvuru_at,
            degerlendiren_id = null,
            degerlendirme_at = case when yeni_durum = 'kabul_edildi' then yeni_basvuru_at else null end,
            ret_gerekcesi = null,
            otomatik_kabul = (yeni_durum = 'kabul_edildi')
        where bk.id = onceki_kayit.id
          and bk.bulusma_id = hedef and bk.kullanici_id = kimlik
          and bk.basvuru_durumu = 'geri_cekildi'
          and bk.katilim_durumu = 'bekleniyor'
          and not bk.ilk_gecis_tamamlandi
        returning bk.id, bk.revizyon into yeni_basvuru, yeni_revizyon;

        if yeni_basvuru is null then
            raise exception using errcode='PT409', message='mevcut_basvuru';
        end if;

        insert into public.bulusma_basvuru_karar_gecmisi
            (bulusma_id, basvuru_id, islem_yapan_id, onceki_durum, yeni_durum,
         onceki_ret_gerekcesi, ret_gerekcesi, onceki_otomatik_kabul,
         onceki_revizyon, yeni_revizyon, onceki_basvuru_at, yeni_basvuru_at,
         onceki_degerlendiren_id, onceki_degerlendirme_at, onceki_persona_id)
        values (hedef, yeni_basvuru, kimlik, onceki_kayit.basvuru_durumu, yeni_durum,
            onceki_kayit.ret_gerekcesi, null, onceki_kayit.otomatik_kabul,
            onceki_kayit.revizyon, yeni_revizyon, onceki_kayit.basvuru_at, yeni_basvuru_at,
            onceki_kayit.degerlendiren_id, onceki_kayit.degerlendirme_at, onceki_kayit.persona_id);
    else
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
            yeni_basvuru_at,
            yeni_durum = 'kabul_edildi',
            CASE WHEN yeni_durum = 'kabul_edildi' THEN yeni_basvuru_at ELSE NULL END
        )
        on conflict (bulusma_id, kullanici_id)
        do nothing
        returning id into yeni_basvuru;
    end if;

    if yeni_basvuru is null then
        raise exception using
            errcode = 'PT409',
            message = 'mevcut_basvuru';
    end if;

    return yeni_basvuru;

end;
$function$
;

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
    yeni_revizyon integer;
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
    and kullanici_id = kimlik
    returning revizyon into yeni_revizyon;

    -- A3: Geri cekme karari da ayni, yoneticiye ozel gecmise eklenir.
    insert into public.bulusma_basvuru_karar_gecmisi
        (bulusma_id, basvuru_id, islem_yapan_id, onceki_durum, yeni_durum,
         onceki_ret_gerekcesi, ret_gerekcesi, onceki_otomatik_kabul,
         onceki_revizyon, yeni_revizyon, onceki_basvuru_at, yeni_basvuru_at,
         onceki_degerlendiren_id, onceki_degerlendirme_at, onceki_persona_id)
    values (hedef, basvuru.id, kimlik, basvuru.basvuru_durumu, 'geri_cekildi',
        basvuru.ret_gerekcesi, null, basvuru.otomatik_kabul,
        basvuru.revizyon, yeni_revizyon, basvuru.basvuru_at, basvuru.basvuru_at,
        basvuru.degerlendiren_id, basvuru.degerlendirme_at, basvuru.persona_id);

    return true;

end;
$function$
;

-- CREATE OR REPLACE preserves owners/grants. Check them and exact deployed bodies.
do $a3_postflight$
begin
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvuru_uygunlugu(uuid)')), E'\r\n', E'\n')) is distinct from 'a8536755a2b63a182f7e82d6c78ad3d1' then
        raise exception 'A3: Beklenmeyen fonksiyon surumu: bulusma_basvuru_uygunlugu(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvur(uuid)')), E'\r\n', E'\n')) is distinct from '01b4a8dee105b2f5c0d1e94eca67fc79' then
        raise exception 'A3: Beklenmeyen fonksiyon surumu: bulusma_basvur(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_yedek_basvur(uuid)')), E'\r\n', E'\n')) is distinct from '3f654165f0bdb6158a956df2953d93ae' then
        raise exception 'A3: Beklenmeyen fonksiyon surumu: bulusma_yedek_basvur(uuid)';
    end if;
    if md5(replace((select prosrc from pg_proc where oid=to_regprocedure('public.bulusma_basvuru_geri_cek(uuid)')), E'\r\n', E'\n')) is distinct from '69c965571243beec4128e655ed30c934' then
        raise exception 'A3: Beklenmeyen fonksiyon surumu: bulusma_basvuru_geri_cek(uuid)';
    end if;
    if not (select relrowsecurity from pg_class where oid='public.bulusma_basvuru_karar_gecmisi'::regclass)
        or has_table_privilege('authenticated','public.bulusma_basvuru_karar_gecmisi','SELECT,INSERT,UPDATE,DELETE')
        or has_table_privilege('anon','public.bulusma_basvuru_karar_gecmisi','SELECT,INSERT,UPDATE,DELETE') then
        raise exception 'A3: Karar gecmisi erisim guvenligi beklenenden farkli';
    end if;
    if has_function_privilege('authenticated','public.bulusma_basvuru_uygunlugu(uuid)','EXECUTE')
        or has_function_privilege('anon','public.bulusma_basvuru_uygunlugu(uuid)','EXECUTE') then
        raise exception 'A3: Dahili uygunluk fonksiyonu istemciye acik';
    end if;
    if exists (select 1 from (values ('bulusma_basvur(uuid)'),('bulusma_yedek_basvur(uuid)'),('bulusma_basvuru_geri_cek(uuid)')) v(sig)
        where not has_function_privilege('authenticated','public.'||v.sig,'EXECUTE')
           or has_function_privilege('anon','public.'||v.sig,'EXECUTE')) then
        raise exception 'A3: Basvuru RPC izinleri beklenenden farkli';
    end if;
end;
$a3_postflight$;
notify pgrst, 'reload schema';
commit;
