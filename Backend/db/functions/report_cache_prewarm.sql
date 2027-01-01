CREATE OR REPLACE FUNCTION public.prewarm_rekappenerimaan_report_caches(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan character varying,
    p_pemda character varying,
    p_alamat character varying,
    p_telepon character varying,
    p_kota character varying,
    p_harini timestamp without time zone,
    p_cek character DEFAULT ''
)
RETURNS TABLE(
    cache_name character varying,
    row_count bigint
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_count bigint;
BEGIN
    SELECT count(*)
    INTO v_count
    FROM public.sp_rekappenerimaan(
        p_idtahu,
        p_idpegawai,
        p_badan,
        p_pemda,
        p_alamat,
        p_telepon,
        p_kota,
        p_harini,
        coalesce(p_cek, '')
    );

    cache_name := 'sp_rekappenerimaan';
    row_count := v_count;
    RETURN NEXT;

    SELECT count(*)
    INTO v_count
    FROM public.sp_rekap_bln(
        p_idtahu,
        p_idpegawai,
        p_badan,
        p_pemda,
        p_alamat,
        p_telepon,
        p_kota,
        p_harini,
        coalesce(p_cek, '')
    );

    cache_name := 'sp_rekap_bln';
    row_count := v_count;
    RETURN NEXT;

    SELECT count(*)
    INTO v_count
    FROM public.sp_rekap_fisik_m(
        p_idtahu,
        p_idpegawai,
        p_badan,
        p_pemda,
        p_alamat,
        p_telepon,
        p_kota,
        p_harini,
        'M'
    );

    cache_name := 'sp_rekap_fisik_m';
    row_count := v_count;
    RETURN NEXT;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prewarm_rekap_bln_report_cache(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan character varying,
    p_pemda character varying,
    p_alamat character varying,
    p_telepon character varying,
    p_kota character varying,
    p_harini timestamp without time zone,
    p_cek character DEFAULT ''
)
RETURNS TABLE(
    cache_name character varying,
    cache_key character varying,
    row_count bigint
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_month_start date := date_trunc('month', p_harini)::date;
    v_month_end date := (date_trunc('month', p_harini) + interval '1 month')::date;
    v_day date;
    v_count bigint;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    FOR v_day IN
        SELECT DISTINCT s.tglbayar::date
        FROM public.transpembayaran s
        WHERE s.tglbayar >= v_month_start
          AND s.tglbayar < v_month_end
        ORDER BY s.tglbayar::date
    LOOP
        SELECT count(*)
        INTO v_count
        FROM public.sp_rekap_hari(
            p_idtahu,
            p_idpegawai,
            p_badan,
            p_pemda,
            p_alamat,
            p_telepon,
            p_kota,
            v_day::timestamp without time zone,
            coalesce(p_cek, '')
        );

        cache_name := 'sp_rekap_hari';
        cache_key := v_day::text;
        row_count := v_count;
        RETURN NEXT;
    END LOOP;

    SELECT count(*)
    INTO v_count
    FROM public.sp_rekap_bln(
        p_idtahu,
        p_idpegawai,
        p_badan,
        p_pemda,
        p_alamat,
        p_telepon,
        p_kota,
        p_harini,
        coalesce(p_cek, '')
    );

    cache_name := 'sp_rekap_bln';
    cache_key := v_month_start::text;
    row_count := v_count;
    RETURN NEXT;
END;
$function$;
