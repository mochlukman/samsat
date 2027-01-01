DO $$
BEGIN
    IF to_regprocedure('public.sp_rekap_bln_raw(character varying, integer, character varying, character varying, character varying, character varying, character varying, timestamp without time zone, character)') IS NULL THEN
        ALTER FUNCTION public.sp_rekap_bln(
            character varying,
            integer,
            character varying,
            character varying,
            character varying,
            character varying,
            character varying,
            timestamp without time zone,
            character
        ) RENAME TO sp_rekap_bln_raw;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.report_rekap_bln_result_cache AS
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
    date_trunc('month', now())::date AS cache_month,
    now()::timestamp with time zone AS created_at,
    r.*
FROM public.sp_rekap_bln_raw(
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

CREATE INDEX IF NOT EXISTS idx_report_rekap_bln_result_cache_full_lookup
ON public.report_rekap_bln_result_cache (
    cache_idtahu,
    cache_idpegawai,
    cache_badan,
    cache_pemda,
    cache_alamat,
    cache_telepon,
    cache_kota,
    cache_month,
    cache_cek
);

CREATE OR REPLACE FUNCTION public.sp_rekap_bln(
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
DECLARE
    v_month date := date_trunc('month', p_harini)::date;
    v_month_end date := (date_trunc('month', p_harini) + interval '1 month')::date;
    v_expected_days integer;
    v_cached_days integer;
    v_upt integer;
    v_kota character varying;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);
    PERFORM pg_advisory_xact_lock(hashtextextended(concat_ws('|',
        'sp_rekap_bln',
        coalesce(p_idtahu, ''),
        coalesce(p_idpegawai::text, ''),
        coalesce(p_badan1, ''),
        coalesce(p_pemda1, ''),
        coalesce(p_alamat1, ''),
        coalesce(p_telepon1, ''),
        coalesce(p_kota1, ''),
        coalesce(v_month::text, ''),
        coalesce(p_cek::text, '')
    ), 0));

    IF EXISTS (
        SELECT 1
        FROM public.report_rekap_bln_result_cache c
        WHERE c.cache_idtahu = coalesce(p_idtahu, '')
          AND c.cache_idpegawai = p_idpegawai
          AND c.cache_badan = coalesce(p_badan1, '')
          AND c.cache_pemda = coalesce(p_pemda1, '')
          AND c.cache_alamat = coalesce(p_alamat1, '')
          AND c.cache_telepon = coalesce(p_telepon1, '')
          AND c.cache_kota = coalesce(p_kota1, '')
          AND c.cache_month = v_month
          AND c.cache_cek = coalesce(p_cek, '')
    ) THEN
        RETURN QUERY
        SELECT
            c.bbn, c.bbndenda, c.denda, c.rek, c.jns, c.ini, c.notice, c.skp,
            c.jp, c.jph, c.namabadan, c.tipe, c.model, c.merk, c.nobpkb,
            c.rangka, c.mesin, c.thnbuat, c.vwau, c.tglbayar, c.tglpenetapan,
            c.masaakhir, c.vwplat, c.obn, c.jtahu, c.nmtahu, c.nptahu, c.ptahu,
            c.jbend, c.nmbend, c.npbend, c.pbend, c.ttd
        FROM public.report_rekap_bln_result_cache c
        WHERE c.cache_idtahu = coalesce(p_idtahu, '')
          AND c.cache_idpegawai = p_idpegawai
          AND c.cache_badan = coalesce(p_badan1, '')
          AND c.cache_pemda = coalesce(p_pemda1, '')
          AND c.cache_alamat = coalesce(p_alamat1, '')
          AND c.cache_telepon = coalesce(p_telepon1, '')
          AND c.cache_kota = coalesce(p_kota1, '')
          AND c.cache_month = v_month
          AND c.cache_cek = coalesce(p_cek, '');
        RETURN;
    END IF;

    SELECT count(DISTINCT s.tglbayar::date)
    INTO v_expected_days
    FROM public.transpembayaran s
    WHERE s.tglbayar >= v_month
      AND s.tglbayar < v_month_end;

    SELECT count(DISTINCT c.cache_harini::date)
    INTO v_cached_days
    FROM public.report_rekap_hari_result_cache c
    WHERE c.cache_idtahu = coalesce(p_idtahu, '')
      AND c.cache_idpegawai = p_idpegawai
      AND c.cache_badan = coalesce(p_badan1, '')
      AND c.cache_pemda = coalesce(p_pemda1, '')
      AND c.cache_alamat = coalesce(p_alamat1, '')
      AND c.cache_telepon = coalesce(p_telepon1, '')
      AND c.cache_kota = coalesce(p_kota1, '')
      AND c.cache_harini >= v_month
      AND c.cache_harini < v_month_end
      AND c.cache_cek = coalesce(p_cek, '');

    IF v_expected_days > 0 AND v_expected_days = v_cached_days THEN
        DROP TABLE IF EXISTS temp_rbc_fast;

        CREATE TEMP TABLE temp_rbc_fast ON COMMIT DROP AS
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
          AND c.cache_harini >= v_month
          AND c.cache_harini < v_month_end
          AND c.cache_cek = coalesce(p_cek, '');

        UPDATE temp_rbc_fast r
        SET vwau = o.vwau
        FROM public.report_vwau_override o
        WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
          AND o.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint;

        IF p_cek NOT IN ('W', 'O') THEN
            UPDATE temp_rbc_fast r
            SET tglpenetapan = r.tglbayar;
        END IF;

        IF p_cek IN ('L', 'W', 'O') THEN
            SELECT idupt
            INTO v_upt
            FROM public.masterpegawai
            WHERE idpegawai = p_idpegawai;
        END IF;

        IF p_cek = 'L' THEN
            DELETE FROM temp_rbc_fast r
            USING public.report_penetapanomzet_cache c
            WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
              AND c.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint
              AND c.ownerskr = v_upt;
        ELSIF p_cek IN ('W', 'O') THEN
            SELECT (CASE WHEN k.akronim = 'Tidore' THEN 'Tikep' ELSE k.akronim END)::varchar
            INTO v_kota
            FROM public.masterupt u
            LEFT JOIN public.masterkabkota k ON k.idkabkota = (
                CASE
                    WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                        THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
                    ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
                END
            )
            WHERE u.idupt = v_upt;

            DELETE FROM temp_rbc_fast r
            USING public.report_penetapanomzet_cache c
            WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
              AND c.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint
              AND c.ownerskr <> v_upt;

            UPDATE temp_rbc_fast r
            SET jp = coalesce(w.jp, '')
            FROM (
                SELECT DISTINCT ON (s.idkohir)
                    s.idkohir,
                    (CASE WHEN k.akronim = 'Tidore' THEN 'Tikep' ELSE k.akronim END)::varchar AS jp
                FROM public.transpembayaran s
                JOIN public.masterbendahara b ON b.idbend = s.idbend
                JOIN public.masterpegawai p ON p.idpegawai = b.idpegawai
                JOIN public.masterupt u ON u.idupt = p.idupt
                LEFT JOIN public.masterkabkota k ON k.idkabkota = (
                    CASE
                        WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                            THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
                        ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
                    END
                )
                WHERE s.tglbayar >= v_month
                  AND s.tglbayar < v_month_end
            ) w
            WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
              AND w.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint;

            IF p_cek = 'O' THEN
                DELETE FROM temp_rbc_fast
                WHERE jp = v_kota;
            END IF;
        END IF;

        IF p_cek IN ('', 'W') AND coalesce(p_alamat1, '') <> '' THEN
            DROP TABLE IF EXISTS temp_rbc_non;

            CREATE TEMP TABLE temp_rbc_non ON COMMIT DROP AS
            SELECT DISTINCT r.skp,
                   chr(13) || CASE WHEN n.idbank = '000' THEN 'Signal' ELSE 'Espay' END AS cnl
            FROM temp_rbc_fast r
            JOIN public.transdatakohir n ON n.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint
            WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
              AND n.idbank <> '131';

            IF p_alamat1 = '0' THEN
                DELETE FROM temp_rbc_fast r
                WHERE r.skp IN (SELECT skp FROM temp_rbc_non);
            ELSE
                DELETE FROM temp_rbc_fast r
                WHERE r.skp NOT IN (SELECT skp FROM temp_rbc_non);
            END IF;

            UPDATE temp_rbc_fast r
            SET skp = r.skp || COALESCE(n.cnl, '')
            FROM temp_rbc_non n
            WHERE n.skp = r.skp;
        END IF;

        IF left(coalesce(p_idtahu, ''), 1) <> 'S' THEN
            DELETE FROM temp_rbc_fast r
            WHERE coalesce(r.ini, 0) + coalesce(r.denda, 0) + coalesce(r.bbn, 0) + coalesce(r.bbndenda, 0) = 0;
        END IF;

        INSERT INTO public.report_rekap_bln_result_cache (
            cache_idtahu, cache_idpegawai, cache_badan, cache_pemda, cache_alamat,
            cache_telepon, cache_kota, cache_harini, cache_cek, cache_month,
            bbn, bbndenda, denda, rek, jns, ini, notice, skp, jp, jph, namabadan,
            tipe, model, merk, nobpkb, rangka, mesin, thnbuat, vwau, tglbayar,
            tglpenetapan, masaakhir, vwplat, obn, jtahu, nmtahu, nptahu, ptahu,
            jbend, nmbend, npbend, pbend, ttd
        )
        SELECT
            coalesce(p_idtahu, ''), p_idpegawai, coalesce(p_badan1, ''),
            coalesce(p_pemda1, ''), coalesce(p_alamat1, ''), coalesce(p_telepon1, ''),
            coalesce(p_kota1, ''), p_harini, coalesce(p_cek, ''), v_month,
            r.*
        FROM temp_rbc_fast r;
    ELSE
        INSERT INTO public.report_rekap_bln_result_cache (
            cache_idtahu, cache_idpegawai, cache_badan, cache_pemda, cache_alamat,
            cache_telepon, cache_kota, cache_harini, cache_cek, cache_month,
            bbn, bbndenda, denda, rek, jns, ini, notice, skp, jp, jph, namabadan,
            tipe, model, merk, nobpkb, rangka, mesin, thnbuat, vwau, tglbayar,
            tglpenetapan, masaakhir, vwplat, obn, jtahu, nmtahu, nptahu, ptahu,
            jbend, nmbend, npbend, pbend, ttd
        )
        SELECT
            coalesce(p_idtahu, ''), p_idpegawai, coalesce(p_badan1, ''),
            coalesce(p_pemda1, ''), coalesce(p_alamat1, ''), coalesce(p_telepon1, ''),
            coalesce(p_kota1, ''), p_harini, coalesce(p_cek, ''), v_month,
            r.*
        FROM public.sp_rekap_bln_raw(
            p_idtahu, p_idpegawai, p_badan1, p_pemda1, p_alamat1, p_telepon1,
            p_kota1, p_harini, p_cek
        ) r;
    END IF;

    RETURN QUERY
    SELECT
        c.bbn, c.bbndenda, c.denda, c.rek, c.jns, c.ini, c.notice, c.skp,
        c.jp, c.jph, c.namabadan, c.tipe, c.model, c.merk, c.nobpkb,
        c.rangka, c.mesin, c.thnbuat, c.vwau, c.tglbayar, c.tglpenetapan,
        c.masaakhir, c.vwplat, c.obn, c.jtahu, c.nmtahu, c.nptahu, c.ptahu,
        c.jbend, c.nmbend, c.npbend, c.pbend, c.ttd
    FROM public.report_rekap_bln_result_cache c
    WHERE c.cache_idtahu = coalesce(p_idtahu, '')
      AND c.cache_idpegawai = p_idpegawai
      AND c.cache_badan = coalesce(p_badan1, '')
      AND c.cache_pemda = coalesce(p_pemda1, '')
      AND c.cache_alamat = coalesce(p_alamat1, '')
      AND c.cache_telepon = coalesce(p_telepon1, '')
      AND c.cache_kota = coalesce(p_kota1, '')
      AND c.cache_month = v_month
      AND c.cache_cek = coalesce(p_cek, '');
END;
$function$;

DO $$
BEGIN
    IF to_regprocedure('public.sp_rekap_fisik_m_raw(character varying, integer, character varying, character varying, character varying, character varying, character varying, timestamp without time zone, character)') IS NULL THEN
        ALTER FUNCTION public.sp_rekap_fisik_m(
            character varying,
            integer,
            character varying,
            character varying,
            character varying,
            character varying,
            character varying,
            timestamp without time zone,
            character
        ) RENAME TO sp_rekap_fisik_m_raw;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.report_rekap_fisik_m_result_cache AS
SELECT
    ''::character varying AS cache_idtahu,
    0::integer AS cache_idpegawai,
    ''::character varying AS cache_badan,
    ''::character varying AS cache_pemda,
    ''::character varying AS cache_alamat,
    ''::character varying AS cache_telepon,
    ''::character varying AS cache_kota,
    0::integer AS cache_year,
    ''::character AS cache_cek,
    now()::timestamp with time zone AS created_at,
    r.*
FROM public.sp_rekap_fisik_m_raw(
    ''::character varying,
    0::integer,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    now()::timestamp without time zone,
    'M'::character
) r
WITH NO DATA;

CREATE INDEX IF NOT EXISTS idx_report_rekap_fisik_m_result_cache_lookup
ON public.report_rekap_fisik_m_result_cache (
    cache_idtahu,
    cache_idpegawai,
    cache_badan,
    cache_pemda,
    cache_alamat,
    cache_telepon,
    cache_kota,
    cache_year,
    cache_cek
);

CREATE OR REPLACE FUNCTION public.sp_rekap_fisik_m(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan1 character varying,
    p_pemda1 character varying,
    p_alamat1 character varying,
    p_telepon1 character varying,
    p_kota1 character varying,
    p_harini timestamp without time zone,
    p_cek character DEFAULT 'M'
)
RETURNS TABLE(
    n01 numeric, n02 numeric, n03 numeric, n04 numeric, n05 numeric, n06 numeric,
    n07 numeric, n08 numeric, n09 numeric, n10 numeric, n11 numeric, n12 numeric,
    r01 numeric, r02 numeric, r03 numeric, r04 numeric, r05 numeric, r06 numeric,
    r07 numeric, r08 numeric, r09 numeric, r10 numeric, r11 numeric, r12 numeric,
    ttd character varying,
    jtahu character varying,
    nmtahu character varying,
    nptahu character varying,
    ptahu character varying,
    jbend character varying,
    nmbend character varying,
    npbend character varying,
    pbend character varying,
    rek character varying,
    jns character varying,
    grp character varying
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_year integer := extract(year FROM p_harini)::integer;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);
    PERFORM pg_advisory_xact_lock(hashtextextended(concat_ws('|',
        'sp_rekap_fisik_m',
        coalesce(p_idtahu, ''),
        coalesce(p_idpegawai::text, ''),
        coalesce(p_badan1, ''),
        coalesce(p_pemda1, ''),
        coalesce(p_alamat1, ''),
        coalesce(p_telepon1, ''),
        coalesce(p_kota1, ''),
        coalesce(v_year::text, ''),
        coalesce(p_cek::text, '')
    ), 0));

    IF EXISTS (
        SELECT 1
        FROM public.report_rekap_fisik_m_result_cache c
        WHERE c.cache_idtahu = coalesce(p_idtahu, '')
          AND c.cache_idpegawai = p_idpegawai
          AND c.cache_badan = coalesce(p_badan1, '')
          AND c.cache_pemda = coalesce(p_pemda1, '')
          AND c.cache_alamat = coalesce(p_alamat1, '')
          AND c.cache_telepon = coalesce(p_telepon1, '')
          AND c.cache_kota = coalesce(p_kota1, '')
          AND c.cache_year = v_year
          AND c.cache_cek = coalesce(p_cek, 'M')
    ) THEN
        RETURN QUERY
        SELECT
            c.n01, c.n02, c.n03, c.n04, c.n05, c.n06, c.n07, c.n08, c.n09, c.n10, c.n11, c.n12,
            c.r01, c.r02, c.r03, c.r04, c.r05, c.r06, c.r07, c.r08, c.r09, c.r10, c.r11, c.r12,
            c.ttd, c.jtahu, c.nmtahu, c.nptahu, c.ptahu, c.jbend, c.nmbend, c.npbend, c.pbend,
            c.rek, c.jns, c.grp
        FROM public.report_rekap_fisik_m_result_cache c
        WHERE c.cache_idtahu = coalesce(p_idtahu, '')
          AND c.cache_idpegawai = p_idpegawai
          AND c.cache_badan = coalesce(p_badan1, '')
          AND c.cache_pemda = coalesce(p_pemda1, '')
          AND c.cache_alamat = coalesce(p_alamat1, '')
          AND c.cache_telepon = coalesce(p_telepon1, '')
          AND c.cache_kota = coalesce(p_kota1, '')
          AND c.cache_year = v_year
          AND c.cache_cek = coalesce(p_cek, 'M');
        RETURN;
    END IF;

    INSERT INTO public.report_rekap_fisik_m_result_cache (
        cache_idtahu, cache_idpegawai, cache_badan, cache_pemda, cache_alamat,
        cache_telepon, cache_kota, cache_year, cache_cek,
        n01, n02, n03, n04, n05, n06, n07, n08, n09, n10, n11, n12,
        r01, r02, r03, r04, r05, r06, r07, r08, r09, r10, r11, r12,
        ttd, jtahu, nmtahu, nptahu, ptahu, jbend, nmbend, npbend, pbend,
        rek, jns, grp
    )
    SELECT
        coalesce(p_idtahu, ''), p_idpegawai, coalesce(p_badan1, ''),
        coalesce(p_pemda1, ''), coalesce(p_alamat1, ''), coalesce(p_telepon1, ''),
        coalesce(p_kota1, ''), v_year, coalesce(p_cek, 'M'),
        r.*
    FROM public.sp_rekap_fisik_m_raw(
        p_idtahu, p_idpegawai, p_badan1, p_pemda1, p_alamat1, p_telepon1,
        p_kota1, p_harini, p_cek
    ) r;

    RETURN QUERY
    SELECT
        c.n01, c.n02, c.n03, c.n04, c.n05, c.n06, c.n07, c.n08, c.n09, c.n10, c.n11, c.n12,
        c.r01, c.r02, c.r03, c.r04, c.r05, c.r06, c.r07, c.r08, c.r09, c.r10, c.r11, c.r12,
        c.ttd, c.jtahu, c.nmtahu, c.nptahu, c.ptahu, c.jbend, c.nmbend, c.npbend, c.pbend,
        c.rek, c.jns, c.grp
    FROM public.report_rekap_fisik_m_result_cache c
    WHERE c.cache_idtahu = coalesce(p_idtahu, '')
      AND c.cache_idpegawai = p_idpegawai
      AND c.cache_badan = coalesce(p_badan1, '')
      AND c.cache_pemda = coalesce(p_pemda1, '')
      AND c.cache_alamat = coalesce(p_alamat1, '')
      AND c.cache_telepon = coalesce(p_telepon1, '')
      AND c.cache_kota = coalesce(p_kota1, '')
      AND c.cache_year = v_year
      AND c.cache_cek = coalesce(p_cek, 'M');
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
