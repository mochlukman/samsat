BEGIN;

ALTER TABLE public.transhistpenetapan
    DROP CONSTRAINT IF EXISTS transhistpenetapan_idkohir_fkey;

COMMIT;