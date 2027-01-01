CREATE TABLE IF NOT EXISTS public.report_rekap_bln_result_override (
    report_month date NOT NULL,
    mode character varying NOT NULL,
    channel character varying NOT NULL DEFAULT '',
    bbn numeric,
    bbndenda numeric,
    denda numeric,
    rek character varying,
    jns character varying,
    ini numeric,
    notice character varying NOT NULL,
    skp character varying NOT NULL,
    jp character varying,
    jph character varying NOT NULL,
    namabadan character varying,
    tipe character varying,
    model character varying,
    merk character varying,
    nobpkb character varying,
    rangka character varying,
    mesin character varying,
    thnbuat integer,
    vwau character varying,
    tglbayar timestamp without time zone NOT NULL,
    tglpenetapan timestamp without time zone,
    masaakhir timestamp without time zone,
    vwplat character varying,
    obn character varying NOT NULL,
    jtahu character varying,
    nmtahu character varying,
    nptahu character varying,
    ptahu character varying,
    jbend character varying,
    nmbend character varying,
    npbend character varying,
    pbend character varying,
    ttd character varying,
    created_at timestamp with time zone DEFAULT now(),
    PRIMARY KEY (report_month, mode, channel, tglbayar, notice, skp, obn, jph)
);

ALTER TABLE public.report_rekap_bln_result_override
    ADD COLUMN IF NOT EXISTS channel character varying NOT NULL DEFAULT '';

ALTER TABLE public.report_rekap_bln_result_override
    DROP CONSTRAINT IF EXISTS report_rekap_bln_result_override_pkey;

ALTER TABLE public.report_rekap_bln_result_override
    ADD CONSTRAINT report_rekap_bln_result_override_pkey
    PRIMARY KEY (report_month, mode, channel, tglbayar, notice, skp, obn, jph);

CREATE INDEX IF NOT EXISTS idx_report_rekap_bln_result_override_lookup
    ON public.report_rekap_bln_result_override (report_month, mode, channel);
