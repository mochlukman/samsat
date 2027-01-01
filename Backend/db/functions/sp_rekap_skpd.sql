CREATE OR REPLACE FUNCTION public.sp_rekap_skpd(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan1 character varying,
    p_pemda1 character varying,
    p_alamat1 character varying,
    p_telepon1 character varying,
    p_kota1 character varying,
    p_awal character varying,
    p_akhir character varying
)
RETURNS TABLE(
    bbn numeric,
    bbndenda numeric,
    denda numeric,
    rek character varying,
    jns character varying,
    ini numeric,
    notice character varying,
    jp character varying,
    jph character varying,
    namabadan character varying,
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
    v_ops char(1);
    v_idtahu character varying;
    v_jth character varying(50) := '';
    v_nmth character varying(50) := '';
    v_npth character varying(50) := '';
    v_pth character varying(50) := '';
    v_jbn character varying(50) := '';
    v_nmbn character varying(50) := '';
    v_npbn character varying(50) := '';
    v_pbn character varying(50) := '';
    v_ttd character varying(20) := '';
    v_prefix character varying;
    v_seri_awal integer;
    v_seri_akhir integer;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    v_ops := left(coalesce(p_idtahu, ''), 1);
    v_idtahu := replace(replace(replace(coalesce(p_idtahu, ''), 'S', ''), 'P', ''), 'K', '');
    v_prefix := left(coalesce(p_awal, ''), 2);
    v_seri_awal := nullif(right(coalesce(p_awal, ''), 6), '')::integer;
    v_seri_akhir := nullif(right(coalesce(p_akhir, ''), 6), '')::integer;

    SELECT coalesce(k.ibukota, p_kota1, '')
    INTO v_ttd
    FROM masterpegawai p
    LEFT JOIN masterupt u ON u.idupt = p.idupt
    LEFT JOIN masterkabkota k ON k.idkabkota = (
        CASE
            WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
            ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
        END
    )
    WHERE p.idpegawai = p_idpegawai
    LIMIT 1;

    IF v_idtahu ~ '^[0-9]+$' THEN
        SELECT coalesce(jabatan, ''), coalesce(nama, ''), coalesce(nip, ''), coalesce(pangkat, '')
        INTO v_jth, v_nmth, v_npth, v_pth
        FROM masterpegawai
        WHERE idpegawai = v_idtahu::integer;
    END IF;

    SELECT coalesce(jabatan, ''), coalesce(nama, ''), coalesce(nip, ''), coalesce(pangkat, '')
    INTO v_jbn, v_nmbn, v_npbn, v_pbn
    FROM masterpegawai
    WHERE idpegawai = p_idpegawai;

    DROP TABLE IF EXISTS temp_rs_bn, temp_rs_pd, temp_rs_pa, temp_rs_da,
        temp_rs_tpa, temp_rs_tda, temp_rs_pkb, temp_rs_bbn, temp_rs_end,
        temp_rs_latest_history;

    CREATE TEMP TABLE temp_rs_bn ON COMMIT DROP AS
    SELECT DISTINCT b.idbend
    FROM masterbendahara b
    LEFT JOIN masterpegawai p ON b.idpegawai = p.idpegawai
    WHERE p.idupt = (SELECT mp.idupt FROM masterpegawai mp WHERE mp.idpegawai = p_idpegawai);

    CREATE TEMP TABLE temp_rs_pd ON COMMIT DROP AS
    SELECT d.*
    FROM transpendataandet d
    WHERE d.nokohir IN (
        SELECT DISTINCT s.nokohir
        FROM transpembayaran s
        WHERE right(coalesce(s.keterangan, ''), 6) BETWEEN right(coalesce(p_awal, ''), 6) AND right(coalesce(p_akhir, ''), 6)
          AND left(coalesce(s.keterangan, ''), 2) = v_prefix
    );

    CREATE TEMP TABLE temp_rs_pa ON COMMIT DROP AS
    SELECT
        op.wpid,
        j.kdrek::varchar AS rek,
        'P'::varchar AS jns,
        (
            CASE
                WHEN v_ops = 'S' THEN sum(sp.jmlbayar)
                WHEN v_ops = 'K' THEN sum(op.vwopskota)
                WHEN coalesce(sum(op.vwopsprov), 0) + coalesce(sum(op.vwopskota), 0) = 0 THEN sum(sp.jmlbayar)
                ELSE sum(op.vwopsprov)
            END
        )::numeric AS ini,
        sp.keterangan::varchar AS notice,
        j.nmjnspendapatan::varchar AS jp,
        (
            left(dtl.transid, 1) || '1.' || jh.nmjnspendapatan ||
            CASE WHEN left(dtl.transid, 1) = '2' THEN right(dtl.transid, 1) ELSE '' END
        )::varchar AS jph,
        op.namabadan::varchar AS namabadan,
        op.obn::varchar AS obn,
        op.vwplat::varchar AS vwplat
    FROM transpembayaran sp
    LEFT JOIN report_penetapanomzet_cache op ON sp.nokohir = op.nokohir AND sp.idkohir = op.idkohir
    LEFT JOIN masterjnspendapatan j ON j.kdrek = op.koderek
    LEFT JOIN masterjnspendapatan jh ON j.parentid = jh.idjnsd
    LEFT JOIN temp_rs_pd dtl ON sp.nokohir = dtl.nokohir
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND j.stberharga = 'S'
      AND right(coalesce(sp.keterangan, ''), 6) BETWEEN right(coalesce(p_awal, ''), 6) AND right(coalesce(p_akhir, ''), 6)
      AND left(coalesce(sp.keterangan, ''), 2) = v_prefix
      AND sp.idbend IN (SELECT idbend FROM temp_rs_bn)
    GROUP BY j.kdrek, sp.keterangan, op.vwplat, op.wpid, j.nmjnspendapatan,
        jh.nmjnspendapatan, op.obn, dtl.transid, op.namabadan;

    CREATE TEMP TABLE temp_rs_da ON COMMIT DROP AS
    SELECT
        op.wpid,
        jd.kdrek::varchar AS rek,
        'D'::varchar AS jns,
        (
            CASE
                WHEN v_ops = 'S' THEN sum(sp.jmlbayardenda)
                WHEN v_ops = 'K' THEN sum(op.vwdendaopskota)
                WHEN coalesce(sum(op.vwdendaopsprov), 0) + coalesce(sum(op.vwdendaopskota), 0) = 0 THEN sum(sp.jmlbayardenda)
                ELSE sum(op.vwdendaopsprov)
            END
        )::numeric AS ini,
        sp.keterangan::varchar AS notice,
        jd.nmjnspendapatan::varchar AS jp,
        (
            left(dtl.transid, 1) || '2.' || jd.nmjnspendapatan ||
            CASE WHEN left(dtl.transid, 1) = '2' THEN right(dtl.transid, 1) ELSE '' END
        )::varchar AS jph,
        op.namabadan::varchar AS namabadan,
        op.obn::varchar AS obn,
        op.vwplat::varchar AS vwplat
    FROM transpembayaran sp
    LEFT JOIN report_penetapanomzet_cache op ON sp.nokohir = op.nokohir AND sp.idkohir = op.idkohir
    LEFT JOIN masterjnspendapatan j ON op.idjnsd = j.idjnsd
    LEFT JOIN masterjnspendapatan jd ON j.rekeningdenda = jd.idjnsd::varchar
    LEFT JOIN masterjnspendapatan jh ON jd.parentid = jh.idjnsd
    LEFT JOIN temp_rs_pd dtl ON sp.nokohir = dtl.nokohir
    WHERE jd.kdrek NOT LIKE '4.1.4.07.9%'
      AND jd.kdrek LIKE '4.1.4%'
      AND jd.idjnsd IS NOT NULL
      AND right(coalesce(sp.keterangan, ''), 6) BETWEEN right(coalesce(p_awal, ''), 6) AND right(coalesce(p_akhir, ''), 6)
      AND left(coalesce(sp.keterangan, ''), 2) = v_prefix
      AND sp.jmlbayardenda IS NOT NULL
      AND sp.idbend IN (SELECT idbend FROM temp_rs_bn)
      AND sp.jmlbayardenda > 0
    GROUP BY op.wpid, sp.keterangan, op.obn, jd.kdrek, jd.nmjnspendapatan,
        dtl.transid, jh.nmjnspendapatan, op.namabadan, op.vwplat;

    CREATE TEMP TABLE temp_rs_latest_history ON COMMIT DROP AS
    WITH wpids AS (
        SELECT DISTINCT wpid
        FROM temp_rs_pa
        WHERE obn = wpid::varchar
    )
    SELECT DISTINCT ON (h.idwp)
        h.idwp AS wpid,
        h.objekbadanno || repeat(' ', 10) || 'lama' AS hist_obn
    FROM vw_history h
    JOIN wpids w ON w.wpid = h.idwp
    ORDER BY h.idwp, h.dateupdhist DESC;

    CREATE TEMP TABLE temp_rs_tpa ON COMMIT DROP AS
    SELECT
        v.rek, v.jns, coalesce(v.ini, 0)::numeric AS ini, v.notice, v.jp, v.jph,
        v.namabadan, v.vwplat,
        CASE WHEN v.obn = v.wpid::varchar THEN coalesce(lh.hist_obn, '') ELSE v.obn END::varchar AS obn
    FROM temp_rs_pa v
    LEFT JOIN temp_rs_latest_history lh ON lh.wpid = v.wpid;

    CREATE TEMP TABLE temp_rs_tda ON COMMIT DROP AS
    SELECT
        v.rek, v.jns, coalesce(v.ini, 0)::numeric AS ini, v.notice, v.jp, v.jph,
        v.namabadan, v.vwplat, v.obn
    FROM temp_rs_da v;

    UPDATE temp_rs_tpa
    SET obn = public.vnp(obn) || CASE WHEN obn LIKE '%lama' THEN ' nopol lama' ELSE '' END;

    CREATE TEMP TABLE temp_rs_pkb ON COMMIT DROP AS
    SELECT coalesce(d.ini, 0)::numeric AS denda, p.*
    FROM temp_rs_tpa p
    LEFT JOIN temp_rs_tda d ON p.notice || left(p.jph, 1) = d.notice || left(d.jph, 1)
    WHERE left(p.jph, 1) = '1';

    CREATE TEMP TABLE temp_rs_bbn ON COMMIT DROP AS
    SELECT coalesce(d.ini, 0)::numeric AS denda, p.*
    FROM temp_rs_tpa p
    LEFT JOIN temp_rs_tda d ON p.notice || left(p.jph, 1) = d.notice || left(d.jph, 1)
    WHERE left(p.jph, 1) = '2';

    CREATE TEMP TABLE temp_rs_end ON COMMIT DROP AS
    SELECT
        coalesce(b.ini, 0)::numeric AS bbn,
        coalesce(b.denda, 0)::numeric AS bbndenda,
        coalesce(p.denda, 0)::numeric AS denda,
        p.rek, p.jns, p.ini, p.notice, p.jp, p.jph, p.namabadan, p.vwplat, p.obn
    FROM temp_rs_pkb p
    LEFT JOIN temp_rs_bbn b ON p.notice = b.notice
    UNION ALL
    SELECT
        0::numeric,
        0::numeric,
        0::numeric,
        ''::varchar,
        'P'::varchar,
        0::numeric,
        (v_prefix || substring(coalesce(p_awal, '') from 3 for 2) || lpad(gs.seri::varchar, 6, '0'))::varchar,
        ''::varchar,
        '11.PKB'::varchar,
        ''::varchar,
        ''::varchar,
        ''::varchar
    FROM generate_series(v_seri_awal, v_seri_akhir) AS gs(seri)
    WHERE lpad(gs.seri::varchar, 6, '0') NOT IN (
        SELECT right(notice, 6)
        FROM temp_rs_pkb
    );

    RETURN QUERY
    SELECT
        e.bbn, e.bbndenda, e.denda, e.rek, e.jns, e.ini, e.notice, e.jp, e.jph,
        e.namabadan, e.vwplat, e.obn,
        v_jth::varchar AS jtahu, v_nmth::varchar AS nmtahu, v_npth::varchar AS nptahu, v_pth::varchar AS ptahu,
        v_jbn::varchar AS jbend, v_nmbn::varchar AS nmbend, v_npbn::varchar AS npbend, v_pbn::varchar AS pbend,
        v_ttd::varchar AS ttd
    FROM temp_rs_end e
    ORDER BY right(e.notice, 6);
END;
$function$;
