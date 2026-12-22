BEGIN;
ALTER TABLE public.bulusma_kabilelileri
 ADD COLUMN otomatik_katilim boolean NOT NULL DEFAULT false,
 ADD COLUMN manuel_gorevlendirme boolean NOT NULL DEFAULT true;
ALTER TABLE public.bulusma_kabilelileri ADD CONSTRAINT bulusma_kabileli_kaynak_kontrolu CHECK (otomatik_katilim OR manuel_gorevlendirme);
ALTER TABLE public.bulusma_katilimlari ADD COLUMN otomatik_kabul boolean NOT NULL DEFAULT false;
COMMIT;
