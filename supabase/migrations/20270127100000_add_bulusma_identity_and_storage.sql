-- E.3.1-A2 / additive migration. SQL Editor, postgres. Run whole file.
BEGIN;
SET LOCAL lock_timeout='5s';

-- A1 is a prerequisite; do not change existing functions or policies.
DO $guard$
BEGIN
 IF to_regprocedure('public.bulusma_basvuru_degerlendir(uuid,uuid,integer,text,text)') IS NULL
    OR to_regprocedure('public.bulusma_kendi_ret_gerekcesi(uuid)') IS NULL
    OR to_regclass('public.bulusma_basvuru_karar_gecmisi') IS NULL THEN
    RAISE EXCEPTION 'E.3.1-A prerequisite missing';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='Bulusmalar' AND public IS TRUE)
    OR NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='persona-portreleri' AND public IS FALSE) THEN
    RAISE EXCEPTION 'Unexpected Storage bucket configuration';
 END IF;
 IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
   AND (qual LIKE '%Bulusmalar%' OR with_check LIKE '%Bulusmalar%')) THEN
    RAISE EXCEPTION 'Unexpected existing Bulusmalar policy; inspect before applying';
 END IF;
END;
$guard$;

-- Dedicated internal schema, not a Data API schema.
CREATE SCHEMA theia_bulusma_private;
REVOKE ALL ON SCHEMA theia_bulusma_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA theia_bulusma_private TO anon, authenticated;

-- Same event visibility as public.bulusma_listele (including cancelled and past events).
CREATE FUNCTION theia_bulusma_private.gorunur(b public.bulusmalar)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO ''
AS $function$
 SELECT b.durum IN ('yayinlandi','gerceklesiyor','tamamlandi','iptal')
   AND (b.gizlilik_seviyesi='herkese_acik'
     OR (b.gizlilik_seviyesi='oyun_arkadasi' AND EXISTS (
       SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.rol IN ('oyun_arkadasi','kabileli')))
     OR (b.gizlilik_seviyesi='kabileli' AND EXISTS (
       SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.rol='kabileli')))
$function$;

CREATE FUNCTION theia_bulusma_private.yonetebilir(b public.bulusmalar)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO ''
AS $function$
 SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid()
   AND (p.is_admin IS TRUE OR (p.rol='kabileli' AND b.sorumlu_id=p.id)))
$function$;

CREATE FUNCTION theia_bulusma_private.katilimcilari_gorebilir(b public.bulusmalar)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO ''
AS $function$
 SELECT theia_bulusma_private.yonetebilir(b)
 OR (theia_bulusma_private.gorunur(b) AND EXISTS (
   SELECT 1 FROM public.bulusma_katilimlari k WHERE k.bulusma_id=b.id
      AND k.kullanici_id=auth.uid() AND k.basvuru_durumu='kabul_edildi'))
$function$;

-- A single approved persona per account is enforced by the existing unique constraint.
-- A bound application persona is never silently replaced by another persona.
-- Public output never includes account UUID, e-mail, phone, or other private profile fields.
CREATE FUNCTION theia_bulusma_private.kimlik(kisi uuid, bagli uuid, bagli_zorunlu boolean, yonetim boolean)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $function$
 SELECT jsonb_build_object(
   'persona_id', c.id,
   'persona_adi', c.karakter_adi,
   'kimlik_portresi_url', CASE WHEN c.kimlik_portresi_url ~
       '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(png|webp)$'
      AND split_part(c.kimlik_portresi_url,'/',1)=c.id::text THEN c.kimlik_portresi_url ELSE NULL END
 ) || CASE WHEN yonetim THEN jsonb_build_object('kullanici_id',kisi) ELSE '{}'::jsonb END
 FROM (SELECT 1) seed
 LEFT JOIN LATERAL (
   SELECT k.id,k.karakter_adi,k.kimlik_portresi_url
   FROM public.karakterler k WHERE k.kullanici_id=kisi AND k.durum='tamamlandi'
     AND (NOT bagli_zorunlu OR k.id=bagli)
   ORDER BY k.created_at DESC NULLS LAST,k.id LIMIT 1
 ) c ON true
$function$;

-- Storage RLS helper: only identity portrait originals and their exact display/avatar
-- derivatives; no new access to full-body or portal portraits. Uses current auth.uid().
-- Existing persona visibility policies remain unchanged.
CREATE FUNCTION theia_bulusma_private.portre_izinli(nesne text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 SELECT EXISTS (
   SELECT 1 FROM public.karakterler c
   WHERE c.durum='tamamlandi'
     AND c.kimlik_portresi_url ~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(png|webp)$'
     AND split_part(c.kimlik_portresi_url,'/',1)=c.id::text
     AND nesne IN (c.kimlik_portresi_url,
       c.kimlik_portresi_url||'.v1-display.webp',c.kimlik_portresi_url||'.v1-avatar.webp')
     AND EXISTS (
       SELECT 1 FROM public.bulusmalar b
       WHERE (
         (theia_bulusma_private.gorunur(b) OR theia_bulusma_private.yonetebilir(b))
         AND (b.sorumlu_id=c.kullanici_id OR EXISTS (
           SELECT 1 FROM public.bulusma_kabilelileri g
           WHERE g.bulusma_id=b.id AND g.kullanici_id=c.kullanici_id AND g.manuel_gorevlendirme))
       ) OR (
         theia_bulusma_private.katilimcilari_gorebilir(b)
         AND EXISTS (SELECT 1 FROM public.bulusma_katilimlari k
           WHERE k.bulusma_id=b.id AND k.kullanici_id=c.kullanici_id AND k.persona_id=c.id
              AND k.basvuru_durumu='kabul_edildi')
       ) OR (
         theia_bulusma_private.yonetebilir(b)
         AND (EXISTS (SELECT 1 FROM public.bulusma_kabilelileri g
                WHERE g.bulusma_id=b.id AND g.kullanici_id=c.kullanici_id)
              OR EXISTS (SELECT 1 FROM public.bulusma_katilimlari k
                WHERE k.bulusma_id=b.id AND k.kullanici_id=c.kullanici_id AND k.persona_id=c.id))
       )
     )
 )
$function$;

-- Admin gallery: only unique new files, no overwrite, update or delete.
-- The bucket is already public. This does not make private portraits public.
CREATE FUNCTION theia_bulusma_private.gorsel_yukleme_izinli(nesne text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.is_admin IS TRUE)
 AND coalesce(nesne ~ '^uploads/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(jpg|jpeg|png|webp)$',false)
$function$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA theia_bulusma_private FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION theia_bulusma_private.portre_izinli(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION theia_bulusma_private.gorsel_yukleme_izinli(text) TO authenticated;

CREATE POLICY "theia_e31a2_event_identity_portraits" ON storage.objects
 FOR SELECT TO anon, authenticated
 USING (bucket_id='persona-portreleri' AND theia_bulusma_private.portre_izinli(name));
CREATE POLICY "theia_e31a2_admin_event_gallery" ON storage.objects
 FOR SELECT TO authenticated USING (bucket_id='Bulusmalar' AND (SELECT public.is_admin()) IS TRUE);
CREATE POLICY "theia_e31a2_admin_event_upload" ON storage.objects
 FOR INSERT TO authenticated
 WITH CHECK (bucket_id='Bulusmalar' AND theia_bulusma_private.gorsel_yukleme_izinli(name));

-- Admin dropdown. Preserve eligibility: admin OR tribe member.
CREATE FUNCTION public.bulusma_sorumlu_adaylari()
RETURNS TABLE(kullanici_id uuid, rol text, is_admin boolean, persona_id uuid, persona_adi text, kimlik_portresi_url text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
 IF auth.uid() IS NULL OR public.is_admin() IS NOT TRUE THEN
   RAISE EXCEPTION USING errcode='42501',message='yonetici_yetkisi_gerekli';
 END IF;
 RETURN QUERY
 SELECT p.id,p.rol::text,p.is_admin,(x.kimlik->>'persona_id')::uuid,
        x.kimlik->>'persona_adi',x.kimlik->>'kimlik_portresi_url'
 FROM public.profiles p
 CROSS JOIN LATERAL (SELECT theia_bulusma_private.kimlik(p.id,NULL,false,true) AS kimlik) x
 WHERE p.is_admin IS TRUE OR p.rol='kabileli'
 ORDER BY x.kimlik->>'persona_adi' NULLS LAST,p.id;
END;
$function$;

-- Detail, public and authorized management. Unauthorized event => NULL.
-- Manual staff only in public 'gorevliler'. Auto-only tribe members remain participants.
-- Participation means accepted application (not pending, reserve, rejected, withdrawn).
CREATE FUNCTION public.bulusma_kisiler(hedef uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE b public.bulusmalar%rowtype; yonetim boolean; katilim_izin boolean;
BEGIN
 SELECT * INTO b FROM public.bulusmalar x WHERE x.id=hedef;
 IF NOT FOUND THEN RETURN NULL; END IF;
 yonetim := theia_bulusma_private.yonetebilir(b);
 IF NOT yonetim AND NOT theia_bulusma_private.gorunur(b) THEN RETURN NULL; END IF;
 katilim_izin := theia_bulusma_private.katilimcilari_gorebilir(b);
 RETURN jsonb_build_object(
   'sorumlu', CASE WHEN b.sorumlu_id IS NOT NULL THEN
       theia_bulusma_private.kimlik(b.sorumlu_id,NULL,false,yonetim) ELSE NULL END,
   'gorevliler', coalesce((SELECT jsonb_agg(theia_bulusma_private.kimlik(g.kullanici_id,NULL,false,yonetim)
       ORDER BY g.kullanici_id)
       FROM public.bulusma_kabilelileri g WHERE g.bulusma_id=b.id AND g.manuel_gorevlendirme),'[]'::jsonb),
   'katilimcilari_gorebilir',katilim_izin,
   'katilimcilar',CASE WHEN katilim_izin THEN coalesce((SELECT jsonb_agg(
      theia_bulusma_private.kimlik(k.kullanici_id,k.persona_id,true,yonetim)
      ORDER BY k.basvuru_at,k.id)
      FROM public.bulusma_katilimlari k WHERE k.bulusma_id=b.id AND k.basvuru_durumu='kabul_edildi'),'[]'::jsonb)
      ELSE '[]'::jsonb END
 ) || CASE WHEN yonetim THEN jsonb_build_object(
   'yonetim_gorevlileri',coalesce((SELECT jsonb_agg(
      theia_bulusma_private.kimlik(g.kullanici_id,NULL,false,true) ORDER BY g.kullanici_id)
      FROM public.bulusma_kabilelileri g WHERE g.bulusma_id=b.id),'[]'::jsonb),
   'yonetim_basvurulari',coalesce((SELECT jsonb_agg(
      theia_bulusma_private.kimlik(k.kullanici_id,k.persona_id,true,true)
      || jsonb_build_object('basvuru_id',k.id) ORDER BY k.basvuru_at,k.id)
      FROM public.bulusma_katilimlari k WHERE k.bulusma_id=b.id),'[]'::jsonb)
 ) ELSE '{}'::jsonb END;
END;
$function$;

-- Batch list card people, only events actually managed by caller. No participants.
CREATE FUNCTION public.bulusma_yonetim_kisi_ozetleri()
RETURNS TABLE(bulusma_id uuid,sorumlu jsonb,gorevliler jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 SELECT b.id,
    CASE WHEN b.sorumlu_id IS NOT NULL THEN theia_bulusma_private.kimlik(b.sorumlu_id,NULL,false,true) ELSE NULL END,
    coalesce((SELECT jsonb_agg(theia_bulusma_private.kimlik(g.kullanici_id,NULL,false,true) ORDER BY g.kullanici_id)
       FROM public.bulusma_kabilelileri g WHERE g.bulusma_id=b.id AND g.manuel_gorevlendirme),'[]'::jsonb)
 FROM public.bulusmalar b WHERE theia_bulusma_private.yonetebilir(b)
 ORDER BY b.baslangic_at DESC,b.id
$function$;

REVOKE ALL ON FUNCTION public.bulusma_sorumlu_adaylari() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bulusma_kisiler(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bulusma_yonetim_kisi_ozetleri() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bulusma_sorumlu_adaylari() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bulusma_kisiler(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bulusma_yonetim_kisi_ozetleri() TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
