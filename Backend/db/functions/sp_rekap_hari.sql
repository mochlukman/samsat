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
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    v_ops := left(coalesce(p_idtahu, ''), 1);
    v_idtahu := replace(replace(replace(coalesce(p_idtahu, ''), 'S', ''), 'P', ''), 'K', '');

    DROP TABLE IF EXISTS temp_rh_bn, temp_rh_pd, temp_rh_pa, temp_rh_da,
        temp_rh_tpa, temp_rh_tda, temp_rh_pkb, temp_rh_bbn, temp_rh_latest_history;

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

    CREATE TEMP TABLE temp_rh_bn ON COMMIT DROP AS
    SELECT DISTINCT b.idbend
    FROM masterbendahara b
    LEFT JOIN masterpegawai p ON b.idpegawai = p.idpegawai
    WHERE
        (coalesce(p_alamat1, '') = '1' AND coalesce(p_cek, '') = '')
        OR coalesce(p_cek, '') IN ('W', 'O')
        OR p.idupt = (SELECT mp.idupt FROM masterpegawai mp WHERE mp.idpegawai = p_idpegawai);

    CREATE TEMP TABLE temp_rh_pd ON COMMIT DROP AS
    SELECT d.*
    FROM transpendataandet d
    WHERE d.nokohir IN (
        SELECT s.nokohir
        FROM transpembayaran s
        WHERE s.tglbayar = p_harini
    );

    CREATE TEMP TABLE temp_rh_pa ON COMMIT DROP AS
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
        op.vwau::varchar AS vwau,
        op.namabadan::varchar AS namabadan,
        op.obn::varchar AS obn,
        op.vwplat::varchar AS vwplat,
        sp.tglbayar::timestamp AS tglbayar,
        op.tglpenetapan::timestamp AS tglpenetapan,
        w.nobpkb::varchar AS nobpkb,
        w.norangka::varchar AS rangka,
        w.nomesin::varchar AS mesin,
        w.tahunbuat::integer AS thnbuat,
        coalesce(tar.namatarif, '')::varchar AS tipe,
        op.masaakhir::timestamp AS masaakhir,
        coalesce(tar_mr.nmmerk, mr.nmmerk, '')::varchar AS merk,
        coalesce(tar_md.model, md.model, '')::varchar AS model
    FROM transpembayaran sp
    LEFT JOIN report_penetapanomzet_cache op ON sp.nokohir = op.nokohir AND sp.idkohir = op.idkohir
    LEFT JOIN masterjnspendapatan j ON j.kdrek = op.koderek
    LEFT JOIN masterjnspendapatan jh ON j.parentid = jh.idjnsd
    LEFT JOIN temp_rh_pd dtl ON sp.nokohir = dtl.nokohir
    LEFT JOIN masterwp w ON op.wpid = w.idwp
    LEFT JOIN LATERAL (
        SELECT mt.*
        FROM mastertarif mt
        WHERE mt.tipe = w.tipe
          AND mt.thnbuat = w.tahunbuat
          AND (w.idmerk IS NULL OR w.idmerk = 0 OR mt.idmerk = w.idmerk)
          AND (
              w.jnskendid IS NULL
              OR btrim(w.jnskendid::text) = ''
              OR mt.kdjnstarif = public.rep(w.jnskendid)
          )
        ORDER BY
            CASE WHEN mt.idmerk = w.idmerk THEN 0 ELSE 1 END,
            mt.idtarif
        LIMIT 1
    ) tar ON true
    LEFT JOIN mastermerk mr ON mr.idmerk = w.idmerk
    LEFT JOIN mastermerk tar_mr ON tar_mr.idmerk = tar.idmerk
    LEFT JOIN jnsmodel md ON md.modelid = w.modelid
    LEFT JOIN jnstarif jtarf ON jtarf.kdjnstarif = tar.kdjnstarif
    LEFT JOIN jnsmodel tar_md ON tar_md.modelid = jtarf.jnskendid
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND j.stberharga = 'S'
      AND sp.tglbayar = p_harini
      AND sp.idbend IN (SELECT idbend FROM temp_rh_bn)
      AND sp.nokohir NOT IN (
          SELECT p.nokohir
          FROM report_penetapanomzet_cache p
          LEFT JOIN transdatakohir n ON p.idkohir = n.idkohir
          LEFT JOIN transpembayaran s ON p.nokohir = s.nokohir
          WHERE n.ntpd IS NULL
            AND right(s.keterangan, 8) = '00000000'
      )
    GROUP BY sp.tglbayar, j.kdrek, sp.keterangan, op.vwplat, op.vwau, op.wpid,
        op.masaakhir, j.nmjnspendapatan, jh.nmjnspendapatan, sp.idkohir, op.obn,
        dtl.transid, op.namabadan, op.tglpenetapan, w.nobpkb, w.norangka,
        w.nomesin, w.tahunbuat, w.idmerk, w.tipe, w.jnskendid, w.modelid,
        tar.namatarif, tar_mr.nmmerk, tar_md.model, mr.nmmerk, md.model;

    CREATE TEMP TABLE temp_rh_da ON COMMIT DROP AS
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
        op.vwau::varchar AS vwau,
        op.namabadan::varchar AS namabadan,
        op.obn::varchar AS obn,
        op.vwplat::varchar AS vwplat,
        sp.tglbayar::timestamp AS tglbayar,
        op.tglpenetapan::timestamp AS tglpenetapan,
        w.nobpkb::varchar AS nobpkb,
        w.norangka::varchar AS rangka,
        w.nomesin::varchar AS mesin,
        w.tahunbuat::integer AS thnbuat,
        coalesce(tar.namatarif, '')::varchar AS tipe,
        op.masaakhir::timestamp AS masaakhir,
        coalesce(tar_mr.nmmerk, mr.nmmerk, '')::varchar AS merk,
        coalesce(tar_md.model, md.model, '')::varchar AS model
    FROM transpembayaran sp
    LEFT JOIN report_penetapanomzet_cache op ON sp.nokohir = op.nokohir AND sp.idkohir = op.idkohir
    LEFT JOIN masterjnspendapatan j ON op.idjnsd = j.idjnsd
    LEFT JOIN masterjnspendapatan jd ON j.rekeningdenda = jd.idjnsd::varchar
    LEFT JOIN masterjnspendapatan jh ON jd.parentid = jh.idjnsd
    LEFT JOIN temp_rh_pd dtl ON sp.nokohir = dtl.nokohir
    LEFT JOIN masterwp w ON op.wpid = w.idwp
    LEFT JOIN LATERAL (
        SELECT mt.*
        FROM mastertarif mt
        WHERE mt.tipe = w.tipe
          AND mt.thnbuat = w.tahunbuat
          AND (w.idmerk IS NULL OR w.idmerk = 0 OR mt.idmerk = w.idmerk)
          AND (
              w.jnskendid IS NULL
              OR btrim(w.jnskendid::text) = ''
              OR mt.kdjnstarif = public.rep(w.jnskendid)
          )
        ORDER BY
            CASE WHEN mt.idmerk = w.idmerk THEN 0 ELSE 1 END,
            mt.idtarif
        LIMIT 1
    ) tar ON true
    LEFT JOIN mastermerk mr ON mr.idmerk = w.idmerk
    LEFT JOIN mastermerk tar_mr ON tar_mr.idmerk = tar.idmerk
    LEFT JOIN jnsmodel md ON md.modelid = w.modelid
    LEFT JOIN jnstarif jtarf ON jtarf.kdjnstarif = tar.kdjnstarif
    LEFT JOIN jnsmodel tar_md ON tar_md.modelid = jtarf.jnskendid
    WHERE sp.tglbayar = p_harini
      AND jd.kdrek NOT LIKE '4.1.4.07.9%'
      AND jd.kdrek LIKE '4.1.4%'
      AND jd.idjnsd IS NOT NULL
      AND sp.jmlbayardenda IS NOT NULL
      AND sp.idbend IN (SELECT idbend FROM temp_rh_bn)
      AND sp.jmlbayardenda > 0
      AND sp.nokohir NOT IN (
          SELECT p.nokohir
          FROM report_penetapanomzet_cache p
          LEFT JOIN transdatakohir n ON p.idkohir = n.idkohir
          LEFT JOIN transpembayaran s ON p.nokohir = s.nokohir
          WHERE n.ntpd IS NULL
            AND right(s.keterangan, 8) = '00000000'
      )
    GROUP BY sp.tglbayar, op.wpid, sp.keterangan, sp.idkohir, jd.kdrek,
        jd.nmjnspendapatan, dtl.transid, jh.nmjnspendapatan, op.vwau,
        op.namabadan, op.tglpenetapan, op.vwplat, op.obn, w.nobpkb, w.norangka,
        w.nomesin, w.tahunbuat, w.idmerk, w.tipe, w.jnskendid, w.modelid,
        op.masaakhir, tar.namatarif, tar_mr.nmmerk, tar_md.model, mr.nmmerk, md.model;

    CREATE TEMP TABLE temp_rh_latest_history ON COMMIT DROP AS
    WITH wpids AS (
        SELECT DISTINCT wpid
        FROM temp_rh_pa
        WHERE obn = wpid::varchar
    )
    SELECT DISTINCT ON (h.idwp)
        h.idwp AS wpid,
        h.vw_al_usaha,
        h.objekbadanno || repeat(' ', 10) || 'lama' AS hist_obn
    FROM vw_history h
    JOIN wpids w ON w.wpid = h.idwp
    ORDER BY h.idwp, h.dateupdhist DESC;

    CREATE TEMP TABLE temp_rh_tpa ON COMMIT DROP AS
    SELECT
        v.rek, v.jns, coalesce(v.ini, 0)::numeric AS ini, v.notice, v.skp,
        v.jp, v.jph, v.namabadan, v.tipe, v.model, v.merk, v.nobpkb, v.rangka,
        v.mesin, v.thnbuat,
        CASE WHEN v.obn = v.wpid::varchar THEN coalesce(lh.vw_al_usaha, '') ELSE v.vwau END::varchar AS vwau,
        v.tglbayar, v.tglpenetapan, v.masaakhir, v.vwplat,
        CASE WHEN v.obn = v.wpid::varchar THEN coalesce(lh.hist_obn, '') ELSE v.obn END::varchar AS obn
    FROM temp_rh_pa v
    LEFT JOIN temp_rh_latest_history lh ON lh.wpid = v.wpid;

    CREATE TEMP TABLE temp_rh_tda ON COMMIT DROP AS
    SELECT
        v.rek, v.jns, coalesce(v.ini, 0)::numeric AS ini, v.notice, v.skp,
        v.jp, v.jph, v.namabadan, v.tipe, v.model, v.merk, v.nobpkb, v.rangka,
        v.mesin, v.thnbuat, v.vwau, v.tglbayar, v.tglpenetapan, v.masaakhir,
        v.vwplat, v.obn
    FROM temp_rh_da v;

    UPDATE temp_rh_tpa
    SET obn = public.vnp(obn) || CASE WHEN obn LIKE '%lama' THEN ' nopol lama' ELSE '' END;

    UPDATE temp_rh_tpa t
    SET
        namabadan = COALESCE(o.namabadan, t.namabadan),
        vwau = COALESCE(o.vwau, t.vwau),
        model = COALESCE(o.model, t.model)
    FROM public.report_rekap_hari_override o
    WHERE o.report_date = p_harini::date
      AND o.notice = t.notice
      AND o.skp = t.skp
      AND o.obn = t.obn
      AND o.jph = t.jph;

    CREATE TEMP TABLE temp_rh_pkb ON COMMIT DROP AS
    SELECT coalesce(d.ini, 0)::numeric AS denda, p.*
    FROM temp_rh_tpa p
    LEFT JOIN temp_rh_tda d ON p.notice || p.skp || left(p.jph, 1) = d.notice || d.skp || left(d.jph, 1)
    WHERE left(p.jph, 1) = '1';

    CREATE TEMP TABLE temp_rh_bbn ON COMMIT DROP AS
    SELECT coalesce(d.ini, 0)::numeric AS denda, p.*
    FROM temp_rh_tpa p
    LEFT JOIN temp_rh_tda d ON p.notice || p.skp || left(p.jph, 1) = d.notice || d.skp || left(d.jph, 1)
    WHERE left(p.jph, 1) = '2';

    IF v_ops <> 'S' THEN
        DELETE FROM temp_rh_pkb WHERE ini + denda = 0;
        DELETE FROM temp_rh_bbn WHERE ini + denda = 0;
    END IF;

    RETURN QUERY
    SELECT
        coalesce(b.ini, 0)::numeric AS bbn,
        coalesce(b.denda, 0)::numeric AS bbndenda,
        coalesce(p.denda, 0)::numeric AS denda,
        p.rek, p.jns, p.ini, p.notice, p.skp, p.jp, p.jph, p.namabadan,
        p.tipe, p.model, p.merk, p.nobpkb, p.rangka, p.mesin, p.thnbuat,
        p.vwau, p.tglbayar, p.tglpenetapan, p.masaakhir, p.vwplat, p.obn,
        v_jth::varchar AS jtahu, v_nmth::varchar AS nmtahu, v_npth::varchar AS nptahu, v_pth::varchar AS ptahu,
        v_jbn::varchar AS jbend, v_nmbn::varchar AS nmbend, v_npbn::varchar AS npbend, v_pbn::varchar AS pbend,
        v_ttd::varchar AS ttd
    FROM temp_rh_pkb p
    LEFT JOIN temp_rh_bbn b ON p.skp = b.skp AND p.notice = b.notice
    WHERE v_ops = 'S' OR coalesce(p.ini, 0) + coalesce(p.denda, 0) + coalesce(b.ini, 0) + coalesce(b.denda, 0) <> 0;
END;
$function$;
