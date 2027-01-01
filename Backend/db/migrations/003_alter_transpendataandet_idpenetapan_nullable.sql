ALTER TABLE public.transpendataandet
    ALTER COLUMN idpenetapan DROP NOT NULL;

ALTER TABLE public.transpendataandet
    ADD COLUMN IF NOT EXISTS nokohir character varying(30);