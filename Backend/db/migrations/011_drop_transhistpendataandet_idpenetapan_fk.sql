BEGIN;

ALTER TABLE public.transhistpendataandet
    DROP CONSTRAINT IF EXISTS transhistpendataandet_idpenetapan_fkey;

COMMIT;