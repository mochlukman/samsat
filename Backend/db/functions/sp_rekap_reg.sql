CREATE OR REPLACE FUNCTION public.sp_rekap_reg_base(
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
    rek character varying,
    jns character varying,
    ini numeric,
    obn character varying,
    bl character varying,
    kdflow character varying,
    jp character varying
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_ops character varying := left(coalesce(p_idtahu, ''), 1);
    v_th integer := extract(year FROM p_harini)::integer;
    v_start timestamp without time zone;
    v_end timestamp without time zone;
    v_upt bigint;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    v_start := make_date(v_th, 1, 1)::timestamp;
    v_end := make_date(v_th + 1, 1, 1)::timestamp;

    SELECT b.idupt
    INTO v_upt
    FROM public.vw_bend b
    WHERE b.idpegawai = p_idpegawai
    LIMIT 1;

    DROP TABLE IF EXISTS temp_rr_up, temp_rr_pd, temp_rr_omzet, temp_rr_ppa, temp_rr_pda,
        temp_rr_pa, temp_rr_da, temp_rr_result;

    CREATE TEMP TABLE temp_rr_pd ON COMMIT DROP AS
    SELECT d.*
    FROM public.transpendataandet d
    WHERE d.nokohir IN (
        SELECT DISTINCT s.nokohir
        FROM public.transpembayaran s
        WHERE s.tglbayar >= v_start
          AND s.tglbayar < v_end
    );

    CREATE INDEX ON temp_rr_pd (nokohir);

    CREATE TEMP TABLE temp_rr_up ON COMMIT DROP AS
    SELECT DISTINCT b.idupt
    FROM public.vw_bend b;

    IF coalesce(p_alamat1, '') = '' THEN
        DELETE FROM temp_rr_up
        WHERE idupt <> v_upt;
    END IF;

    CREATE INDEX ON temp_rr_up (idupt);

    ANALYZE temp_rr_pd;
    ANALYZE temp_rr_up;

    CREATE TEMP TABLE temp_rr_omzet ON COMMIT DROP AS
    SELECT
        o.nokohir,
        o.idkohir,
        o.koderek,
        o.idjnsd,
        o.obn,
        o.kdflow,
        o.ownerskr,
        o.vwopsprov,
        o.vwopskota,
        o.vwdendaopsprov,
        o.vwdendaopskota
    FROM public.vw_penetapanomzet o
    JOIN temp_rr_up u ON u.idupt = o.ownerskr
    WHERE EXISTS (
        SELECT 1
        FROM temp_rr_pd d
        WHERE d.nokohir = o.nokohir
    );

    CREATE INDEX ON temp_rr_omzet (nokohir);
    CREATE INDEX ON temp_rr_omzet (idkohir);
    CREATE INDEX ON temp_rr_omzet (nokohir, idkohir);
    CREATE INDEX ON temp_rr_omzet (koderek);
    CREATE INDEX ON temp_rr_omzet (idjnsd);
    ANALYZE temp_rr_omzet;

    IF coalesce(p_alamat1, '') = '' THEN
        DELETE FROM temp_rr_pd d
        WHERE NOT EXISTS (
            SELECT 1
            FROM temp_rr_omzet o
            WHERE o.nokohir = d.nokohir
        );
        ANALYZE temp_rr_pd;
    END IF;

    CREATE TEMP TABLE temp_rr_ppa ON COMMIT DROP AS
    SELECT
        (
            CASE
                WHEN v_ops = 'S' THEN sum(s.jmlbayar)
                WHEN v_ops = 'K' THEN sum(o.vwopskota)
                WHEN coalesce(sum(o.vwopsprov), 0) + coalesce(sum(o.vwopskota), 0) = 0 THEN sum(s.jmlbayar)
                ELSE sum(o.vwopsprov)
            END
        )::numeric AS jmlbayar,
        o.kdflow::varchar AS kdflow,
        s.idkohir,
        s.nokohir,
        s.tglbayar,
        s.idbend
    FROM public.transpembayaran s
    LEFT JOIN temp_rr_omzet o ON o.nokohir = s.nokohir AND o.idkohir = s.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.kdrek = o.koderek
    LEFT JOIN temp_rr_pd d ON d.nokohir = s.nokohir
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND j.stberharga = 'S'
      AND s.tglbayar >= v_start
      AND s.tglbayar < v_end
      AND d.nokohir IS NOT NULL
    GROUP BY o.kdflow, s.idkohir, s.nokohir, s.tglbayar, s.idbend;

    CREATE INDEX ON temp_rr_ppa (nokohir);
    CREATE INDEX ON temp_rr_ppa (idkohir);
    CREATE INDEX ON temp_rr_ppa (nokohir, idkohir);
    ANALYZE temp_rr_ppa;

    DELETE FROM temp_rr_pd d
    WHERE d.nokohir IN (
        SELECT p.nokohir
        FROM temp_rr_ppa p
        LEFT JOIN public.transdatakohir n ON p.idkohir = n.idkohir
        LEFT JOIN public.transpembayaran s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND s.nokohir IN (SELECT nokohir FROM temp_rr_pd)
          AND right(coalesce(s.keterangan, ''), 8) = '00000000'
    );

    DELETE FROM temp_rr_ppa p
    WHERE p.nokohir IN (
        SELECT x.nokohir
        FROM temp_rr_ppa x
        LEFT JOIN public.transdatakohir n ON x.idkohir = n.idkohir
        LEFT JOIN public.transpembayaran s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND s.nokohir IN (SELECT nokohir FROM temp_rr_pd)
          AND right(coalesce(s.keterangan, ''), 8) = '00000000'
    );

    ANALYZE temp_rr_pd;
    ANALYZE temp_rr_ppa;

    CREATE TEMP TABLE temp_rr_pa ON COMMIT DROP AS
    SELECT
        j.kdrek::varchar AS rek,
        j.nmjnspendapatan::varchar AS jp,
        sum(s.jmlbayar)::numeric AS ini,
        o.obn::varchar AS obn,
        to_char(s.tglbayar, 'YYYYMM')::varchar AS bl,
        s.kdflow::varchar AS kdflow
    FROM temp_rr_ppa s
    LEFT JOIN temp_rr_omzet o ON s.nokohir = o.nokohir AND s.idkohir = o.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.kdrek = o.koderek
    LEFT JOIN temp_rr_pd d ON d.nokohir = s.nokohir
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND d.nokohir IS NOT NULL
      AND j.stberharga = 'S'
      AND s.tglbayar >= v_start
      AND s.tglbayar < v_end
    GROUP BY o.obn, j.kdrek, s.tglbayar, j.nmjnspendapatan, s.kdflow;

    CREATE INDEX ON temp_rr_pa (rek);
    CREATE INDEX ON temp_rr_pa (bl);
    ANALYZE temp_rr_pa;

    CREATE TEMP TABLE temp_rr_pda ON COMMIT DROP AS
    SELECT
        (
            CASE
                WHEN v_ops = 'S' THEN sum(s.jmlbayardenda)
                WHEN v_ops = 'K' THEN sum(o.vwdendaopskota)
                WHEN coalesce(sum(o.vwdendaopsprov), 0) + coalesce(sum(o.vwdendaopskota), 0) = 0 THEN sum(s.jmlbayardenda)
                ELSE sum(o.vwdendaopsprov)
            END
        )::numeric AS jmlbayardenda,
        s.idkohir,
        s.nokohir,
        s.tglbayar,
        s.idbend,
        o.kdflow::varchar AS kdflow
    FROM public.transpembayaran s
    LEFT JOIN temp_rr_omzet o ON s.nokohir = o.nokohir AND s.idkohir = o.idkohir
    LEFT JOIN public.masterjnspendapatan j ON o.idjnsd = j.idjnsd
    LEFT JOIN public.masterjnspendapatan m ON j.rekeningdenda = m.idjnsd::varchar
    LEFT JOIN temp_rr_pd d ON d.nokohir = s.nokohir
    WHERE m.kdrek NOT LIKE '4.1.4.07.9%'
      AND m.kdrek LIKE '4.1.4%'
      AND m.idjnsd IS NOT NULL
      AND s.jmlbayardenda IS NOT NULL
      AND s.jmlbayardenda > 0
      AND s.tglbayar >= v_start
      AND s.tglbayar < v_end
      AND d.nokohir IS NOT NULL
    GROUP BY s.idkohir, s.nokohir, s.tglbayar, s.idbend, o.kdflow;

    CREATE INDEX ON temp_rr_pda (nokohir);
    CREATE INDEX ON temp_rr_pda (idkohir);
    ANALYZE temp_rr_pda;

    DELETE FROM temp_rr_pda p
    WHERE p.nokohir IN (
        SELECT x.nokohir
        FROM temp_rr_pda x
        LEFT JOIN public.transdatakohir n ON x.idkohir = n.idkohir
        LEFT JOIN public.transpembayaran s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND s.nokohir IN (SELECT nokohir FROM temp_rr_pd)
          AND right(coalesce(s.keterangan, ''), 8) = '00000000'
    );

    ANALYZE temp_rr_pda;

    CREATE TEMP TABLE temp_rr_da ON COMMIT DROP AS
    SELECT
        m.kdrek::varchar AS rek,
        m.nmjnspendapatan::varchar AS jp,
        sum(s.jmlbayardenda)::numeric AS ini,
        o.obn::varchar AS obn,
        to_char(s.tglbayar, 'YYYYMM')::varchar AS bl,
        s.kdflow::varchar AS kdflow
    FROM temp_rr_pda s
    LEFT JOIN temp_rr_omzet o ON s.nokohir = o.nokohir AND s.idkohir = o.idkohir
    LEFT JOIN public.masterjnspendapatan m ON o.idjnsd = m.idjnsd
    LEFT JOIN public.masterjnspendapatan j ON m.rekeningdenda = j.idjnsd::varchar
    LEFT JOIN temp_rr_pd d ON d.nokohir = s.nokohir
    WHERE j.kdrek LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.1.4.07.9%'
      AND j.idjnsd IS NOT NULL
      AND s.jmlbayardenda IS NOT NULL
      AND s.jmlbayardenda > 0
      AND d.nokohir IS NOT NULL
      AND s.tglbayar >= v_start
      AND s.tglbayar < v_end
    GROUP BY m.kdrek, o.obn, s.tglbayar, m.nmjnspendapatan, s.kdflow;

    CREATE INDEX ON temp_rr_da (rek);
    CREATE INDEX ON temp_rr_da (bl);
    ANALYZE temp_rr_da;

    CREATE TEMP TABLE temp_rr_result ON COMMIT DROP AS
    SELECT
        p.rek,
        'P'::varchar AS jns,
        p.ini,
        p.obn,
        p.bl,
        p.kdflow,
        p.jp
    FROM temp_rr_pa p
    UNION ALL
    SELECT
        d.rek,
        'D'::varchar AS jns,
        d.ini,
        d.obn,
        d.bl,
        d.kdflow,
        d.jp
    FROM temp_rr_da d;

    RETURN QUERY
    SELECT r.rek, r.jns, r.ini, r.obn, r.bl, r.kdflow, r.jp
    FROM temp_rr_result r;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sp_rekap_reg_b(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan1 character varying,
    p_pemda1 character varying,
    p_alamat1 character varying,
    p_telepon1 character varying,
    p_kota1 character varying,
    p_harini timestamp without time zone,
    p_cek character DEFAULT 'B'
)
RETURNS TABLE(
    bl character varying,
    grp integer,
    ttd character varying,
    jtahu character varying,
    nmtahu character varying,
    nptahu character varying,
    ptahu character varying,
    jbend character varying,
    nmbend character varying,
    npbend character varying,
    pbend character varying,
    u23 numeric,
    n23 numeric,
    u46 numeric,
    n46 numeric,
    uab numeric,
    nab numeric
)
LANGUAGE sql
AS $function$
WITH months AS (
    SELECT to_char(make_date(extract(year FROM p_harini)::integer, m, 1), 'YYYYMM')::varchar AS bl
    FROM generate_series(1, 12) AS m
),
gab AS (
    SELECT left(rek, 11)::varchar AS rek, jns, sum(ini)::numeric AS ini, obn, bl, jp
    FROM public.sp_rekap_reg_base(p_idtahu, p_idpegawai, p_badan1, p_pemda1, p_alamat1, p_telepon1, p_kota1, p_harini, p_cek)
    GROUP BY left(rek, 11), jns, obn, bl, jp
),
unit_src AS (
    SELECT DISTINCT rek, obn, bl
    FROM gab
    WHERE jp LIKE 'PKB%'
),
unit_by_rek AS (
    SELECT rek, bl, count(obn)::numeric AS unit
    FROM unit_src
    GROUP BY rek, bl
),
nil_by_rek AS (
    SELECT rek, bl, sum(ini)::numeric AS nil
    FROM gab
    GROUP BY rek, bl
),
rek_month AS (
    SELECT
        m.bl,
        coalesce(n.rek, u.rek, '')::varchar AS rek,
        coalesce((
            SELECT mj."KendaraanID"
            FROM public.msjenispendapatan mj
            WHERE left(mj."KodeRekening", 11) = coalesce(n.rek, u.rek, '')
              AND mj.flagbendaberharga = 'N'
              AND coalesce(mj."KendaraanID", '') NOT IN ('K', 'P')
            LIMIT 1
        ), '')::varchar AS kend,
        coalesce(u.unit, 0)::numeric AS unit,
        coalesce(n.nil, 0)::numeric AS nil
    FROM months m
    LEFT JOIN nil_by_rek n ON n.bl = m.bl
    FULL JOIN unit_by_rek u ON u.bl = m.bl AND u.rek = n.rek
)
SELECT
    m.bl,
    CASE
        WHEN right(m.bl, 2) IN ('01', '02', '03') THEN 1
        WHEN right(m.bl, 2) IN ('04', '05', '06') THEN 2
        WHEN right(m.bl, 2) IN ('07', '08', '09') THEN 3
        ELSE 4
    END AS grp,
    s.ttd, s.jtahu, s.nmtahu, s.nptahu, s.ptahu, s.jbend, s.nmbend, s.npbend, s.pbend,
    coalesce(sum(r.unit) FILTER (WHERE r.kend = 'D'), 0)::numeric AS u23,
    coalesce(sum(r.nil) FILTER (WHERE r.kend = 'D'), 0)::numeric AS n23,
    coalesce(sum(r.unit) FILTER (WHERE r.kend IN ('A', 'B', 'C')), 0)::numeric AS u46,
    coalesce(sum(r.nil) FILTER (WHERE r.kend IN ('A', 'B', 'C')), 0)::numeric AS n46,
    coalesce(sum(r.unit) FILTER (WHERE r.kend = 'E'), 0)::numeric AS uab,
    coalesce(sum(r.nil) FILTER (WHERE r.kend = 'E'), 0)::numeric AS nab
FROM months m
CROSS JOIN public.sp_rekap_fisik_signers(p_idtahu, p_idpegawai, p_kota1) s
LEFT JOIN rek_month r ON r.bl = m.bl
GROUP BY m.bl, s.ttd, s.jtahu, s.nmtahu, s.nptahu, s.ptahu, s.jbend, s.nmbend, s.npbend, s.pbend
ORDER BY m.bl;
$function$;

CREATE OR REPLACE FUNCTION public.sp_rekap_reg_e(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan1 character varying,
    p_pemda1 character varying,
    p_alamat1 character varying,
    p_telepon1 character varying,
    p_kota1 character varying,
    p_harini timestamp without time zone,
    p_cek character DEFAULT 'E'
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
    grp character varying,
    b101 numeric, b102 numeric, b103 numeric, b104 numeric, b105 numeric, b106 numeric,
    b107 numeric, b108 numeric, b109 numeric, b110 numeric, b111 numeric, b112 numeric,
    b201 numeric, b202 numeric, b203 numeric, b204 numeric, b205 numeric, b206 numeric,
    b207 numeric, b208 numeric, b209 numeric, b210 numeric, b211 numeric, b212 numeric,
    n101 numeric, n102 numeric, n103 numeric, n104 numeric, n105 numeric, n106 numeric,
    n107 numeric, n108 numeric, n109 numeric, n110 numeric, n111 numeric, n112 numeric,
    n201 numeric, n202 numeric, n203 numeric, n204 numeric, n205 numeric, n206 numeric,
    n207 numeric, n208 numeric, n209 numeric, n210 numeric, n211 numeric, n212 numeric
)
LANGUAGE sql
AS $function$
WITH ge AS (
    SELECT rek, jns, sum(ini)::numeric AS ini, obn, bl, right(bl, 2) AS mm, kdflow, jp
    FROM public.sp_rekap_reg_base(p_idtahu, p_idpegawai, p_badan1, p_pemda1, p_alamat1, p_telepon1, p_kota1, p_harini, p_cek)
    GROUP BY rek, jns, obn, bl, kdflow, jp
),
fb AS (
    SELECT DISTINCT replace(rek, '4.1.1.03', '4.1.1.01')::varchar AS rek,
        obn, mm AS bl, replace(jp, 'BBN-KB ', '')::varchar AS nm, 1 AS bbn
    FROM ge
    WHERE rek LIKE '4.1.1.03%'
      AND ini > 0
      AND jns = 'P'
      AND kdflow IN (SELECT kdflow FROM public.masterflow WHERE bbn1 IS NOT NULL)
    UNION
    SELECT DISTINCT replace(rek, '4.1.1.03', '4.1.1.01')::varchar,
        obn, mm, replace(jp, 'BBN-KB ', '')::varchar, 2
    FROM ge
    WHERE rek LIKE '4.1.1.03%'
      AND ini > 0
      AND jns = 'P'
      AND kdflow IN (SELECT kdflow FROM public.masterflow WHERE bbn2 IS NOT NULL)
),
nb AS (
    SELECT replace(g.rek, '4.1.1.03', '4.1.1.01')::varchar AS rek,
        g.mm AS bl,
        replace(g.jp, 'BBN-KB ', '')::varchar AS nm,
        CASE WHEN f.bbn1 IS NOT NULL THEN 1 ELSE 2 END AS bbn,
        sum(g.ini)::numeric AS rp
    FROM ge g
    LEFT JOIN public.masterflow f ON f.kdflow = g.kdflow
    WHERE g.rek LIKE '4.1.1.03%'
      AND (f.bbn1 IS NOT NULL OR f.bbn2 IS NOT NULL)
    GROUP BY g.rek, g.mm, g.jp, f.bbn1, f.bbn2
),
k3 AS (
    SELECT rek, mm AS bl, replace(jp, 'PKB ', '')::varchar AS jns, count(obn)::numeric AS jml
    FROM (SELECT DISTINCT rek, obn, mm, jp FROM ge) s
    GROUP BY rek, mm, replace(jp, 'PKB ', '')
),
kn AS (
    SELECT rek, mm AS bl, replace(replace(jp, 'PKB ', ''), 'BBN-KB ', '')::varchar AS jns,
        sum(ini)::numeric AS rp
    FROM ge
    GROUP BY rek, mm, replace(replace(jp, 'PKB ', ''), 'BBN-KB ', '')
),
jenis AS (
    SELECT DISTINCT
        mj."KodeRekening"::varchar AS rek,
        replace(replace(mj.namajenispendapatan, 'PKB ', ''), 'BBN-KB ', '')::varchar AS jns
    FROM public.msjenispendapatan mj
    WHERE coalesce(mj."ParentID", '') <> ''
      AND mj.flagbendaberharga = 'N'
      AND mj."KodeRekening" LIKE '4.1.1.01%'
),
base_rows AS (
    SELECT
        j.rek, j.jns, ''::varchar AS grp,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '01'), 0)::numeric AS n01,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '02'), 0)::numeric AS n02,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '03'), 0)::numeric AS n03,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '04'), 0)::numeric AS n04,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '05'), 0)::numeric AS n05,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '06'), 0)::numeric AS n06,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '07'), 0)::numeric AS n07,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '08'), 0)::numeric AS n08,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '09'), 0)::numeric AS n09,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '10'), 0)::numeric AS n10,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '11'), 0)::numeric AS n11,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '12'), 0)::numeric AS n12,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '01'), 0)::numeric AS r01,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '02'), 0)::numeric AS r02,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '03'), 0)::numeric AS r03,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '04'), 0)::numeric AS r04,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '05'), 0)::numeric AS r05,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '06'), 0)::numeric AS r06,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '07'), 0)::numeric AS r07,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '08'), 0)::numeric AS r08,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '09'), 0)::numeric AS r09,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '10'), 0)::numeric AS r10,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '11'), 0)::numeric AS r11,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '12'), 0)::numeric AS r12
    FROM jenis j
    LEFT JOIN k3 k ON k.rek = j.rek AND k.jns = j.jns
    LEFT JOIN kn n ON n.jns = j.jns AND n.bl = k.bl
    GROUP BY j.rek, j.jns
    UNION ALL
    SELECT j.rek, j.jns, grp.grp,
        coalesce(sum(n.rp) FILTER (WHERE n.jns = CASE WHEN grp.grp = 'PKB' THEN 'D' ELSE 'D' END AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '01'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '02'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '03'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '04'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '05'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '06'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '07'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '08'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '09'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '10'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '11'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'D' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '12'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '01'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '02'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '03'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '04'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '05'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '06'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '07'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '08'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '09'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '10'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '11'), 0),
        coalesce(sum(n.rp) FILTER (WHERE n.jns = 'P' AND n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END AND n.bl = '12'), 0)
    FROM jenis j
    CROSS JOIN (VALUES ('PKB'::varchar), ('BBN-KB'::varchar)) grp(grp)
    LEFT JOIN kn n ON n.rek = CASE WHEN grp.grp = 'PKB' THEN j.rek ELSE replace(j.rek, '4.1.1.01', '4.1.1.03') END
    GROUP BY j.rek, j.jns, grp.grp
),
final_rows AS (
    SELECT
        br.*,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '01'), 0)::numeric AS b101,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '02'), 0)::numeric AS b102,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '03'), 0)::numeric AS b103,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '04'), 0)::numeric AS b104,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '05'), 0)::numeric AS b105,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '06'), 0)::numeric AS b106,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '07'), 0)::numeric AS b107,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '08'), 0)::numeric AS b108,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '09'), 0)::numeric AS b109,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '10'), 0)::numeric AS b110,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '11'), 0)::numeric AS b111,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 1 AND f.bl = '12'), 0)::numeric AS b112,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '01'), 0)::numeric AS b201,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '02'), 0)::numeric AS b202,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '03'), 0)::numeric AS b203,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '04'), 0)::numeric AS b204,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '05'), 0)::numeric AS b205,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '06'), 0)::numeric AS b206,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '07'), 0)::numeric AS b207,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '08'), 0)::numeric AS b208,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '09'), 0)::numeric AS b209,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '10'), 0)::numeric AS b210,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '11'), 0)::numeric AS b211,
        coalesce(sum(f.bbn_count) FILTER (WHERE f.bbn = 2 AND f.bl = '12'), 0)::numeric AS b212,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '01'), 0)::numeric AS n101,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '02'), 0)::numeric AS n102,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '03'), 0)::numeric AS n103,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '04'), 0)::numeric AS n104,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '05'), 0)::numeric AS n105,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '06'), 0)::numeric AS n106,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '07'), 0)::numeric AS n107,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '08'), 0)::numeric AS n108,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '09'), 0)::numeric AS n109,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '10'), 0)::numeric AS n110,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '11'), 0)::numeric AS n111,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 1 AND n.bl = '12'), 0)::numeric AS n112,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '01'), 0)::numeric AS n201,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '02'), 0)::numeric AS n202,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '03'), 0)::numeric AS n203,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '04'), 0)::numeric AS n204,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '05'), 0)::numeric AS n205,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '06'), 0)::numeric AS n206,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '07'), 0)::numeric AS n207,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '08'), 0)::numeric AS n208,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '09'), 0)::numeric AS n209,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '10'), 0)::numeric AS n210,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '11'), 0)::numeric AS n211,
        coalesce(sum(n.rp) FILTER (WHERE n.bbn = 2 AND n.bl = '12'), 0)::numeric AS n212
    FROM base_rows br
    LEFT JOIN (
        SELECT rek, nm AS jns, bl, bbn, count(obn)::numeric AS bbn_count
        FROM fb
        GROUP BY rek, nm, bl, bbn
    ) f ON br.grp = 'BBN-KB' AND f.rek = br.rek AND f.jns = br.jns
    LEFT JOIN nb n ON br.grp = 'BBN-KB' AND n.rek = br.rek AND n.nm = br.jns AND n.bl = f.bl AND n.bbn = f.bbn
    GROUP BY br.rek, br.jns, br.grp, br.n01, br.n02, br.n03, br.n04, br.n05, br.n06,
        br.n07, br.n08, br.n09, br.n10, br.n11, br.n12, br.r01, br.r02, br.r03,
        br.r04, br.r05, br.r06, br.r07, br.r08, br.r09, br.r10, br.r11, br.r12
)
SELECT
    fr.n01, fr.n02, fr.n03, fr.n04, fr.n05, fr.n06, fr.n07, fr.n08, fr.n09, fr.n10, fr.n11, fr.n12,
    fr.r01, fr.r02, fr.r03, fr.r04, fr.r05, fr.r06, fr.r07, fr.r08, fr.r09, fr.r10, fr.r11, fr.r12,
    s.ttd, s.jtahu, s.nmtahu, s.nptahu, s.ptahu, s.jbend, s.nmbend, s.npbend, s.pbend,
    fr.rek, fr.jns, fr.grp,
    fr.b101, fr.b102, fr.b103, fr.b104, fr.b105, fr.b106, fr.b107, fr.b108, fr.b109, fr.b110, fr.b111, fr.b112,
    fr.b201, fr.b202, fr.b203, fr.b204, fr.b205, fr.b206, fr.b207, fr.b208, fr.b209, fr.b210, fr.b211, fr.b212,
    fr.n101, fr.n102, fr.n103, fr.n104, fr.n105, fr.n106, fr.n107, fr.n108, fr.n109, fr.n110, fr.n111, fr.n112,
    fr.n201, fr.n202, fr.n203, fr.n204, fr.n205, fr.n206, fr.n207, fr.n208, fr.n209, fr.n210, fr.n211, fr.n212
FROM final_rows fr
CROSS JOIN public.sp_rekap_fisik_signers(p_idtahu, p_idpegawai, p_kota1) s
ORDER BY fr.jns, fr.grp;
$function$;
