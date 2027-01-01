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
    v_idtahu character varying;
    v_upt bigint;
    v_kota character varying := '';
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

    v_start := date_trunc('month', p_harini);
    v_end := v_start + interval '1 month';
    v_ops := left(coalesce(p_idtahu, ''), 1);
    v_idtahu := replace(replace(replace(coalesce(p_idtahu, ''), 'S', ''), 'P', ''), 'K', '');

    SELECT mp.idupt
    INTO v_upt
    FROM public.masterpegawai mp
    WHERE mp.idpegawai = p_idpegawai;

    SELECT coalesce(k.ibukota, p_kota1, ''),
           coalesce(CASE WHEN k.akronim = 'Tidore' THEN 'Tikep' ELSE k.akronim END, '')
    INTO v_ttd, v_kota
    FROM public.masterupt u
    LEFT JOIN public.masterkabkota k ON k.idkabkota = (
        CASE
            WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
            ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
        END
    )
    WHERE u.idupt = v_upt;

    IF v_idtahu ~ '^[0-9]+$' THEN
        SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, ''), coalesce(p.pangkat, '')
        INTO v_jth, v_nmth, v_npth, v_pth
        FROM public.masterpegawai p
        WHERE p.idpegawai = v_idtahu::integer;
    END IF;

    SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, ''), coalesce(p.pangkat, '')
    INTO v_jbn, v_nmbn, v_npbn, v_pbn
    FROM public.masterpegawai p
    WHERE p.idpegawai = p_idpegawai;

    DROP TABLE IF EXISTS temp_rb_bn, temp_rb_pay, temp_rb_pd, temp_rb_omzet,
        temp_rb_invalid, temp_rb_pa, temp_rb_da, temp_rb_tpa, temp_rb_tda,
        temp_rb_pkb, temp_rb_bbn, temp_rb_npk, temp_rb_nbb, temp_rb_latest_history,
        temp_rb_end;

    CREATE TEMP TABLE temp_rb_bn ON COMMIT DROP AS
    SELECT DISTINCT b.idbend
    FROM public.masterbendahara b
    LEFT JOIN public.masterpegawai p ON b.idpegawai = p.idpegawai
    WHERE
        (coalesce(p_alamat1, '') = '1' AND coalesce(p_cek, '') = '')
        OR coalesce(p_cek, '') IN ('W', 'O')
        OR p.idupt = v_upt;

    CREATE INDEX ON temp_rb_bn (idbend);

    CREATE TEMP TABLE temp_rb_pay ON COMMIT DROP AS
    SELECT
        s.*,
        (CASE WHEN k.akronim = 'Tidore' THEN 'Tikep' ELSE k.akronim END)::varchar AS pay_jp
    FROM public.transpembayaran s
    LEFT JOIN public.masterbendahara b ON b.idbend = s.idbend
    LEFT JOIN public.masterpegawai p ON p.idpegawai = b.idpegawai
    LEFT JOIN public.masterupt u ON u.idupt = p.idupt
    LEFT JOIN public.masterkabkota k ON k.idkabkota = (
        CASE
            WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
            ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
        END
    )
    WHERE s.tglbayar >= v_start
      AND s.tglbayar < v_end;

    CREATE INDEX ON temp_rb_pay (nokohir);
    CREATE INDEX ON temp_rb_pay (idkohir);
    CREATE INDEX ON temp_rb_pay (nokohir, idkohir);
    CREATE INDEX ON temp_rb_pay (idbend);
    ANALYZE temp_rb_pay;

    CREATE TEMP TABLE temp_rb_pd ON COMMIT DROP AS
    SELECT d.*
    FROM public.transpendataandet d
    WHERE d.nokohir IN (SELECT DISTINCT p.nokohir FROM temp_rb_pay p);

    CREATE INDEX ON temp_rb_pd (nokohir);
    ANALYZE temp_rb_pd;

    CREATE TEMP TABLE temp_rb_omzet ON COMMIT DROP AS
    SELECT
        o.nokohir,
        o.idkohir,
        o.wpid,
        o.koderek,
        o.idjnsd,
        o.namabadan,
        o.obn,
        o.vwplat,
        o.vwau,
        o.tglpenetapan,
        o.masaakhir,
        o.ownerskr,
        o.vwopsprov,
        o.vwopskota,
        o.vwdendaopsprov,
        o.vwdendaopskota,
        w.nobpkb,
        w.norangka,
        w.nomesin,
        w.tahunbuat,
        coalesce(tar.namatarif, '')::varchar AS tipe,
        coalesce(tar_mr.nmmerk, mr.nmmerk, '')::varchar AS merk,
        coalesce(tar_md.model, md.model, '')::varchar AS model
    FROM public.vw_penetapanomzet o
    JOIN (SELECT DISTINCT nokohir, idkohir FROM temp_rb_pay) p
      ON p.nokohir = o.nokohir
     AND p.idkohir = o.idkohir
    LEFT JOIN public.masterwp w ON w.idwp = o.wpid
    LEFT JOIN LATERAL (
        SELECT mt.*
        FROM public.mastertarif mt
        LEFT JOIN public.jnstarif jt ON jt.kdjnstarif = mt.kdjnstarif
        WHERE mt.tipe = w.tipe
          AND mt.thnbuat = w.tahunbuat
          AND (w.idmerk IS NULL OR w.idmerk = 0 OR mt.idmerk = w.idmerk)
          AND (
              w.jnskendid IS NULL
              OR btrim(w.jnskendid::text) = ''
              OR jt.jnskendid = w.jnskendid
          )
        ORDER BY
            CASE WHEN mt.idmerk = w.idmerk THEN 0 ELSE 1 END,
            mt.idtarif
        LIMIT 1
    ) tar ON true
    LEFT JOIN public.mastermerk mr ON mr.idmerk = w.idmerk
    LEFT JOIN public.mastermerk tar_mr ON tar_mr.idmerk = tar.idmerk
    LEFT JOIN public.jnsmodel md ON md.modelid = w.modelid
    LEFT JOIN public.jnstarif jtarf ON jtarf.kdjnstarif = tar.kdjnstarif
    LEFT JOIN public.jnsmodel tar_md ON tar_md.modelid = jtarf.jnskendid
    WHERE coalesce(p_cek, '') NOT IN ('W', 'O')
       OR o.ownerskr = v_upt;

    CREATE INDEX ON temp_rb_omzet (nokohir);
    CREATE INDEX ON temp_rb_omzet (idkohir);
    CREATE INDEX ON temp_rb_omzet (nokohir, idkohir);
    CREATE INDEX ON temp_rb_omzet (koderek);
    CREATE INDEX ON temp_rb_omzet (idjnsd);
    CREATE INDEX ON temp_rb_omzet (ownerskr);
    ANALYZE temp_rb_omzet;

    CREATE TEMP TABLE temp_rb_invalid ON COMMIT DROP AS
    SELECT DISTINCT o.nokohir
    FROM temp_rb_omzet o
    JOIN public.transdatakohir n ON n.idkohir = o.idkohir
    JOIN temp_rb_pay s ON s.nokohir = o.nokohir
    WHERE n.ntpd IS NULL
      AND right(coalesce(s.keterangan, ''), 8) = '00000000';

    CREATE INDEX ON temp_rb_invalid (nokohir);
    ANALYZE temp_rb_invalid;

    CREATE TEMP TABLE temp_rb_pa ON COMMIT DROP AS
    SELECT
        o.wpid,
        j.kdrek::varchar AS rek,
        'P'::varchar AS jns,
        (
            CASE
                WHEN v_ops = 'S' THEN sum(sp.jmlbayar)
                WHEN v_ops = 'K' THEN sum(o.vwopskota)
                WHEN coalesce(sum(o.vwopsprov), 0) + coalesce(sum(o.vwopskota), 0) = 0 THEN sum(sp.jmlbayar)
                ELSE sum(o.vwopsprov)
            END
        )::numeric AS ini,
        sp.keterangan::varchar AS notice,
        sp.idkohir::varchar AS skp,
        CASE WHEN coalesce(p_cek, '') IN ('W', 'O') THEN coalesce(sp.pay_jp, '') ELSE j.nmjnspendapatan END::varchar AS jp,
        (
            left(dtl.transid, 1) || '1.' || jh.nmjnspendapatan ||
            CASE WHEN left(dtl.transid, 1) = '2' THEN right(dtl.transid, 1) ELSE '' END
        )::varchar AS jph,
        o.vwau::varchar AS vwau,
        o.namabadan::varchar AS namabadan,
        o.obn::varchar AS obn,
        o.vwplat::varchar AS vwplat,
        sp.tglbayar::timestamp AS tglbayar,
        CASE WHEN coalesce(p_cek, '') IN ('W', 'O') THEN o.tglpenetapan::timestamp ELSE sp.tglbayar::timestamp END AS tglpenetapan,
        o.nobpkb::varchar AS nobpkb,
        o.norangka::varchar AS rangka,
        o.nomesin::varchar AS mesin,
        o.tahunbuat::integer AS thnbuat,
        o.tipe::varchar AS tipe,
        o.masaakhir::timestamp AS masaakhir,
        o.merk::varchar AS merk,
        o.model::varchar AS model
    FROM temp_rb_pay sp
    LEFT JOIN temp_rb_omzet o ON sp.nokohir = o.nokohir AND sp.idkohir = o.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.kdrek = o.koderek
    LEFT JOIN public.masterjnspendapatan jh ON j.parentid = jh.idjnsd
    LEFT JOIN temp_rb_pd dtl ON sp.nokohir = dtl.nokohir
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND j.stberharga = 'S'
      AND (
          coalesce(p_cek, '') IN ('W', 'O')
          OR sp.idbend IN (SELECT idbend FROM temp_rb_bn)
      )
      AND NOT EXISTS (SELECT 1 FROM temp_rb_invalid i WHERE i.nokohir = sp.nokohir)
    GROUP BY sp.tglbayar, j.kdrek, sp.keterangan, o.vwplat, o.vwau, o.wpid,
        o.masaakhir, j.nmjnspendapatan, jh.nmjnspendapatan, sp.idkohir, o.obn,
        dtl.transid, o.namabadan, o.tglpenetapan, o.nobpkb, o.norangka,
        o.nomesin, o.tahunbuat, o.tipe, o.merk, o.model, sp.pay_jp;

    CREATE INDEX ON temp_rb_pa (skp);
    CREATE INDEX ON temp_rb_pa (notice);
    CREATE INDEX ON temp_rb_pa (wpid);
    ANALYZE temp_rb_pa;

    DELETE FROM temp_rb_pa p
    WHERE EXISTS (
        SELECT 1
        FROM public.transdatakohir n
        JOIN temp_rb_pay s ON s.idkohir = n.idkohir
        WHERE n.idkohir::varchar = p.skp
          AND n.ntpd IS NULL
          AND right(coalesce(s.keterangan, ''), 8) = '00000000'
    );

    CREATE TEMP TABLE temp_rb_da ON COMMIT DROP AS
    SELECT
        o.wpid,
        jd.kdrek::varchar AS rek,
        'D'::varchar AS jns,
        (
            CASE
                WHEN v_ops = 'S' THEN sum(sp.jmlbayardenda)
                WHEN v_ops = 'K' THEN sum(o.vwdendaopskota)
                WHEN coalesce(sum(o.vwdendaopsprov), 0) + coalesce(sum(o.vwdendaopskota), 0) = 0 THEN sum(sp.jmlbayardenda)
                ELSE sum(o.vwdendaopsprov)
            END
        )::numeric AS ini,
        sp.keterangan::varchar AS notice,
        sp.idkohir::varchar AS skp,
        CASE WHEN coalesce(p_cek, '') IN ('W', 'O') THEN coalesce(sp.pay_jp, '') ELSE jd.nmjnspendapatan END::varchar AS jp,
        (
            left(dtl.transid, 1) || '2.' || jd.nmjnspendapatan ||
            CASE WHEN left(dtl.transid, 1) = '2' THEN right(dtl.transid, 1) ELSE '' END
        )::varchar AS jph,
        o.vwau::varchar AS vwau,
        o.namabadan::varchar AS namabadan,
        o.obn::varchar AS obn,
        o.vwplat::varchar AS vwplat,
        sp.tglbayar::timestamp AS tglbayar,
        CASE WHEN coalesce(p_cek, '') IN ('W', 'O') THEN o.tglpenetapan::timestamp ELSE sp.tglbayar::timestamp END AS tglpenetapan,
        ''::varchar AS nobpkb,
        ''::varchar AS rangka,
        ''::varchar AS mesin,
        0::integer AS thnbuat,
        ''::varchar AS tipe,
        o.masaakhir::timestamp AS masaakhir,
        ''::varchar AS merk,
        ''::varchar AS model
    FROM temp_rb_pay sp
    LEFT JOIN temp_rb_omzet o ON sp.nokohir = o.nokohir AND sp.idkohir = o.idkohir
    LEFT JOIN public.masterjnspendapatan j ON o.idjnsd = j.idjnsd
    LEFT JOIN public.masterjnspendapatan jd ON j.rekeningdenda = jd.idjnsd::varchar
    LEFT JOIN public.masterjnspendapatan jh ON jd.parentid = jh.idjnsd
    LEFT JOIN temp_rb_pd dtl ON sp.nokohir = dtl.nokohir
    WHERE jd.kdrek NOT LIKE '4.1.4.07.9%'
      AND jd.kdrek LIKE '4.1.4%'
      AND jd.idjnsd IS NOT NULL
      AND sp.jmlbayardenda IS NOT NULL
      AND sp.jmlbayardenda > 0
      AND (
          coalesce(p_cek, '') IN ('W', 'O')
          OR sp.idbend IN (SELECT idbend FROM temp_rb_bn)
      )
      AND NOT EXISTS (SELECT 1 FROM temp_rb_invalid i WHERE i.nokohir = sp.nokohir)
    GROUP BY sp.tglbayar, o.wpid, sp.keterangan, sp.idkohir, jd.kdrek,
        jd.nmjnspendapatan, dtl.transid, jh.nmjnspendapatan, o.vwau,
        o.namabadan, o.tglpenetapan, o.vwplat, o.obn, o.masaakhir, sp.pay_jp;

    CREATE INDEX ON temp_rb_da (skp);
    CREATE INDEX ON temp_rb_da (notice);
    ANALYZE temp_rb_da;

    DELETE FROM temp_rb_da d
    WHERE EXISTS (
        SELECT 1
        FROM temp_rb_pa p
        JOIN public.transdatakohir n ON n.idkohir::varchar = p.skp
        JOIN temp_rb_pay s ON s.idkohir = n.idkohir
        WHERE p.skp = d.skp
          AND n.ntpd IS NULL
          AND right(coalesce(s.keterangan, ''), 8) = '00000000'
    );

    CREATE TEMP TABLE temp_rb_latest_history ON COMMIT DROP AS
    WITH wpids AS (
        SELECT DISTINCT wpid
        FROM temp_rb_pa
        WHERE obn = wpid::varchar
    )
    SELECT DISTINCT ON (h.idwp)
        h.idwp AS wpid,
        h.vw_al_usaha,
        h.objekbadanno || repeat(' ', 10) || 'lama' AS hist_obn
    FROM public.vw_history h
    JOIN wpids w ON w.wpid = h.idwp
    ORDER BY h.idwp, h.dateupdhist DESC;

    CREATE TEMP TABLE temp_rb_tpa ON COMMIT DROP AS
    SELECT
        v.rek, v.jns, coalesce(v.ini, 0)::numeric AS ini, v.notice, v.skp,
        v.jp, v.jph, v.namabadan, v.tipe, v.model, v.merk, v.nobpkb, v.rangka,
        v.mesin, v.thnbuat,
        CASE WHEN v.obn = v.wpid::varchar THEN coalesce(lh.vw_al_usaha, '') ELSE v.vwau END::varchar AS vwau,
        v.tglbayar, v.tglpenetapan, v.masaakhir, v.vwplat,
        CASE WHEN v.obn = v.wpid::varchar THEN coalesce(lh.hist_obn, '') ELSE v.obn END::varchar AS obn
    FROM temp_rb_pa v
    LEFT JOIN temp_rb_latest_history lh ON lh.wpid = v.wpid;

    CREATE TEMP TABLE temp_rb_tda ON COMMIT DROP AS
    SELECT
        v.rek, v.jns, coalesce(v.ini, 0)::numeric AS ini, v.notice, v.skp,
        v.jp, v.jph, v.namabadan, v.tipe, v.model, v.merk, v.nobpkb, v.rangka,
        v.mesin, v.thnbuat, v.vwau, v.tglbayar, v.tglpenetapan, v.masaakhir,
        v.vwplat, v.obn
    FROM temp_rb_da v;

    UPDATE temp_rb_tpa
    SET obn = public.vnp(obn) || CASE WHEN obn LIKE '%lama' THEN ' nopol lama' ELSE '' END;

    CREATE TEMP TABLE temp_rb_pkb ON COMMIT DROP AS
    SELECT coalesce(d.ini, 0)::numeric AS denda, p.*
    FROM temp_rb_tpa p
    LEFT JOIN temp_rb_tda d ON p.notice || p.skp || left(p.jph, 1) = d.notice || d.skp || left(d.jph, 1)
    WHERE left(p.jph, 1) = '1';

    CREATE TEMP TABLE temp_rb_bbn ON COMMIT DROP AS
    SELECT coalesce(d.ini, 0)::numeric AS denda, p.*
    FROM temp_rb_tpa p
    LEFT JOIN temp_rb_tda d ON p.notice || p.skp || left(p.jph, 1) = d.notice || d.skp || left(d.jph, 1)
    WHERE left(p.jph, 1) = '2';

    IF coalesce(p_cek, '') = 'L' THEN
        DELETE FROM temp_rb_pkb p
        USING temp_rb_omzet o
        WHERE o.idkohir::varchar = p.skp
          AND o.ownerskr = v_upt;

        DELETE FROM temp_rb_bbn b
        USING temp_rb_omzet o
        WHERE o.idkohir::varchar = b.skp
          AND o.ownerskr = v_upt;
    ELSIF coalesce(p_cek, '') = 'O' THEN
        DELETE FROM temp_rb_pkb WHERE jp = v_kota;
        DELETE FROM temp_rb_bbn WHERE jp = v_kota;
    END IF;

    CREATE TEMP TABLE temp_rb_npk (
        skp character varying,
        kodebank character varying,
        cnl character varying
    ) ON COMMIT DROP;

    CREATE TEMP TABLE temp_rb_nbb (
        skp character varying,
        kodebank character varying,
        cnl character varying
    ) ON COMMIT DROP;

    IF (
        (coalesce(p_cek, '') = '' AND coalesce(p_alamat1, '') <> '')
        OR (coalesce(p_cek, '') = 'W' AND coalesce(p_alamat1, '') <> '')
    ) THEN
        INSERT INTO temp_rb_npk
        SELECT DISTINCT p.skp, n.idbank,
            chr(13) || CASE WHEN n.idbank = '000' THEN 'Signal' ELSE 'Espay' END
        FROM temp_rb_pkb p
        JOIN public.transdatakohir n ON n.idkohir::varchar = p.skp
        WHERE n.idbank <> '131';

        INSERT INTO temp_rb_nbb
        SELECT DISTINCT b.skp, n.idbank,
            chr(13) || CASE WHEN n.idbank = '000' THEN 'Signal' ELSE 'Espay' END
        FROM temp_rb_bbn b
        JOIN public.transdatakohir n ON n.idkohir::varchar = b.skp
        WHERE n.idbank <> '131';

        IF p_alamat1 = '0' THEN
            DELETE FROM temp_rb_pkb p WHERE p.skp IN (SELECT n.skp FROM temp_rb_npk n);
            DELETE FROM temp_rb_bbn b WHERE b.skp IN (SELECT n.skp FROM temp_rb_nbb n);
        ELSE
            DELETE FROM temp_rb_pkb p WHERE p.skp NOT IN (SELECT n.skp FROM temp_rb_npk n);
            DELETE FROM temp_rb_bbn b WHERE b.skp NOT IN (SELECT n.skp FROM temp_rb_nbb n);
        END IF;
    END IF;

    CREATE TEMP TABLE temp_rb_end ON COMMIT DROP AS
    SELECT
        coalesce(b.ini, 0)::numeric AS bbn,
        coalesce(b.denda, 0)::numeric AS bbndenda,
        coalesce(p.denda, 0)::numeric AS denda,
        p.rek, p.jns, p.ini, p.notice,
        (p.skp || coalesce((SELECT n.cnl FROM temp_rb_npk n WHERE n.skp = p.skp LIMIT 1), ''))::varchar AS skp,
        p.jp, p.jph, p.namabadan, p.tipe, p.model, p.merk, p.nobpkb, p.rangka,
        p.mesin, p.thnbuat, p.vwau, p.tglbayar, p.tglpenetapan, p.masaakhir,
        p.vwplat, p.obn,
        v_jth::varchar AS jtahu,
        v_nmth::varchar AS nmtahu,
        v_npth::varchar AS nptahu,
        v_pth::varchar AS ptahu,
        v_jbn::varchar AS jbend,
        v_nmbn::varchar AS nmbend,
        v_npbn::varchar AS npbend,
        v_pbn::varchar AS pbend,
        v_ttd::varchar AS ttd
    FROM temp_rb_pkb p
    LEFT JOIN temp_rb_bbn b ON p.skp = b.skp AND p.notice = b.notice;

    IF v_ops <> 'S' THEN
        DELETE FROM temp_rb_end
        WHERE coalesce(ini, 0) + coalesce(denda, 0) + coalesce(bbn, 0) + coalesce(bbndenda, 0) = 0;
    END IF;

    RETURN QUERY
    SELECT e.*
    FROM temp_rb_end e;
END;
$function$;
