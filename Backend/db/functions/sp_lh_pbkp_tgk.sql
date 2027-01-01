CREATE OR REPLACE FUNCTION public.sp_lh_pbkp_tgk(
    p_idtahu character varying,
    p_idbend integer,
    p_badan1 character varying,
    p_pemda1 character varying,
    p_alamat1 character varying,
    p_telepon1 character varying,
    p_kota1 character varying,
    p_harini timestamp without time zone,
    p_cek character
)
RETURNS TABLE(
    urut integer,
    rek character varying,
    jns character varying,
    ini numeric,
    notice character varying,
    skp character varying,
    jp character varying,
    jph character varying,
    namabadan character varying,
    vwau character varying,
    obn character varying,
    vwplat character varying,
    p11 numeric,
    p211 numeric,
    p212 numeric,
    p31 numeric,
    d12 numeric,
    d221 numeric,
    d222 numeric,
    d32 numeric,
    denda numeric,
    jab_tahu character varying,
    nm_tahu character varying,
    nip_tahu character varying,
    pkt_tahu character varying,
    jab_bend character varying,
    nm_bend character varying,
    nip_bend character varying,
    pkt_bend character varying,
    pyl numeric,
    dyl numeric,
    upl numeric,
    udl numeric,
    tyl numeric,
    jk integer,
    js integer,
    jn integer,
    fpp integer,
    fpd integer,
    fb1p integer,
    fb1d integer,
    fb2p integer,
    fb2d integer,
    fsp integer,
    fsd integer
)
LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_ops character(1);
    v_idtahu character varying;
    v_jth character varying(50) := '';
    v_nmth character varying(50) := '';
    v_npth character varying(50) := '';
    v_pth character varying(50) := '';
    v_jbn character varying(50) := '';
    v_nmbn character varying(50) := '';
    v_npbn character varying(50) := '';
    v_pbn character varying(50) := '';
    v_fpp integer := 0;
    v_fpd integer := 0;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    v_ops := left(coalesce(p_idtahu, ''), 1);
    v_idtahu := replace(replace(replace(coalesce(p_idtahu, ''), 'S', ''), 'P', ''), 'K', '');

    DROP TABLE IF EXISTS temp_tgk_bn, temp_tgk_pd, temp_tgk_pa, temp_tgk_da,
        temp_tgk_tpa, temp_tgk_tda, temp_tgk_tp, temp_tgk_td, temp_tgk_ini,
        temp_tgk_jml, temp_tgk_gab, temp_tgk_his, temp_tgk_end;

    IF v_idtahu ~ '^[0-9]+$' THEN
        SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, ''), coalesce(p.pangkat, '')
        INTO v_jth, v_nmth, v_npth, v_pth
        FROM masterpegawai p
        WHERE p.idpegawai = v_idtahu::integer;
    END IF;

    SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, ''), coalesce(p.pangkat, '')
    INTO v_jbn, v_nmbn, v_npbn, v_pbn
    FROM masterpegawai p
    WHERE p.idpegawai = p_idbend;

    CREATE TEMP TABLE temp_tgk_bn ON COMMIT DROP AS
    SELECT DISTINCT b.idbend
    FROM masterbendahara b
    LEFT JOIN masterpegawai p ON b.idpegawai = p.idpegawai
    WHERE p.idupt = (
        SELECT mp.idupt
        FROM masterpegawai mp
        WHERE mp.idpegawai = p_idbend
        LIMIT 1
    );

    CREATE TEMP TABLE temp_tgk_pd ON COMMIT DROP AS
    SELECT d.*
    FROM transpendataandet d
    WHERE d.nokohir IN (
        SELECT s.nokohir
        FROM transpembayaran s
        WHERE s.tglbayar = p_harini
    );

    CREATE TEMP TABLE temp_tgk_pa ON COMMIT DROP AS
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
        sp.idkohir::varchar AS skp,
        j.nmjnspendapatan::varchar AS jp,
        (
            left(dtl.transid, 1) || '1.' || jh.nmjnspendapatan ||
            CASE WHEN left(dtl.transid, 1) = '2' THEN right(dtl.transid, 1) ELSE '' END
        )::varchar AS jph,
        op.namabadan::varchar AS namabadan,
        op.vwau::varchar AS vwau,
        op.obn::varchar AS obn,
        op.vwplat::varchar AS vwplat
    FROM transpembayaran sp
    LEFT JOIN report_penetapanomzet_cache op ON sp.nokohir = op.nokohir AND sp.idkohir = op.idkohir
    LEFT JOIN masterjnspendapatan j ON j.kdrek = op.koderek
    LEFT JOIN masterjnspendapatan jh ON j.parentid = jh.idjnsd
    LEFT JOIN temp_tgk_pd dtl ON sp.nokohir = dtl.nokohir
    WHERE j.kdrek LIKE '4.1.1.01%'
      AND op.tgljatuhtempo < sp.tglbayar::date
      AND op.masaakhir < sp.tglbayar::date
      AND j.stberharga = 'S'
      AND sp.tglbayar = p_harini
      AND sp.idbend IN (SELECT b.idbend FROM temp_tgk_bn b)
    GROUP BY j.kdrek, op.obn, sp.keterangan, op.vwplat, op.vwau, op.wpid,
        j.nmjnspendapatan, jh.nmjnspendapatan, sp.idkohir, dtl.transid,
        op.namabadan;

    DELETE FROM temp_tgk_pd
    WHERE nokohir IN (
        SELECT s.nokohir
        FROM temp_tgk_pa p
        LEFT JOIN transdatakohir n ON p.skp = n.idkohir::varchar
        LEFT JOIN transpembayaran s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND right(s.keterangan, 8) = '00000000'
    );

    DELETE FROM temp_tgk_pa
    WHERE skp IN (
        SELECT p.skp
        FROM temp_tgk_pa p
        LEFT JOIN transdatakohir n ON p.skp = n.idkohir::varchar
        LEFT JOIN transpembayaran s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND right(s.keterangan, 8) = '00000000'
    );

    CREATE TEMP TABLE temp_tgk_da ON COMMIT DROP AS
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
        sp.idkohir::varchar AS skp,
        jd.nmjnspendapatan::varchar AS jp,
        (
            left(dtl.transid, 1) || '2.' || jd.nmjnspendapatan ||
            CASE WHEN left(dtl.transid, 1) = '2' THEN right(dtl.transid, 1) ELSE '' END
        )::varchar AS jph,
        op.namabadan::varchar AS namabadan,
        op.vwau::varchar AS vwau,
        op.obn::varchar AS obn,
        op.vwplat::varchar AS vwplat
    FROM transpembayaran sp
    LEFT JOIN report_penetapanomzet_cache op ON sp.nokohir = op.nokohir AND sp.idkohir = op.idkohir
    LEFT JOIN masterjnspendapatan j ON op.idjnsd = j.idjnsd
    LEFT JOIN masterjnspendapatan jd ON j.rekeningdenda = jd.idjnsd::varchar
    LEFT JOIN masterjnspendapatan jh ON jd.parentid = jh.idjnsd
    LEFT JOIN temp_tgk_pd dtl ON sp.nokohir = dtl.nokohir
    WHERE sp.tglbayar = p_harini
      AND sp.jmlbayardenda > 0
      AND sp.jmlbayardenda IS NOT NULL
      AND jd.kdrek LIKE '4.1.4%'
      AND jd.idjnsd IS NOT NULL
      AND sp.idbend IN (SELECT b.idbend FROM temp_tgk_bn b)
      AND op.masaakhir < sp.tglbayar::date
      AND op.tgljatuhtempo < sp.tglbayar::date
    GROUP BY op.wpid, sp.keterangan, sp.idkohir, jd.kdrek, dtl.transid,
        op.obn, op.vwplat, jd.nmjnspendapatan, op.namabadan, op.vwau,
        jh.nmjnspendapatan;

    CREATE TEMP TABLE temp_tgk_tpa ON COMMIT DROP AS
    SELECT
        v.rek,
        v.jns,
        coalesce(v.ini, 0)::numeric AS ini,
        v.notice,
        v.skp,
        v.jp,
        v.jph,
        v.namabadan,
        CASE
            WHEN v.obn = v.wpid::varchar THEN coalesce((
                SELECT h.vw_al_usaha
                FROM vw_history h
                WHERE h.idwp = v.wpid
                ORDER BY h.dateupdhist DESC
                LIMIT 1
            ), '')
            ELSE v.vwau
        END::varchar AS vwau,
        CASE
            WHEN v.obn = v.wpid::varchar THEN coalesce((
                SELECT h.objekbadanno || repeat(' ', 10) || 'lama'
                FROM masterhistory h
                WHERE h.idwp = v.wpid
                ORDER BY h.dateupdhist DESC
                LIMIT 1
            ), '')
            ELSE v.obn
        END::varchar AS obn,
        v.vwplat
    FROM temp_tgk_pa v;

    CREATE TEMP TABLE temp_tgk_tda ON COMMIT DROP AS
    SELECT
        v.rek,
        v.jns,
        coalesce(v.ini, 0)::numeric AS ini,
        v.notice,
        v.skp,
        v.jp,
        v.jph,
        v.namabadan,
        v.vwau,
        v.obn,
        v.vwplat
    FROM temp_tgk_da v;

    DELETE FROM temp_tgk_tda
    WHERE skp IN (
        SELECT p.skp
        FROM temp_tgk_pa p
        LEFT JOIN transdatakohir n ON p.skp = n.idkohir::varchar
        LEFT JOIN transpembayaran s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND right(s.keterangan, 8) = '00000000'
    );

    UPDATE temp_tgk_tpa
    SET obn = public.vnp(obn) || CASE WHEN obn LIKE '%lama' THEN ' nopol lama' ELSE '' END;

    UPDATE temp_tgk_tpa t
    SET
        namabadan = coalesce(o.namabadan, t.namabadan),
        vwau = coalesce(o.vwau, t.vwau)
    FROM public.report_rekap_hari_override o
    WHERE o.report_date = p_harini::date
      AND o.notice = t.notice
      AND o.skp = t.skp
      AND o.obn = t.obn
      AND o.jph = t.jph;

    CREATE TEMP TABLE temp_tgk_tp ON COMMIT DROP AS
    SELECT
        p.*,
        coalesce((SELECT sum(t.ini) FROM temp_tgk_tpa t WHERE t.jph = '11.PKB'), 0)::numeric AS p11,
        0::numeric AS p211,
        0::numeric AS p212,
        0::numeric AS p31,
        coalesce((SELECT sum(t.ini) FROM temp_tgk_tda t WHERE t.jph = '12.Denda PKB'), 0)::numeric AS d12,
        0::numeric AS d221,
        0::numeric AS d222,
        0::numeric AS d32
    FROM temp_tgk_tpa p;

    CREATE TEMP TABLE temp_tgk_td ON COMMIT DROP AS
    SELECT
        d.*,
        coalesce((SELECT sum(t.ini) FROM temp_tgk_tpa t WHERE t.jph = '11.PKB'), 0)::numeric AS p11,
        0::numeric AS p211,
        0::numeric AS p212,
        0::numeric AS p31,
        coalesce((SELECT sum(t.ini) FROM temp_tgk_tda t WHERE t.jph = '12.Denda PKB'), 0)::numeric AS d12,
        0::numeric AS d221,
        0::numeric AS d222,
        0::numeric AS d32
    FROM temp_tgk_tda d;

    CREATE TEMP TABLE temp_tgk_ini ON COMMIT DROP AS
    SELECT p.*, coalesce(d.ini, 0)::numeric AS denda
    FROM temp_tgk_tp p
    LEFT JOIN temp_tgk_td d ON p.notice || p.skp || left(p.jph, 1) = d.notice || d.skp || left(d.jph, 1);

    CREATE TEMP TABLE temp_tgk_jml (
        urut integer GENERATED ALWAYS AS IDENTITY,
        rek character varying(100)
    ) ON COMMIT DROP;

    INSERT INTO temp_tgk_jml (rek)
    SELECT DISTINCT i.rek
    FROM temp_tgk_ini i
    ORDER BY i.rek;

    CREATE TEMP TABLE temp_tgk_gab ON COMMIT DROP AS
    SELECT j.urut, i.*
    FROM temp_tgk_jml j
    LEFT JOIN temp_tgk_ini i ON j.rek = i.rek;

    SELECT coalesce(count(DISTINCT g.obn) FILTER (WHERE g.jph = '11.PKB' AND g.ini > 0), 0)
    INTO v_fpp
    FROM temp_tgk_gab g;

    SELECT coalesce(count(DISTINCT g.obn) FILTER (WHERE g.jph = '11.PKB' AND g.denda > 0), 0)
    INTO v_fpd
    FROM temp_tgk_gab g;

    CREATE TEMP TABLE temp_tgk_his ON COMMIT DROP AS
    SELECT DISTINCT h.namabadan, h.objekbadanno, h.lastskp, h.vw_al_usaha
    FROM vw_history h
    WHERE h.vw_kdjhist IN ('hw1', 'jb1')
      AND h.lastskp || h.objekbadanno IN (
          SELECT DISTINCT g.skp || replace(g.obn, ' ', '')
          FROM temp_tgk_gab g
      )
      AND replace(replace(replace(h.namabadan, ',', ''), '.', ''), ' ', '') NOT IN (
          SELECT DISTINCT replace(replace(replace(g.namabadan, ',', ''), '.', ''), ' ', '')
          FROM temp_tgk_gab g
      );

    UPDATE temp_tgk_gab g
    SET
        namabadan = h.namabadan,
        vwau = h.vw_al_usaha
    FROM temp_tgk_his h
    WHERE h.objekbadanno = replace(g.obn, ' ', '')
      AND h.lastskp = g.skp;

    CREATE TEMP TABLE temp_tgk_end ON COMMIT DROP AS
    SELECT
        g.*,
        v_jth::varchar AS jab_tahu,
        v_nmth::varchar AS nm_tahu,
        v_npth::varchar AS nip_tahu,
        v_pth::varchar AS pkt_tahu,
        v_jbn::varchar AS jab_bend,
        v_nmbn::varchar AS nm_bend,
        v_npbn::varchar AS nip_bend,
        v_pbn::varchar AS pkt_bend,
        0::numeric AS pyl,
        0::numeric AS dyl,
        0::numeric AS upl,
        0::numeric AS udl,
        0::numeric AS tyl,
        0::integer AS jk,
        0::integer AS js,
        0::integer AS jn,
        v_fpp::integer AS fpp,
        v_fpd::integer AS fpd,
        0::integer AS fb1p,
        0::integer AS fb1d,
        0::integer AS fb2p,
        0::integer AS fb2d,
        0::integer AS fsp,
        0::integer AS fsd
    FROM temp_tgk_gab g;

    IF v_ops <> 'S' THEN
        DELETE FROM temp_tgk_end e
        WHERE coalesce(e.ini, 0) + coalesce(e.denda, 0) = 0;
    END IF;

    RETURN QUERY
    SELECT
        e.urut::integer,
        e.rek::varchar,
        e.jns::varchar,
        e.ini::numeric,
        e.notice::varchar,
        e.skp::varchar,
        e.jp::varchar,
        e.jph::varchar,
        e.namabadan::varchar,
        e.vwau::varchar,
        e.obn::varchar,
        e.vwplat::varchar,
        e.p11::numeric,
        e.p211::numeric,
        e.p212::numeric,
        e.p31::numeric,
        e.d12::numeric,
        e.d221::numeric,
        e.d222::numeric,
        e.d32::numeric,
        e.denda::numeric,
        e.jab_tahu::varchar,
        e.nm_tahu::varchar,
        e.nip_tahu::varchar,
        e.pkt_tahu::varchar,
        e.jab_bend::varchar,
        e.nm_bend::varchar,
        e.nip_bend::varchar,
        e.pkt_bend::varchar,
        e.pyl::numeric,
        e.dyl::numeric,
        e.upl::numeric,
        e.udl::numeric,
        e.tyl::numeric,
        e.jk::integer,
        e.js::integer,
        e.jn::integer,
        e.fpp::integer,
        e.fpd::integer,
        e.fb1p::integer,
        e.fb1d::integer,
        e.fb2p::integer,
        e.fb2d::integer,
        e.fsp::integer,
        e.fsd::integer
    FROM temp_tgk_end e
    ORDER BY e.jph;
END;
$function$;
