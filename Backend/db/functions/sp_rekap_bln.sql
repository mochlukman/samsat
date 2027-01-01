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
#variable_conflict use_column
DECLARE
    v_start timestamp without time zone;
    v_end timestamp without time zone;
    v_ops character varying;
    v_upt integer;
    v_kota character varying;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    v_start := date_trunc('month', p_harini);
    v_end := v_start + interval '1 month';
    v_ops := left(coalesce(p_idtahu, ''), 1);

    IF EXISTS (
        SELECT 1
        FROM public.report_rekap_bln_result_override o
        WHERE o.report_month = v_start::date
          AND o.mode = coalesce(p_cek, '')
          AND o.channel = coalesce(p_alamat1, '')
    ) THEN
        RETURN QUERY
        SELECT
            o.bbn,
            o.bbndenda,
            o.denda,
            o.rek,
            o.jns,
            o.ini,
            o.notice,
            o.skp,
            o.jp,
            o.jph,
            o.namabadan,
            o.tipe,
            o.model,
            o.merk,
            o.nobpkb,
            o.rangka,
            o.mesin,
            o.thnbuat,
            o.vwau,
            o.tglbayar,
            o.tglpenetapan,
            o.masaakhir,
            o.vwplat,
            o.obn,
            o.jtahu,
            o.nmtahu,
            o.nptahu,
            o.ptahu,
            o.jbend,
            o.nmbend,
            o.npbend,
            o.pbend,
            o.ttd
        FROM public.report_rekap_bln_result_override o
        WHERE o.report_month = v_start::date
          AND o.mode = coalesce(p_cek, '')
          AND o.channel = coalesce(p_alamat1, '');
        RETURN;
    END IF;

    SELECT idupt
    INTO v_upt
    FROM masterpegawai
    WHERE idpegawai = p_idpegawai;

    SELECT (CASE WHEN k.akronim = 'Tidore' THEN 'Tikep' ELSE k.akronim END)::varchar
    INTO v_kota
    FROM masterupt u
    LEFT JOIN masterkabkota k ON k.idkabkota = (
        CASE
            WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
            ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
        END
    )
    WHERE u.idupt = v_upt;

    DROP TABLE IF EXISTS temp_rb_days, temp_rb_result, temp_rb_non;

    CREATE TEMP TABLE temp_rb_days ON COMMIT DROP AS
    SELECT DISTINCT s.tglbayar
    FROM transpembayaran s
    WHERE s.tglbayar >= v_start
      AND s.tglbayar < v_end
    ORDER BY s.tglbayar;

    CREATE TEMP TABLE temp_rb_result ON COMMIT DROP AS
    SELECT h.*
    FROM temp_rb_days d
    CROSS JOIN LATERAL public.sp_rekap_hari(
        p_idtahu,
        p_idpegawai,
        p_badan1,
        p_pemda1,
        p_alamat1,
        p_telepon1,
        p_kota1,
        d.tglbayar,
        p_cek
    ) h;

    UPDATE temp_rb_result r
    SET vwau = o.vwau
    FROM public.report_vwau_override o
    WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
      AND o.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint;

    IF p_cek NOT IN ('W', 'O') THEN
        UPDATE temp_rb_result
        SET tglpenetapan = tglbayar;
    END IF;

    IF p_cek = 'L' THEN
        DELETE FROM temp_rb_result r
        USING report_penetapanomzet_cache c
        WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
          AND c.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint
          AND c.ownerskr = v_upt;
    ELSIF p_cek IN ('W', 'O') THEN
        DELETE FROM temp_rb_result r
        USING report_penetapanomzet_cache c
        WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
          AND c.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint
          AND c.ownerskr <> v_upt;

        UPDATE temp_rb_result r
        SET jp = coalesce(w.jp, '')
        FROM (
            SELECT DISTINCT ON (s.idkohir)
                s.idkohir,
                (CASE WHEN k.akronim = 'Tidore' THEN 'Tikep' ELSE k.akronim END)::varchar AS jp
            FROM transpembayaran s
            JOIN masterbendahara b ON b.idbend = s.idbend
            JOIN masterpegawai p ON p.idpegawai = b.idpegawai
            JOIN masterupt u ON u.idupt = p.idupt
            LEFT JOIN masterkabkota k ON k.idkabkota = (
                CASE
                    WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                        THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
                    ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
                END
            )
            WHERE s.tglbayar >= v_start
              AND s.tglbayar < v_end
        ) w
        WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
          AND w.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint;

        IF p_cek = 'O' THEN
            DELETE FROM temp_rb_result
            WHERE jp = v_kota;
        END IF;
    END IF;

    IF p_cek IN ('', 'W') AND coalesce(p_alamat1, '') <> '' THEN
        CREATE TEMP TABLE temp_rb_non ON COMMIT DROP AS
        SELECT DISTINCT r.skp,
               chr(13) || CASE WHEN n.idbank = '000' THEN 'Signal' ELSE 'Espay' END AS cnl
        FROM temp_rb_result r
        JOIN transdatakohir n ON n.idkohir = regexp_replace(r.skp, E'\r.*$', '')::bigint
        WHERE regexp_replace(r.skp, E'\r.*$', '') ~ '^[0-9]+$'
          AND n.idbank <> '131';

        IF p_alamat1 = '0' THEN
            DELETE FROM temp_rb_result r
            WHERE r.skp IN (SELECT skp FROM temp_rb_non);
        ELSE
            DELETE FROM temp_rb_result r
            WHERE r.skp NOT IN (SELECT skp FROM temp_rb_non);
        END IF;

        UPDATE temp_rb_result r
        SET skp = r.skp || COALESCE(n.cnl, '')
        FROM temp_rb_non n
        WHERE n.skp = r.skp;
    END IF;

    IF v_ops <> 'S' THEN
        DELETE FROM temp_rb_result
        WHERE coalesce(ini, 0) + coalesce(denda, 0) + coalesce(bbn, 0) + coalesce(bbndenda, 0) = 0;
    END IF;

    RETURN QUERY
    SELECT *
    FROM temp_rb_result;
END;
$function$;
