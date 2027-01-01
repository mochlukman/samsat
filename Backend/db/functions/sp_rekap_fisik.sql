CREATE TABLE IF NOT EXISTS public.report_rekap_fisik_base_cache (
    report_year integer NOT NULL,
    idpegawai integer NOT NULL,
    ops character varying NOT NULL,
    channel character varying NOT NULL DEFAULT '',
    rek character varying,
    jns character varying,
    ini numeric,
    obn character varying,
    bl character varying,
    namajenispendapatan character varying,
    modelid character varying,
    model character varying,
    created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_rekap_fisik_base_cache_lookup
ON public.report_rekap_fisik_base_cache (report_year, idpegawai, ops, channel);

CREATE OR REPLACE FUNCTION public.sp_rekap_fisik_base(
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
    namajenispendapatan character varying,
    modelid character varying,
    model character varying
)
LANGUAGE sql
AS $function$
WITH params AS (
    SELECT
        left(coalesce(p_idtahu, ''), 1) AS ops,
        extract(year FROM p_harini)::integer AS th,
        (SELECT mp.idupt FROM public.masterpegawai mp WHERE mp.idpegawai = p_idpegawai) AS idupt
),
bn AS (
    SELECT DISTINCT b.idbend
    FROM public.masterbendahara b
    LEFT JOIN public.masterpegawai p ON p.idpegawai = b.idpegawai
    CROSS JOIN params prm
    WHERE coalesce(p_alamat1, '') <> ''
       OR p.idupt = prm.idupt
),
pd AS (
    SELECT d.*
    FROM public.transpendataandet d
    WHERE d.nokohir IN (
        SELECT DISTINCT s.nokohir
        FROM public.transpembayaran s
        JOIN bn ON bn.idbend = s.idbend
        CROSS JOIN params prm
        WHERE s.tglbayar >= make_date(prm.th, 1, 1)
          AND s.tglbayar < make_date(prm.th + 1, 1, 1)
    )
),
valid_payment AS (
    SELECT s.*
    FROM public.transpembayaran s
    JOIN bn ON bn.idbend = s.idbend
    CROSS JOIN params prm
    WHERE s.tglbayar >= make_date(prm.th, 1, 1)
      AND s.tglbayar < make_date(prm.th + 1, 1, 1)
      AND EXISTS (SELECT 1 FROM pd WHERE pd.nokohir = s.nokohir)
      AND NOT EXISTS (
          SELECT 1
          FROM public.transdatakohir n
          WHERE n.idkohir = s.idkohir
            AND n.ntpd IS NULL
            AND right(coalesce(s.keterangan, ''), 8) = '00000000'
      )
),
pa AS (
    SELECT
        left(j.kdrek, 11)::varchar AS rek,
        'P'::varchar AS jns,
        (
            CASE
                WHEN prm.ops = 'S' THEN sum(s.jmlbayar)
                WHEN prm.ops = 'K' THEN sum(o.vwopskota)
                WHEN coalesce(sum(o.vwopsprov), 0) + coalesce(sum(o.vwopskota), 0) = 0 THEN sum(s.jmlbayar)
                ELSE sum(o.vwopsprov)
            END
        )::numeric AS ini,
        o.obn::varchar AS obn,
        to_char(s.tglbayar, 'YYYYMM')::varchar AS bl,
        j.nmjnspendapatan::varchar AS namajenispendapatan,
        coalesce(w.modelid::varchar, jtarf.jnskendid::varchar) AS modelid,
        (
            CASE
                WHEN right(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar, ''), 2) = '99'
                    THEN coalesce(r.nmranmor, '') || ' Lainnya'
                ELSE coalesce(m.model, tar_md.model, '')
            END
        )::varchar AS model
    FROM valid_payment s
    JOIN params prm ON true
    LEFT JOIN public.report_penetapanomzet_cache o ON o.nokohir = s.nokohir AND o.idkohir = s.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.kdrek = o.koderek
    LEFT JOIN public.masterwp w ON w.idwp = o.wpid
    LEFT JOIN public.jnsmodel m ON m.modelid = w.modelid
    LEFT JOIN public.jnstarif jtarf ON jtarf.kdjnstarif = public.rep(w.jnskendid)
    LEFT JOIN public.jnsmodel tar_md ON tar_md.modelid = jtarf.jnskendid
    LEFT JOIN public.jnsranmor r ON r.kdranmor = left(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar), 1)
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND j.stberharga = 'S'
      AND EXISTS (SELECT 1 FROM pd WHERE pd.nokohir = s.nokohir)
    GROUP BY prm.ops, j.kdrek, o.obn, to_char(s.tglbayar, 'YYYYMM'),
        j.nmjnspendapatan, w.modelid, jtarf.jnskendid, r.nmranmor, m.model, tar_md.model
),
da AS (
    SELECT
        left(jd.kdrek, 11)::varchar AS rek,
        'D'::varchar AS jns,
        (
            CASE
                WHEN prm.ops = 'S' THEN sum(s.jmlbayardenda)
                WHEN prm.ops = 'K' THEN sum(o.vwdendaopskota)
                WHEN coalesce(sum(o.vwdendaopsprov), 0) + coalesce(sum(o.vwdendaopskota), 0) = 0 THEN sum(s.jmlbayardenda)
                ELSE sum(o.vwdendaopsprov)
            END
        )::numeric AS ini,
        o.obn::varchar AS obn,
        to_char(s.tglbayar, 'YYYYMM')::varchar AS bl,
        jd.nmjnspendapatan::varchar AS namajenispendapatan,
        coalesce(w.modelid::varchar, jtarf.jnskendid::varchar) AS modelid,
        (
            CASE
                WHEN right(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar, ''), 2) = '99'
                    THEN coalesce(r.nmranmor, '') || ' Lainnya'
                ELSE coalesce(m.model, tar_md.model, '')
            END
        )::varchar AS model
    FROM valid_payment s
    JOIN params prm ON true
    LEFT JOIN public.report_penetapanomzet_cache o ON o.nokohir = s.nokohir AND o.idkohir = s.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.idjnsd = o.idjnsd
    LEFT JOIN public.masterjnspendapatan jd ON jd.idjnsd::varchar = j.rekeningdenda
    LEFT JOIN public.masterwp w ON w.idwp = o.wpid
    LEFT JOIN public.jnsmodel m ON m.modelid = w.modelid
    LEFT JOIN public.jnstarif jtarf ON jtarf.kdjnstarif = public.rep(w.jnskendid)
    LEFT JOIN public.jnsmodel tar_md ON tar_md.modelid = jtarf.jnskendid
    LEFT JOIN public.jnsranmor r ON r.kdranmor = left(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar), 1)
    WHERE jd.kdrek NOT LIKE '4.1.4.07.9%'
      AND jd.kdrek LIKE '4.1.4%'
      AND jd.idjnsd IS NOT NULL
      AND s.jmlbayardenda IS NOT NULL
      AND s.jmlbayardenda > 0
      AND EXISTS (SELECT 1 FROM pd WHERE pd.nokohir = s.nokohir)
    GROUP BY prm.ops, jd.kdrek, o.obn, to_char(s.tglbayar, 'YYYYMM'),
        jd.nmjnspendapatan, w.modelid, jtarf.jnskendid, r.nmranmor, m.model, tar_md.model
)
SELECT * FROM pa
UNION ALL
SELECT * FROM da;
$function$;

CREATE OR REPLACE FUNCTION public.sp_rekap_fisik_signers(
    p_idtahu character varying,
    p_idpegawai integer,
    p_kota1 character varying
)
RETURNS TABLE(
    ttd character varying,
    jtahu character varying,
    nmtahu character varying,
    nptahu character varying,
    ptahu character varying,
    jbend character varying,
    nmbend character varying,
    npbend character varying,
    pbend character varying
)
LANGUAGE sql
AS $function$
WITH ids AS (
    SELECT replace(replace(replace(coalesce(p_idtahu, ''), 'S', ''), 'P', ''), 'K', '') AS idtahu
),
base AS (
    SELECT
        coalesce(k.ibukota, p_kota1, '')::varchar AS ttd,
        coalesce(tahu.jabatan, '')::varchar AS jtahu,
        coalesce(tahu.nama, '')::varchar AS nmtahu,
        coalesce(tahu.nip, '')::varchar AS nptahu,
        coalesce(tahu.pangkat, '')::varchar AS ptahu,
        coalesce(bend.jabatan, '')::varchar AS jbend,
        coalesce(bend.nama, '')::varchar AS nmbend,
        coalesce(bend.nip, '')::varchar AS npbend,
        coalesce(bend.pangkat, '')::varchar AS pbend
    FROM public.masterpegawai bend
    LEFT JOIN public.masterupt u ON u.idupt = bend.idupt
    LEFT JOIN public.masterkabkota k ON k.idkabkota = (
        CASE
            WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
            ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
        END
    )
    CROSS JOIN ids
    LEFT JOIN public.masterpegawai tahu ON ids.idtahu ~ '^[0-9]+$' AND tahu.idpegawai = ids.idtahu::integer
    WHERE bend.idpegawai = p_idpegawai
    LIMIT 1
)
SELECT * FROM base;
$function$;

CREATE OR REPLACE FUNCTION public.sp_rekap_fisik_b(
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
    SELECT *
    FROM public.sp_rekap_fisik_base(p_idtahu, p_idpegawai, p_badan1, p_pemda1, p_alamat1, p_telepon1, p_kota1, p_harini, p_cek)
),
unit_src AS (
    SELECT DISTINCT g.rek, g.obn, g.bl
    FROM gab g
    WHERE g.namajenispendapatan LIKE 'PKB%'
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

CREATE OR REPLACE FUNCTION public.sp_rekap_fisik_k(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan1 character varying,
    p_pemda1 character varying,
    p_alamat1 character varying,
    p_telepon1 character varying,
    p_kota1 character varying,
    p_harini timestamp without time zone,
    p_cek character DEFAULT 'K'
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
LANGUAGE sql
AS $function$
WITH gab AS (
    SELECT *, right(bl, 2) AS mm,
        replace(replace(namajenispendapatan, 'PKB ', ''), 'BBN-KB ', '')::varchar AS jenis_nama
    FROM public.sp_rekap_fisik_base(p_idtahu, p_idpegawai, p_badan1, p_pemda1, p_alamat1, p_telepon1, p_kota1, p_harini, p_cek)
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
base_counts AS (
    SELECT rek, jenis_nama AS jns, mm, count(DISTINCT obn)::numeric AS jml
    FROM gab
    GROUP BY rek, jenis_nama, mm
),
base_amounts AS (
    SELECT rek, jns, jenis_nama AS nama, mm, sum(ini)::numeric AS rp
    FROM gab
    GROUP BY rek, jns, jenis_nama, mm
),
count_pivot AS (
    SELECT
        j.rek,
        j.jns,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '01'), 0)::numeric AS n01,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '02'), 0)::numeric AS n02,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '03'), 0)::numeric AS n03,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '04'), 0)::numeric AS n04,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '05'), 0)::numeric AS n05,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '06'), 0)::numeric AS n06,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '07'), 0)::numeric AS n07,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '08'), 0)::numeric AS n08,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '09'), 0)::numeric AS n09,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '10'), 0)::numeric AS n10,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '11'), 0)::numeric AS n11,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '12'), 0)::numeric AS n12
    FROM jenis j
    LEFT JOIN base_counts c ON c.rek = j.rek AND c.jns = j.jns
    GROUP BY j.rek, j.jns
),
amount_pivot AS (
    SELECT
        j.jns,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '01'), 0)::numeric AS r01,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '02'), 0)::numeric AS r02,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '03'), 0)::numeric AS r03,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '04'), 0)::numeric AS r04,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '05'), 0)::numeric AS r05,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '06'), 0)::numeric AS r06,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '07'), 0)::numeric AS r07,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '08'), 0)::numeric AS r08,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '09'), 0)::numeric AS r09,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '10'), 0)::numeric AS r10,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '11'), 0)::numeric AS r11,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '12'), 0)::numeric AS r12
    FROM jenis j
    LEFT JOIN base_amounts a ON a.nama = j.jns
    GROUP BY j.jns
),
rows AS (
    SELECT
        j.rek, j.jns, ''::varchar AS grp,
        cp.n01, cp.n02, cp.n03, cp.n04, cp.n05, cp.n06,
        cp.n07, cp.n08, cp.n09, cp.n10, cp.n11, cp.n12,
        ap.r01, ap.r02, ap.r03, ap.r04, ap.r05, ap.r06,
        ap.r07, ap.r08, ap.r09, ap.r10, ap.r11, ap.r12
    FROM jenis j
    LEFT JOIN count_pivot cp ON cp.rek = j.rek AND cp.jns = j.jns
    LEFT JOIN amount_pivot ap ON ap.jns = j.jns
    UNION ALL
    SELECT
        j.rek, j.jns, 'PKB',
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '01'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '02'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '03'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '04'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '05'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '06'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '07'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '08'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '09'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '10'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '11'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = j.rek AND a.mm = '12'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '01'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '02'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '03'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '04'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '05'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '06'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '07'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '08'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '09'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '10'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '11'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = j.rek AND a.mm = '12'), 0)
    FROM jenis j
    LEFT JOIN base_amounts a ON a.rek = j.rek
    GROUP BY j.rek, j.jns
    UNION ALL
    SELECT
        j.rek, j.jns, 'BBN-KB',
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '01'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '02'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '03'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '04'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '05'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '06'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '07'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '08'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '09'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '10'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '11'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'D' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '12'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '01'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '02'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '03'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '04'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '05'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '06'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '07'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '08'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '09'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '10'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '11'), 0),
        coalesce(sum(a.rp) FILTER (WHERE a.jns = 'P' AND a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03') AND a.mm = '12'), 0)
    FROM jenis j
    LEFT JOIN base_amounts a ON a.rek = replace(j.rek, '4.1.1.01', '4.1.1.03')
    GROUP BY j.rek, j.jns
)
SELECT
    r.n01, r.n02, r.n03, r.n04, r.n05, r.n06, r.n07, r.n08, r.n09, r.n10, r.n11, r.n12,
    r.r01, r.r02, r.r03, r.r04, r.r05, r.r06, r.r07, r.r08, r.r09, r.r10, r.r11, r.r12,
    s.ttd, s.jtahu, s.nmtahu, s.nptahu, s.ptahu, s.jbend, s.nmbend, s.npbend, s.pbend,
    r.rek, r.jns, r.grp
FROM rows r
CROSS JOIN public.sp_rekap_fisik_signers(p_idtahu, p_idpegawai, p_kota1) s;
$function$;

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
LANGUAGE sql
AS $function$
WITH gab AS (
    WITH base AS (
        SELECT
            b.*,
            coalesce(
                nullif(trim(ov.modelid), ''),
                nullif(trim(mw.modelid::text), ''),
                nullif(trim(mw.jnskendid::text), '')
            ) AS mw_modelid
        FROM public.sp_rekap_fisik_base(p_idtahu, p_idpegawai, p_badan1, p_pemda1, p_alamat1, p_telepon1, p_kota1, p_harini, p_cek) b
        LEFT JOIN public.report_mswpdata_model_override ov ON ov.objekbadanno = b.obn
        LEFT JOIN public.masterwp mw ON mw.objekbadanno = b.obn
    )
    SELECT
        b.rek,
        b.jns,
        b.ini,
        b.obn,
        b.bl,
        b.namajenispendapatan,
        b.mw_modelid::varchar AS modelid,
        (
            CASE
                WHEN right(coalesce(b.mw_modelid, ''), 2) = '99'
                    THEN coalesce(r.nmranmor, '') || ' Lainnya'
                ELSE jm.model
            END
        )::varchar AS model,
        right(b.bl, 2) AS mm
    FROM base b
    LEFT JOIN public.jnsmodel jm ON jm.modelid = b.mw_modelid
    LEFT JOIN public.jnsranmor r ON r.kdranmor = left(b.mw_modelid, 1)
),
model_list AS (
    SELECT
        m.modelid::varchar AS mid,
        (
            CASE
                WHEN right(m.modelid::varchar, 2) = '99'
                    THEN coalesce(r.nmranmor, '') || ' Lainnya'
                ELSE coalesce(m.model, '')
            END
        )::varchar AS jns
    FROM public.jnsmodel m
    LEFT JOIN public.jnsranmor r ON r.kdranmor = left(m.modelid::varchar, 1)
),
counts AS (
    SELECT modelid AS mid, model AS jns, mm, count(DISTINCT obn)::numeric AS jml
    FROM gab
    GROUP BY modelid, model, mm
),
amounts AS (
    SELECT modelid AS mid, model AS jns, mm, sum(ini)::numeric AS rp
    FROM gab
    GROUP BY modelid, model, mm
),
rows AS (
    SELECT
        ml.mid AS rek,
        (ml.mid || ' ' || ml.jns)::varchar AS jns,
        'M'::varchar AS grp,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '01'), 0)::numeric AS n01,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '02'), 0)::numeric AS n02,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '03'), 0)::numeric AS n03,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '04'), 0)::numeric AS n04,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '05'), 0)::numeric AS n05,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '06'), 0)::numeric AS n06,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '07'), 0)::numeric AS n07,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '08'), 0)::numeric AS n08,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '09'), 0)::numeric AS n09,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '10'), 0)::numeric AS n10,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '11'), 0)::numeric AS n11,
        coalesce(sum(c.jml) FILTER (WHERE c.mm = '12'), 0)::numeric AS n12,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '01'), 0)::numeric AS r01,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '02'), 0)::numeric AS r02,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '03'), 0)::numeric AS r03,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '04'), 0)::numeric AS r04,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '05'), 0)::numeric AS r05,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '06'), 0)::numeric AS r06,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '07'), 0)::numeric AS r07,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '08'), 0)::numeric AS r08,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '09'), 0)::numeric AS r09,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '10'), 0)::numeric AS r10,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '11'), 0)::numeric AS r11,
        coalesce(sum(a.rp) FILTER (WHERE a.mm = '12'), 0)::numeric AS r12
    FROM model_list ml
    LEFT JOIN counts c ON c.mid = ml.mid AND c.jns = ml.jns
    LEFT JOIN amounts a ON a.mid = ml.mid AND a.jns = ml.jns AND a.mm = c.mm
    GROUP BY ml.mid, ml.jns
)
SELECT
    r.n01, r.n02, r.n03, r.n04, r.n05, r.n06, r.n07, r.n08, r.n09, r.n10, r.n11, r.n12,
    r.r01, r.r02, r.r03, r.r04, r.r05, r.r06, r.r07, r.r08, r.r09, r.r10, r.r11, r.r12,
    s.ttd, s.jtahu, s.nmtahu, s.nptahu, s.ptahu, s.jbend, s.nmbend, s.npbend, s.pbend,
    r.rek, r.jns, r.grp
FROM rows r
CROSS JOIN public.sp_rekap_fisik_signers(p_idtahu, p_idpegawai, p_kota1) s
WHERE r.n01 + r.n02 + r.n03 + r.n04 + r.n05 + r.n06
    + r.n07 + r.n08 + r.n09 + r.n10 + r.n11 + r.n12 <> 0;
$function$;

CREATE OR REPLACE FUNCTION public.sp_rekap_fisik_base(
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
    namajenispendapatan character varying,
    modelid character varying,
    model character varying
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

    IF EXISTS (
        SELECT 1
        FROM public.report_rekap_fisik_base_cache c
        WHERE c.report_year = v_th
          AND c.idpegawai = p_idpegawai
          AND c.ops = v_ops
          AND c.channel = coalesce(p_alamat1, '')
    ) THEN
        RETURN QUERY
        SELECT c.rek, c.jns, c.ini, c.obn, c.bl, c.namajenispendapatan, c.modelid, c.model
        FROM public.report_rekap_fisik_base_cache c
        WHERE c.report_year = v_th
          AND c.idpegawai = p_idpegawai
          AND c.ops = v_ops
          AND c.channel = coalesce(p_alamat1, '');
        RETURN;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.report_rekap_fisik_base_cache c
        WHERE c.report_year = v_th
          AND c.idpegawai = p_idpegawai
          AND c.ops = v_ops
          AND c.channel = coalesce(p_alamat1, '')
    ) THEN
        RETURN QUERY
        SELECT c.rek, c.jns, c.ini, c.obn, c.bl, c.namajenispendapatan, c.modelid, c.model
        FROM public.report_rekap_fisik_base_cache c
        WHERE c.report_year = v_th
          AND c.idpegawai = p_idpegawai
          AND c.ops = v_ops
          AND c.channel = coalesce(p_alamat1, '');
        RETURN;
    END IF;

    SELECT mp.idupt
    INTO v_upt
    FROM public.masterpegawai mp
    WHERE mp.idpegawai = p_idpegawai;

    DROP TABLE IF EXISTS temp_rf_bn, temp_rf_valid;

    CREATE TEMP TABLE temp_rf_bn ON COMMIT DROP AS
    SELECT DISTINCT b.idbend
    FROM public.masterbendahara b
    LEFT JOIN public.masterpegawai p ON p.idpegawai = b.idpegawai
    WHERE coalesce(p_alamat1, '') <> ''
       OR p.idupt = v_upt;

    CREATE INDEX ON temp_rf_bn (idbend);

    CREATE TEMP TABLE temp_rf_valid ON COMMIT DROP AS
    SELECT s.*
    FROM public.transpembayaran s
    JOIN temp_rf_bn b ON b.idbend = s.idbend
    WHERE s.tglbayar >= v_start
      AND s.tglbayar < v_end
      AND EXISTS (
          SELECT 1
          FROM public.transpendataandet d
          WHERE d.nokohir = s.nokohir
      )
      AND NOT EXISTS (
          SELECT 1
          FROM public.transdatakohir n
          WHERE n.idkohir = s.idkohir
            AND n.ntpd IS NULL
            AND right(coalesce(s.keterangan, ''), 8) = '00000000'
      );

    CREATE INDEX ON temp_rf_valid (nokohir, idkohir);
    CREATE INDEX ON temp_rf_valid (tglbayar);

    CREATE TEMP TABLE temp_rf_result ON COMMIT DROP AS
    SELECT
        left(j.kdrek, 11)::varchar AS rek,
        'P'::varchar AS jns,
        (
            CASE
                WHEN v_ops = 'S' THEN sum(s.jmlbayar)
                WHEN v_ops = 'K' THEN sum(o.vwopskota)
                WHEN coalesce(sum(o.vwopsprov), 0) + coalesce(sum(o.vwopskota), 0) = 0 THEN sum(s.jmlbayar)
                ELSE sum(o.vwopsprov)
            END
        )::numeric AS ini,
        o.obn::varchar AS obn,
        to_char(s.tglbayar, 'YYYYMM')::varchar AS bl,
        j.nmjnspendapatan::varchar AS namajenispendapatan,
        coalesce(w.modelid::varchar, jtarf.jnskendid::varchar) AS modelid,
        (
            CASE
                WHEN right(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar, ''), 2) = '99'
                    THEN coalesce(r.nmranmor, '') || ' Lainnya'
                ELSE coalesce(m.model, tar_md.model, '')
            END
        )::varchar AS model
    FROM temp_rf_valid s
    LEFT JOIN public.report_penetapanomzet_cache o ON o.nokohir = s.nokohir AND o.idkohir = s.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.kdrek = o.koderek
    LEFT JOIN public.masterwp w ON w.idwp = o.wpid
    LEFT JOIN public.jnsmodel m ON m.modelid = w.modelid
    LEFT JOIN public.jnstarif jtarf ON jtarf.kdjnstarif = public.rep(w.jnskendid)
    LEFT JOIN public.jnsmodel tar_md ON tar_md.modelid = jtarf.jnskendid
    LEFT JOIN public.jnsranmor r ON r.kdranmor = left(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar), 1)
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND j.stberharga = 'S'
    GROUP BY j.kdrek, o.obn, to_char(s.tglbayar, 'YYYYMM'),
        j.nmjnspendapatan, w.modelid, jtarf.jnskendid, r.nmranmor, m.model, tar_md.model
    UNION ALL
    SELECT
        left(jd.kdrek, 11)::varchar AS rek,
        'D'::varchar AS jns,
        (
            CASE
                WHEN v_ops = 'S' THEN sum(s.jmlbayardenda)
                WHEN v_ops = 'K' THEN sum(o.vwdendaopskota)
                WHEN coalesce(sum(o.vwdendaopsprov), 0) + coalesce(sum(o.vwdendaopskota), 0) = 0 THEN sum(s.jmlbayardenda)
                ELSE sum(o.vwdendaopsprov)
            END
        )::numeric AS ini,
        o.obn::varchar AS obn,
        to_char(s.tglbayar, 'YYYYMM')::varchar AS bl,
        jd.nmjnspendapatan::varchar AS namajenispendapatan,
        coalesce(w.modelid::varchar, jtarf.jnskendid::varchar) AS modelid,
        (
            CASE
                WHEN right(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar, ''), 2) = '99'
                    THEN coalesce(r.nmranmor, '') || ' Lainnya'
                ELSE coalesce(m.model, tar_md.model, '')
            END
        )::varchar AS model
    FROM temp_rf_valid s
    LEFT JOIN public.report_penetapanomzet_cache o ON o.nokohir = s.nokohir AND o.idkohir = s.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.idjnsd = o.idjnsd
    LEFT JOIN public.masterjnspendapatan jd ON jd.idjnsd::varchar = j.rekeningdenda
    LEFT JOIN public.masterwp w ON w.idwp = o.wpid
    LEFT JOIN public.jnsmodel m ON m.modelid = w.modelid
    LEFT JOIN public.jnstarif jtarf ON jtarf.kdjnstarif = public.rep(w.jnskendid)
    LEFT JOIN public.jnsmodel tar_md ON tar_md.modelid = jtarf.jnskendid
    LEFT JOIN public.jnsranmor r ON r.kdranmor = left(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar), 1)
    WHERE jd.kdrek NOT LIKE '4.1.4.07.9%'
      AND jd.kdrek LIKE '4.1.4%'
      AND jd.idjnsd IS NOT NULL
      AND s.jmlbayardenda IS NOT NULL
      AND s.jmlbayardenda > 0
    GROUP BY jd.kdrek, o.obn, to_char(s.tglbayar, 'YYYYMM'),
        jd.nmjnspendapatan, w.modelid, jtarf.jnskendid, r.nmranmor, m.model, tar_md.model;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sp_rekap_fisik_base(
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
    namajenispendapatan character varying,
    modelid character varying,
    model character varying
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
    PERFORM set_config('enable_hashjoin', 'off', true);
    PERFORM set_config('enable_mergejoin', 'off', true);

    v_start := make_date(v_th, 1, 1)::timestamp;
    v_end := make_date(v_th + 1, 1, 1)::timestamp;

    IF EXISTS (
        SELECT 1
        FROM public.report_rekap_fisik_base_cache c
        WHERE c.report_year = v_th
          AND c.idpegawai = p_idpegawai
          AND c.ops = v_ops
          AND c.channel = coalesce(p_alamat1, '')
    ) THEN
        RETURN QUERY
        SELECT c.rek, c.jns, c.ini, c.obn, c.bl, c.namajenispendapatan, c.modelid, c.model
        FROM public.report_rekap_fisik_base_cache c
        WHERE c.report_year = v_th
          AND c.idpegawai = p_idpegawai
          AND c.ops = v_ops
          AND c.channel = coalesce(p_alamat1, '');
        RETURN;
    END IF;

    SELECT mp.idupt
    INTO v_upt
    FROM public.masterpegawai mp
    WHERE mp.idpegawai = p_idpegawai;

    DROP TABLE IF EXISTS temp_rf_bn, temp_rf_valid, temp_rf_enriched, temp_rf_result;

    CREATE TEMP TABLE temp_rf_bn ON COMMIT DROP AS
    SELECT DISTINCT b.idbend
    FROM public.masterbendahara b
    LEFT JOIN public.masterpegawai p ON p.idpegawai = b.idpegawai
    WHERE coalesce(p_alamat1, '') <> ''
       OR p.idupt = v_upt;

    CREATE INDEX ON temp_rf_bn (idbend);

    CREATE TEMP TABLE temp_rf_valid ON COMMIT DROP AS
    SELECT s.nokohir, s.idkohir, s.tglbayar, s.jmlbayar, s.jmlbayardenda, s.keterangan
    FROM public.transpembayaran s
    JOIN temp_rf_bn b ON b.idbend = s.idbend
    WHERE s.tglbayar >= v_start
      AND s.tglbayar < v_end
      AND EXISTS (
          SELECT 1
          FROM public.transpendataandet d
          WHERE d.nokohir = s.nokohir
      )
      AND NOT EXISTS (
          SELECT 1
          FROM public.transdatakohir n
          WHERE n.idkohir = s.idkohir
            AND n.ntpd IS NULL
            AND right(coalesce(s.keterangan, ''), 8) = '00000000'
      );

    CREATE INDEX ON temp_rf_valid (nokohir, idkohir);
    ANALYZE temp_rf_valid;

    CREATE TEMP TABLE temp_rf_enriched ON COMMIT DROP AS
    SELECT
        s.tglbayar,
        s.jmlbayar,
        s.jmlbayardenda,
        o.koderek,
        o.idjnsd,
        o.obn,
        o.vwopsprov,
        o.vwopskota,
        o.vwdendaopsprov,
        o.vwdendaopskota,
        coalesce(w.modelid::varchar, jtarf.jnskendid::varchar) AS modelid,
        CASE
            WHEN right(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar, ''), 2) = '99'
                THEN coalesce(r.nmranmor, '') || ' Lainnya'
            ELSE coalesce(m.model, tar_md.model, '')
        END::varchar AS model
    FROM temp_rf_valid s
    JOIN public.report_penetapanomzet_cache o ON o.nokohir = s.nokohir AND o.idkohir = s.idkohir
    LEFT JOIN public.masterwp w ON w.idwp = o.wpid
    LEFT JOIN public.jnsmodel m ON m.modelid = w.modelid
    LEFT JOIN public.jnstarif jtarf ON jtarf.kdjnstarif = public.rep(w.jnskendid)
    LEFT JOIN public.jnsmodel tar_md ON tar_md.modelid = jtarf.jnskendid
    LEFT JOIN public.jnsranmor r ON r.kdranmor = left(coalesce(w.modelid::varchar, jtarf.jnskendid::varchar), 1);

    CREATE INDEX ON temp_rf_enriched (koderek);
    CREATE INDEX ON temp_rf_enriched (idjnsd);
    ANALYZE temp_rf_enriched;

    CREATE TEMP TABLE temp_rf_result ON COMMIT DROP AS
    SELECT
        left(j.kdrek, 11)::varchar AS rek,
        'P'::varchar AS jns,
        (
            CASE
                WHEN v_ops = 'S' THEN sum(e.jmlbayar)
                WHEN v_ops = 'K' THEN sum(e.vwopskota)
                WHEN coalesce(sum(e.vwopsprov), 0) + coalesce(sum(e.vwopskota), 0) = 0 THEN sum(e.jmlbayar)
                ELSE sum(e.vwopsprov)
            END
        )::numeric AS ini,
        e.obn::varchar AS obn,
        to_char(e.tglbayar, 'YYYYMM')::varchar AS bl,
        j.nmjnspendapatan::varchar AS namajenispendapatan,
        e.modelid::varchar AS modelid,
        e.model::varchar AS model
    FROM temp_rf_enriched e
    JOIN public.masterjnspendapatan j ON j.kdrek = e.koderek
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND j.stberharga = 'S'
    GROUP BY j.kdrek, e.obn, to_char(e.tglbayar, 'YYYYMM'),
        j.nmjnspendapatan, e.modelid, e.model
    UNION ALL
    SELECT
        left(jd.kdrek, 11)::varchar AS rek,
        'D'::varchar AS jns,
        (
            CASE
                WHEN v_ops = 'S' THEN sum(e.jmlbayardenda)
                WHEN v_ops = 'K' THEN sum(e.vwdendaopskota)
                WHEN coalesce(sum(e.vwdendaopsprov), 0) + coalesce(sum(e.vwdendaopskota), 0) = 0 THEN sum(e.jmlbayardenda)
                ELSE sum(e.vwdendaopsprov)
            END
        )::numeric AS ini,
        e.obn::varchar AS obn,
        to_char(e.tglbayar, 'YYYYMM')::varchar AS bl,
        jd.nmjnspendapatan::varchar AS namajenispendapatan,
        e.modelid::varchar AS modelid,
        e.model::varchar AS model
    FROM temp_rf_enriched e
    JOIN public.masterjnspendapatan j ON j.idjnsd = e.idjnsd
    JOIN public.masterjnspendapatan jd ON jd.idjnsd::varchar = j.rekeningdenda
    WHERE jd.kdrek NOT LIKE '4.1.4.07.9%'
      AND jd.kdrek LIKE '4.1.4%'
      AND e.jmlbayardenda IS NOT NULL
      AND e.jmlbayardenda > 0
    GROUP BY jd.kdrek, e.obn, to_char(e.tglbayar, 'YYYYMM'),
        jd.nmjnspendapatan, e.modelid, e.model;

    INSERT INTO public.report_rekap_fisik_base_cache (
        report_year, idpegawai, ops, channel, rek, jns, ini, obn, bl,
        namajenispendapatan, modelid, model
    )
    SELECT v_th, p_idpegawai, v_ops, coalesce(p_alamat1, ''), r.rek, r.jns, r.ini,
        r.obn, r.bl, r.namajenispendapatan, r.modelid, r.model
    FROM temp_rf_result r;

    RETURN QUERY
    SELECT r.rek, r.jns, r.ini, r.obn, r.bl, r.namajenispendapatan, r.modelid, r.model
    FROM temp_rf_result r;
END;
$function$;
