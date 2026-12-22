BEGIN;
CREATE OR REPLACE FUNCTION public.bulusma_kapasite_koru()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $function$
BEGIN
 IF current_setting('transaction_isolation') <> 'read committed' THEN
  RAISE EXCEPTION USING errcode='0A000',message='read_committed_gerekli';
 END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.kapasite IS NOT DISTINCT FROM OLD.kapasite THEN RETURN NEW; END IF;
 END IF;
 IF NEW.kapasite IS NOT NULL AND NEW.kapasite < public.bulusma_doluluk(NEW.id,NULL) THEN
  RAISE EXCEPTION USING errcode='PT409',message='kapasite_dolulugun_altinda';
 END IF;
 RETURN NEW;
END;
$function$;
COMMIT;
