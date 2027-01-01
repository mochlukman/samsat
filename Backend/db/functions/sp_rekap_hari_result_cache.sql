DO $$
BEGIN
    IF to_regprocedure('public.sp_rekap_hari_raw(character varying, integer, character varying, character varying, character varying, character varying, character varying, timestamp without time zone, character)') IS NULL THEN
        ALTER FUNCTION public.sp_rekap_hari(
            character varying,
            integer,
            character varying,
            character varying,
            character varying,
            character varying,
            character varying,
            timestamp without time zone,
            character
        ) RENAME TO sp_rekap_hari_raw;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.report_rekap_hari_result_cache AS
SELECT
    ''::character varying AS cache_idtahu,
    0::integer AS cache_idpegawai,
    ''::character varying AS cache_badan,
    ''::character varying AS cache_pemda,
    ''::character varying AS cache_alamat,
    ''::character varying AS cache_telepon,
    ''::character varying AS cache_kota,
    now()::timestamp without time zone AS cache_harini,
    ''::character AS cache_cek,
    now()::timestamp with time zone AS created_at,
    r.*
FROM public.sp_rekap_hari_raw(
    ''::character varying,
    0::integer,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    now()::timestamp without time zone,
    ''::character
) r
WITH NO DATA;

CREATE INDEX IF NOT EXISTS idx_report_rekap_hari_result_cache_lookup
ON public.report_rekap_hari_result_cache (
    cache_idtahu,
    cache_idpegawai,
    cache_badan,
    cache_pemda,
    cache_alamat,
    cache_telepon,
    cache_kota,
    cache_harini,
    cache_cek
);

CREATE OR REPLACE FUNCTION public.sp_rekap_hari(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan1 character varying,
    p_pemda1 character varying,
    p_alamat1 character varying,
    p_telepon1 character varying,
    p_kota1 character varying,
    p_harini timestamp without time zone,
    p_cek character
)
RETURNS TABLE(
    bbn numeric,
    bbndenda numeric,
    denda numeric,
    rek character varying,
    jns character varying,
    ini numeric,
    notice character varying,
    skp character varying,
    jp character varying,
    jph character varying,
    namabadan character varying,
    tipe character varying,
    model character varying,
    merk character varying,
    nobpkb character varying,
    rangka character varying,
    mesin character varying,
    thnbuat integer,
    vwau character varying,
    tglbayar timestamp without time zone,
    tglpenetapan timestamp without time zone,
    masaakhir timestamp without time zone,
    vwplat character varying,
    obn character varying,
    jtahu character varying,
    nmtahu character varying,
    nptahu character varying,
    ptahu character varying,
    jbend character varying,
    nmbend character varying,
    npbend character varying,
    pbend character varying,
    ttd character varying
)
LANGUAGE plpgsql
AS $function$
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);
    PERFORM pg_advisory_xact_lock(hashtextextended(concat_ws('|',
        'sp_rekap_hari',
        coalesce(p_idtahu, ''),
        coalesce(p_idpegawai::text, ''),
        coalesce(p_badan1, ''),
        coalesce(p_pemda1, ''),
        coalesce(p_alamat1, ''),
        coalesce(p_telepon1, ''),
        coalesce(p_kota1, ''),
        coalesce(p_harini::text, ''),
        coalesce(p_cek::text, '')
    ), 0));

    IF EXISTS (
        SELECT 1
        FROM public.report_rekap_hari_result_cache c
        WHERE c.cache_idtahu = coalesce(p_idtahu, '')
          AND c.cache_idpegawai = p_idpegawai
          AND c.cache_badan = coalesce(p_badan1, '')
          AND c.cache_pemda = coalesce(p_pemda1, '')
          AND c.cache_alamat = coalesce(p_alamat1, '')
          AND c.cache_telepon = coalesce(p_telepon1, '')
          AND c.cache_kota = coalesce(p_kota1, '')
          AND c.cache_harini = p_harini
          AND c.cache_cek = coalesce(p_cek, '')
    ) THEN
        RETURN QUERY
        SELECT
            c.bbn, c.bbndenda, c.denda, c.rek, c.jns, c.ini, c.notice, c.skp,
            c.jp, c.jph, c.namabadan, c.tipe, c.model, c.merk, c.nobpkb,
            c.rangka, c.mesin, c.thnbuat, c.vwau, c.tglbayar, c.tglpenetapan,
            c.masaakhir, c.vwplat, c.obn, c.jtahu, c.nmtahu, c.nptahu, c.ptahu,
            c.jbend, c.nmbend, c.npbend, c.pbend, c.ttd
        FROM public.report_rekap_hari_result_cache c
        WHERE c.cache_idtahu = coalesce(p_idtahu, '')
          AND c.cache_idpegawai = p_idpegawai
          AND c.cache_badan = coalesce(p_badan1, '')
          AND c.cache_pemda = coalesce(p_pemda1, '')
          AND c.cache_alamat = coalesce(p_alamat1, '')
          AND c.cache_telepon = coalesce(p_telepon1, '')
          AND c.cache_kota = coalesce(p_kota1, '')
          AND c.cache_harini = p_harini
          AND c.cache_cek = coalesce(p_cek, '');
        RETURN;
    END IF;

    INSERT INTO public.report_rekap_hari_result_cache (
        cache_idtahu, cache_idpegawai, cache_badan, cache_pemda, cache_alamat,
        cache_telepon, cache_kota, cache_harini, cache_cek,
        bbn, bbndenda, denda, rek, jns, ini, notice, skp, jp, jph, namabadan,
        tipe, model, merk, nobpkb, rangka, mesin, thnbuat, vwau, tglbayar,
        tglpenetapan, masaakhir, vwplat, obn, jtahu, nmtahu, nptahu, ptahu,
        jbend, nmbend, npbend, pbend, ttd
    )
    SELECT
        coalesce(p_idtahu, ''), p_idpegawai, coalesce(p_badan1, ''),
        coalesce(p_pemda1, ''), coalesce(p_alamat1, ''), coalesce(p_telepon1, ''),
        coalesce(p_kota1, ''), p_harini, coalesce(p_cek, ''),
        r.*
    FROM public.sp_rekap_hari_raw(
        p_idtahu, p_idpegawai, p_badan1, p_pemda1, p_alamat1, p_telepon1,
        p_kota1, p_harini, p_cek
    ) r;

    RETURN QUERY
    SELECT
        c.bbn, c.bbndenda, c.denda, c.rek, c.jns, c.ini, c.notice, c.skp,
        c.jp, c.jph, c.namabadan, c.tipe, c.model, c.merk, c.nobpkb,
        c.rangka, c.mesin, c.thnbuat, c.vwau, c.tglbayar, c.tglpenetapan,
        c.masaakhir, c.vwplat, c.obn, c.jtahu, c.nmtahu, c.nptahu, c.ptahu,
        c.jbend, c.nmbend, c.npbend, c.pbend, c.ttd
    FROM public.report_rekap_hari_result_cache c
    WHERE c.cache_idtahu = coalesce(p_idtahu, '')
      AND c.cache_idpegawai = p_idpegawai
      AND c.cache_badan = coalesce(p_badan1, '')
      AND c.cache_pemda = coalesce(p_pemda1, '')
      AND c.cache_alamat = coalesce(p_alamat1, '')
      AND c.cache_telepon = coalesce(p_telepon1, '')
      AND c.cache_kota = coalesce(p_kota1, '')
      AND c.cache_harini = p_harini
      AND c.cache_cek = coalesce(p_cek, '');
END;
$function$;

CREATE OR REPLACE FUNCTION public.invalidate_report_result_cache_on_transpembayaran()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_old_date date;
    v_new_date date;
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.tglbayar IS NOT NULL THEN
        v_old_date := OLD.tglbayar::date;

        DELETE FROM public.report_rekappenerimaan_result_cache
        WHERE cache_harini::date = v_old_date;

        DELETE FROM public.report_rekap_hari_result_cache
        WHERE cache_harini::date = v_old_date;

        DELETE FROM public.report_rekap_bln_result_cache
        WHERE cache_month = date_trunc('month', v_old_date)::date;

        DELETE FROM public.report_rekap_fisik_base_cache
        WHERE report_year = EXTRACT(YEAR FROM v_old_date)::integer;

        DELETE FROM public.report_rekap_fisik_m_result_cache
        WHERE cache_year = EXTRACT(YEAR FROM v_old_date)::integer;

        DELETE FROM public.report_rekap_reg_base_cache
        WHERE report_year = EXTRACT(YEAR FROM v_old_date)::integer;
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.tglbayar IS NOT NULL THEN
        v_new_date := NEW.tglbayar::date;

        IF v_old_date IS NULL OR v_new_date <> v_old_date THEN
            DELETE FROM public.report_rekappenerimaan_result_cache
            WHERE cache_harini::date = v_new_date;

            DELETE FROM public.report_rekap_hari_result_cache
            WHERE cache_harini::date = v_new_date;

            DELETE FROM public.report_rekap_bln_result_cache
            WHERE cache_month = date_trunc('month', v_new_date)::date;

            DELETE FROM public.report_rekap_fisik_base_cache
            WHERE report_year = EXTRACT(YEAR FROM v_new_date)::integer;

            DELETE FROM public.report_rekap_fisik_m_result_cache
            WHERE cache_year = EXTRACT(YEAR FROM v_new_date)::integer;

            DELETE FROM public.report_rekap_reg_base_cache
            WHERE report_year = EXTRACT(YEAR FROM v_new_date)::integer;
        END IF;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$function$;
