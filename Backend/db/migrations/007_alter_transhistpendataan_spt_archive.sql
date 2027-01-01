BEGIN;

ALTER TABLE public.transhistpendataan
    ADD COLUMN IF NOT EXISTS archived_at timestamptz,
    ADD COLUMN IF NOT EXISTS archived_by varchar(50);

ALTER TABLE public.transhistpendataandet
    ALTER COLUMN idpenetapan DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS nokohir varchar(30),
    ADD COLUMN IF NOT EXISTS archived_at timestamptz,
    ADD COLUMN IF NOT EXISTS archived_by varchar(50);

COMMIT;
