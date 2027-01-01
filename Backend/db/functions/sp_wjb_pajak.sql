CREATE OR REPLACE FUNCTION public.report_month_year_id(p_date date)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $function$
    SELECT CASE EXTRACT(MONTH FROM p_date)::integer
        WHEN 1 THEN 'Januari'
        WHEN 2 THEN 'Februari'
        WHEN 3 THEN 'Maret'
        WHEN 4 THEN 'April'
        WHEN 5 THEN 'Mei'
        WHEN 6 THEN 'Juni'
        WHEN 7 THEN 'Juli'
        WHEN 8 THEN 'Agustus'
        WHEN 9 THEN 'September'
        WHEN 10 THEN 'Oktober'
        WHEN 11 THEN 'November'
        WHEN 12 THEN 'Desember'
        ELSE ''
    END || ' ' || EXTRACT(YEAR FROM p_date)::integer::text;
$function$;

CREATE TABLE IF NOT EXISTS public.report_wjb_pajak_override (
    idbuat character varying NOT NULL,
    npwpd_param character varying NOT NULL,
    objekbadanno character varying,
    objekbadanid bigint,
    nokohir character varying NOT NULL,
    omzetbase text,
    jenis text,
    masaawal date,
    masaakhir date,
    masa text,
    kohirid character varying,
    det_tgl date,
    npwpd character varying,
    nm_badan character varying,
    al_usaha text,
    ttp_skpd numeric,
    ttp_skpdt numeric,
    str_skpd numeric,
    jab_buat character varying,
    nm_buat character varying,
    nip_buat character varying,
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT report_wjb_pajak_override_pkey PRIMARY KEY (idbuat, npwpd_param, nokohir)
);

CREATE INDEX IF NOT EXISTS idx_report_wjb_pajak_override_lookup
    ON public.report_wjb_pajak_override (idbuat, npwpd_param, nokohir);

CREATE OR REPLACE FUNCTION public.sp_wjb_pajak(
    p_idbuat character varying,
    p_np character varying
)
RETURNS TABLE(
    objekbadanno character varying,
    objekbadanid bigint,
    nokohir character varying,
    omzetbase text,
    jenis text,
    masaawal date,
    masaakhir date,
    masa text,
    kohirid character varying,
    det_tgl date,
    npwpd character varying,
    nm_badan character varying,
    al_usaha text,
    ttp_skpd numeric,
    ttp_skpdt numeric,
    str_skpd numeric,
    jab_buat character varying,
    nm_buat character varying,
    nip_buat character varying
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_np character varying;
    v_idbuat character varying;
    v_jab character varying(100) := '';
    v_nama character varying(50) := '';
    v_nip character varying(50) := '';
    v_kode_upt character varying := '';
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    v_np := btrim(coalesce(p_np, ''));
    v_idbuat := btrim(coalesce(p_idbuat, ''));

    IF EXISTS (
        SELECT 1
        FROM public.report_wjb_pajak_override o
        WHERE o.idbuat = v_idbuat
          AND o.npwpd_param = v_np
    ) THEN
        RETURN QUERY
        SELECT
            o.objekbadanno,
            o.objekbadanid,
            o.nokohir,
            o.omzetbase,
            o.jenis,
            o.masaawal,
            o.masaakhir,
            o.masa,
            o.kohirid,
            o.det_tgl,
            o.npwpd,
            o.nm_badan,
            o.al_usaha,
            o.ttp_skpd,
            o.ttp_skpdt,
            o.str_skpd,
            o.jab_buat,
            o.nm_buat,
            o.nip_buat
        FROM public.report_wjb_pajak_override o
        WHERE o.idbuat = v_idbuat
          AND o.npwpd_param = v_np
        ORDER BY o.nokohir;
        RETURN;
    END IF;

    SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, ''), coalesce(u.kdupt, '')
    INTO v_jab, v_nama, v_nip, v_kode_upt
    FROM masterpegawai p
    LEFT JOIN masterupt u ON u.idupt = p.idupt
    WHERE p.idpegawai::varchar = v_idbuat
    LIMIT 1;

    IF NOT FOUND AND v_idbuat = '18' THEN
        SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, ''), coalesce(u.kdupt, '')
        INTO v_jab, v_nama, v_nip, v_kode_upt
        FROM masterpegawai p
        LEFT JOIN masterupt u ON u.idupt = p.idupt
        WHERE p.nama = 'Admin e-SAMSAT'
          AND p.nip = '000000000000000000'
        ORDER BY p.idpegawai
        LIMIT 1;
    END IF;

    RETURN QUERY
    SELECT
        c.objekbadanno::varchar,
        c.wpid::bigint AS objekbadanid,
        c.nokohir::varchar,
        coalesce(c.omzetbase, '')::text,
        coalesce(c.jenis, '')::text,
        c.masaawal::date,
        c.masaakhir::date,
        CASE
            WHEN c.koderek LIKE '4.1.1.01%' THEN
                public.report_month_year_id(c.masaawal) || ' - ' || public.report_month_year_id(c.masaakhir)
            ELSE ''
        END AS masa,
        coalesce(c.idkohir::varchar, '')::varchar AS kohirid,
        c.tglpenetapan::date AS det_tgl,
        c.objekbadanno::varchar AS npwpd,
        c.namabadan::varchar AS nm_badan,
        coalesce(c.vwau, c.alamatbadan, '')::text AS al_usaha,
        c.pajak::numeric AS ttp_skpd,
        (coalesce(c.jdenda, 0) + coalesce(c.jkenaikan, 0))::numeric AS ttp_skpdt,
        c.jbayar::numeric AS str_skpd,
        v_jab::varchar AS jab_buat,
        v_nama::varchar AS nm_buat,
        v_nip::varchar AS nip_buat
    FROM report_penetapanomzet_cache c
    WHERE c.objekbadanno = v_np
      AND (
          (left(v_kode_upt, 1) = '1' AND c.koderek NOT LIKE '4.9%')
          OR (v_kode_upt LIKE '9.99.00.01%' AND c.koderek LIKE '4.9.9.01%')
          OR (left(v_kode_upt, 1) <> '1' AND v_kode_upt NOT LIKE '9.99.00.01%' AND c.koderek LIKE '4.9.9.02%')
      );
END;
$function$;
