CREATE TABLE IF NOT EXISTS public.report_rekap_hari_override (
    report_date date NOT NULL,
    notice character varying NOT NULL,
    skp character varying NOT NULL,
    obn character varying NOT NULL,
    jph character varying NOT NULL,
    namabadan character varying,
    vwau character varying,
    model character varying,
    created_at timestamp with time zone DEFAULT now(),
    PRIMARY KEY (report_date, notice, skp, obn, jph)
);

ALTER TABLE public.report_rekap_hari_override
    ADD COLUMN IF NOT EXISTS namabadan character varying;

CREATE INDEX IF NOT EXISTS idx_report_rekap_hari_override_lookup
    ON public.report_rekap_hari_override (report_date, notice, skp, obn, jph);
