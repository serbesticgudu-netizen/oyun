BEGIN;
ALTER TABLE public.bulusmalar DROP CONSTRAINT bulusma_kabile_kurali;
ALTER TABLE public.bulusmalar ADD CONSTRAINT bulusma_kabile_kurali
CHECK (tur <> 'kabile_meclisi' OR katilim_kosulu = 'kabileli');
COMMIT;
