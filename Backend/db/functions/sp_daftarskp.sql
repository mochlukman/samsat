-- Install before deploying the corresponding report endpoint.
-- Parameters are normalized and validated by the API before calling these functions.

CREATE OR REPLACE FUNCTION public.sp_daftarskp_penetapan(
    p_periode text,
    p_tanggal date,
    p_bulan integer,
    p_tahun integer,
    p_idkabkota bigint,
    p_idupt bigint,
    p_wilayah text,
    p_limit integer
)
RETURNS TABLE (
    idpenetapan bigint,
    tglpenetapan date,
    tglbayar date,
    tgljatuhtempo date,
    noskp character varying,
    nomorseri character varying,
    nmjnspendapatan character varying,
    kategori text,
    kelompok_roda text,
    namapemilik character varying,
    alamat character varying,
    merk character varying,
    tipe character varying,
    kodepolisi character varying,
    awalskp date,
    akhirskp date,
    ketetapan numeric,
    denda numeric,
    pembayaran numeric,
    sisa numeric,
    uptd character varying
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
        tp.idpenetapan,
        tp.tglpenetapan::date AS tglpenetapan,
        tp.tglbayar::date AS tglbayar,
        tp.tgljatuhtempo::date AS tgljatuhtempo,
        COALESCE(tp.nokohir, tdk.kohirinfo, tp.idpenetapan::text) AS noskp,
        COALESCE(tdk.skrupt, '-') AS nomorseri,
        COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
        CONCAT_WS(' ', COALESCE(m.nmjnspendapatan, ''),
            COALESCE(jk.jnskend, ''), COALESCE(jm.model, ''),
            CASE WHEN jmil.milik IS NULL THEN '' ELSE '(' || jmil.milik || ')' END
        ) AS kategori,
        CASE WHEN COALESCE(jm.kdranmor, '') IN ('2', '3', '23')
            OR COALESCE(jm.model, '') ILIKE '%sepeda motor%'
            THEN '2 dan 3' ELSE '4' END AS kelompok_roda,
        COALESCE(mw.namapemilik, mw.namabadan, '-') AS namapemilik,
        COALESCE(mw.alamat, '-') AS alamat,
        COALESCE(mw.merk, '-') AS merk,
        COALESCE(mw.tipe, '-') AS tipe,
        COALESCE(mw.kodepolisi, mw.nopollama, '-') AS kodepolisi,
        tp.masaawal AS awalskp,
        tp.masaakhir AS akhirskp,
        COALESCE(tp.tarifpajak, 0) AS ketetapan,
        COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) AS denda,
        COALESCE(tp.jmlbayar, 0) AS pembayaran,
        GREATEST(COALESCE(tp.tarifpajak, 0) + COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) - COALESCE(tp.jmlbayar, 0), 0) AS sisa,
        COALESCE(mu.nmupt, '-') AS uptd
    FROM public.transpenetapan tp
    LEFT JOIN public.transdatakohir tdk ON tdk.idkohir = tp.idkohir
    LEFT JOIN public.masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
    LEFT JOIN public.masterwp mw ON mw.idwp = mwd.idwp
    LEFT JOIN public.masterjnspendapatan m ON m.idjnsd = COALESCE(mwd.idjnsd, mw.idjnsd)
    LEFT JOIN public.jnskendaraan jk ON jk.jnskendid = mw.jnskendid
    LEFT JOIN public.jnsmodel jm ON jm.modelid = mw.modelid
    LEFT JOIN public.jnsmilik jmil ON jmil.kdmilik = mw.kdmilik
    LEFT JOIN public.masterupt mu ON mu.idupt = tdk.idupt
    WHERE 1=1 AND ((p_periode = 'harian' AND tp.tglpenetapan::date = p_tanggal)
        OR (p_periode = 'bulanan' AND EXTRACT(MONTH FROM tp.tglpenetapan)::int = p_bulan AND EXTRACT(YEAR FROM tp.tglpenetapan)::int = p_tahun))
        AND (CASE
            WHEN p_idkabkota IS NOT NULL THEN mu.idkabkota = p_idkabkota
            WHEN p_idupt IS NOT NULL THEN tdk.idupt = p_idupt
            WHEN p_wilayah IS NOT NULL THEN COALESCE(mu.nmupt, '-') ILIKE p_wilayah
            ELSE TRUE
        END)
    ORDER BY kelompok_roda, kategori, tp.tglpenetapan, tp.idpenetapan
     LIMIT p_limit;
$function$;

CREATE OR REPLACE FUNCTION public.sp_daftarskp_pembayaran(
    p_periode text,
    p_tanggal date,
    p_bulan integer,
    p_tahun integer,
    p_idkabkota bigint,
    p_idupt bigint,
    p_wilayah text,
    p_limit integer
)
RETURNS TABLE (
    idpenetapan bigint,
    tglpenetapan date,
    tglbayar date,
    tgljatuhtempo date,
    noskp character varying,
    nomorseri character varying,
    nmjnspendapatan character varying,
    kategori text,
    kelompok_roda text,
    namapemilik character varying,
    alamat character varying,
    merk character varying,
    tipe character varying,
    kodepolisi character varying,
    awalskp date,
    akhirskp date,
    ketetapan numeric,
    denda numeric,
    pembayaran numeric,
    sisa integer,
    uptd character varying
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
        tp.idpenetapan,
        tp.tglpenetapan::date AS tglpenetapan,
        tp.tglbayar::date AS tglbayar,
        tp.tgljatuhtempo::date AS tgljatuhtempo,
        COALESCE(tp.nokohir, tdk.kohirinfo, tp.idpenetapan::text) AS noskp,
        COALESCE(tdk.skrupt, '-') AS nomorseri,
        COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
        CONCAT_WS(' ', COALESCE(m.nmjnspendapatan, ''),
            COALESCE(jk.jnskend, ''), COALESCE(jm.model, ''),
            CASE WHEN jmil.milik IS NULL THEN '' ELSE '(' || jmil.milik || ')' END
        ) AS kategori,
        CASE WHEN COALESCE(jm.kdranmor, '') IN ('2', '3', '23')
            OR COALESCE(jm.model, '') ILIKE '%sepeda motor%'
            THEN '2 dan 3' ELSE '4' END AS kelompok_roda,
        COALESCE(mw.namapemilik, mw.namabadan, '-') AS namapemilik,
        COALESCE(mw.alamat, '-') AS alamat,
        COALESCE(mw.merk, '-') AS merk,
        COALESCE(mw.tipe, '-') AS tipe,
        COALESCE(mw.kodepolisi, mw.nopollama, '-') AS kodepolisi,
        tp.masaawal AS awalskp,
        tp.masaakhir AS akhirskp,
        COALESCE(tp.tarifpajak, 0) AS ketetapan,
        COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) AS denda,
        COALESCE(tp.jmlbayar, COALESCE(tp.tarifpajak, 0) + COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0)) AS pembayaran,
        0 AS sisa,
        COALESCE(mu.nmupt, '-') AS uptd
    FROM public.transpenetapan tp
    LEFT JOIN public.transdatakohir tdk ON tdk.idkohir = tp.idkohir
    LEFT JOIN public.masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
    LEFT JOIN public.masterwp mw ON mw.idwp = mwd.idwp
    LEFT JOIN public.masterjnspendapatan m ON m.idjnsd = COALESCE(mwd.idjnsd, mw.idjnsd)
    LEFT JOIN public.jnskendaraan jk ON jk.jnskendid = mw.jnskendid
    LEFT JOIN public.jnsmodel jm ON jm.modelid = mw.modelid
    LEFT JOIN public.jnsmilik jmil ON jmil.kdmilik = mw.kdmilik
    LEFT JOIN public.masterupt mu ON mu.idupt = tdk.idupt
    WHERE 1=1 AND UPPER(TRIM(COALESCE(tp.statbayar, ''))) IN ('Y', '1') AND ((p_periode = 'harian' AND tp.tglbayar::date = p_tanggal)
        OR (p_periode = 'bulanan' AND EXTRACT(MONTH FROM tp.tglbayar)::int = p_bulan AND EXTRACT(YEAR FROM tp.tglbayar)::int = p_tahun))
        AND (CASE
            WHEN p_idkabkota IS NOT NULL THEN mu.idkabkota = p_idkabkota
            WHEN p_idupt IS NOT NULL THEN tdk.idupt = p_idupt
            WHEN p_wilayah IS NOT NULL THEN COALESCE(mu.nmupt, '-') ILIKE p_wilayah
            ELSE TRUE
        END)
    ORDER BY kelompok_roda, kategori, tp.tglbayar, tp.idpenetapan
     LIMIT p_limit;
$function$;

CREATE OR REPLACE FUNCTION public.sp_daftarskp_tunggakan(
    p_periode text,
    p_tanggal date,
    p_bulan integer,
    p_tahun integer,
    p_idkabkota bigint,
    p_idupt bigint,
    p_wilayah text,
    p_limit integer
)
RETURNS TABLE (
    idpenetapan bigint,
    tglpenetapan date,
    tglbayar date,
    tgljatuhtempo date,
    noskp character varying,
    nomorseri character varying,
    nmjnspendapatan character varying,
    kategori text,
    kelompok_roda text,
    namapemilik character varying,
    alamat character varying,
    merk character varying,
    tipe character varying,
    kodepolisi character varying,
    awalskp date,
    akhirskp date,
    ketetapan numeric,
    denda numeric,
    pembayaran numeric,
    sisa numeric,
    uptd character varying
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
        tp.idpenetapan,
        tp.tglpenetapan::date AS tglpenetapan,
        tp.tglbayar::date AS tglbayar,
        tp.tgljatuhtempo::date AS tgljatuhtempo,
        COALESCE(tp.nokohir, tdk.kohirinfo, tp.idpenetapan::text) AS noskp,
        COALESCE(tdk.skrupt, '-') AS nomorseri,
        COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
        CONCAT_WS(' ', COALESCE(m.nmjnspendapatan, ''),
            COALESCE(jk.jnskend, ''), COALESCE(jm.model, ''),
            CASE WHEN jmil.milik IS NULL THEN '' ELSE '(' || jmil.milik || ')' END
        ) AS kategori,
        CASE WHEN COALESCE(jm.kdranmor, '') IN ('2', '3', '23')
            OR COALESCE(jm.model, '') ILIKE '%sepeda motor%'
            THEN '2 dan 3' ELSE '4' END AS kelompok_roda,
        COALESCE(mw.namapemilik, mw.namabadan, '-') AS namapemilik,
        COALESCE(mw.alamat, '-') AS alamat,
        COALESCE(mw.merk, '-') AS merk,
        COALESCE(mw.tipe, '-') AS tipe,
        COALESCE(mw.kodepolisi, mw.nopollama, '-') AS kodepolisi,
        tp.masaawal AS awalskp,
        tp.masaakhir AS akhirskp,
        COALESCE(tp.tarifpajak, 0) AS ketetapan,
        COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) AS denda,
        COALESCE(tp.jmlbayar, 0) AS pembayaran,
        GREATEST(COALESCE(tp.tarifpajak, 0) + COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) - COALESCE(tp.jmlbayar, 0), 0) AS sisa,
        COALESCE(mu.nmupt, '-') AS uptd
    FROM public.transpenetapan tp
    LEFT JOIN public.transdatakohir tdk ON tdk.idkohir = tp.idkohir
    LEFT JOIN public.masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
    LEFT JOIN public.masterwp mw ON mw.idwp = mwd.idwp
    LEFT JOIN public.masterjnspendapatan m ON m.idjnsd = COALESCE(mwd.idjnsd, mw.idjnsd)
    LEFT JOIN public.jnskendaraan jk ON jk.jnskendid = mw.jnskendid
    LEFT JOIN public.jnsmodel jm ON jm.modelid = mw.modelid
    LEFT JOIN public.jnsmilik jmil ON jmil.kdmilik = mw.kdmilik
    LEFT JOIN public.masterupt mu ON mu.idupt = tdk.idupt
    WHERE 1=1 AND UPPER(TRIM(COALESCE(tp.statbayar, ''))) IN ('N', '0') AND ((p_periode = 'harian' AND tp.tgljatuhtempo::date <= p_tanggal)
        OR (p_periode = 'bulanan' AND tp.tgljatuhtempo::date < (MAKE_DATE(p_tahun, p_bulan, 1) + INTERVAL '1 month')::date))
        AND (CASE
            WHEN p_idkabkota IS NOT NULL THEN mu.idkabkota = p_idkabkota
            WHEN p_idupt IS NOT NULL THEN tdk.idupt = p_idupt
            WHEN p_wilayah IS NOT NULL THEN COALESCE(mu.nmupt, '-') ILIKE p_wilayah
            ELSE TRUE
        END)
    ORDER BY kelompok_roda, kategori, tp.tgljatuhtempo, tp.idpenetapan
     LIMIT p_limit;
$function$;

CREATE OR REPLACE FUNCTION public.sp_daftarskp_blanko(
    p_periode text,
    p_tanggal date,
    p_bulan integer,
    p_tahun integer,
    p_idkabkota bigint,
    p_idupt bigint,
    p_wilayah text,
    p_limit integer
)
RETURNS TABLE (
    idpenetapan bigint,
    tglpenetapan date,
    tglbayar date,
    tgljatuhtempo date,
    noskp text,
    nomorseri text,
    nmjnspendapatan character varying,
    kategori text,
    kelompok_roda text,
    namapemilik character varying,
    alamat character varying,
    merk character varying,
    tipe character varying,
    kodepolisi character varying,
    awalskp date,
    akhirskp date,
    ketetapan numeric,
    denda numeric,
    pembayaran numeric,
    sisa integer,
    uptd character varying
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
        tp.idpenetapan,
        tp.tglpenetapan::date AS tglpenetapan,
        bayar.tglbayar::date AS tglbayar,
        tp.tgljatuhtempo::date AS tgljatuhtempo,
        COALESCE(bayar.idkohir::text, tdk.kohirinfo, tp.nokohir, tp.idpenetapan::text) AS noskp,
        COALESCE(NULLIF(TRIM(bayar.keterangan), ''), tdk.skrupt, '-') AS nomorseri,
        COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
        CONCAT_WS(' ', COALESCE(m.nmjnspendapatan, ''),
            COALESCE(jk.jnskend, ''), COALESCE(jm.model, ''),
            CASE WHEN jmil.milik IS NULL THEN '' ELSE '(' || jmil.milik || ')' END
        ) AS kategori,
        CASE WHEN COALESCE(jm.kdranmor, '') IN ('2', '3', '23')
            OR COALESCE(jm.model, '') ILIKE '%sepeda motor%'
            THEN '2 dan 3' ELSE '4' END AS kelompok_roda,
        COALESCE(mw.namapemilik, mw.namabadan, '-') AS namapemilik,
        COALESCE(mw.alamat, '-') AS alamat,
        COALESCE(mw.merk, '-') AS merk,
        COALESCE(mw.tipe, '-') AS tipe,
        COALESCE(mw.kodepolisi, mw.nopollama, '-') AS kodepolisi,
        tp.masaawal AS awalskp,
        tp.masaakhir AS akhirskp,
        COALESCE(tp.tarifpajak, 0) AS ketetapan,
        COALESCE(bayar.jmlbayardenda, tp.denda, 0) AS denda,
        COALESCE(bayar.jmlbayar, tp.jmlbayar, 0) AS pembayaran,
        0 AS sisa,
        COALESCE(mu.nmupt, '-') AS uptd
    FROM public.transpembayaran bayar JOIN public.transpenetapan tp ON tp.nokohir = bayar.nokohir
    LEFT JOIN public.transdatakohir tdk ON tdk.idkohir = tp.idkohir
    LEFT JOIN public.masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
    LEFT JOIN public.masterwp mw ON mw.idwp = mwd.idwp
    LEFT JOIN public.masterjnspendapatan m ON m.idjnsd = COALESCE(mwd.idjnsd, mw.idjnsd)
    LEFT JOIN public.jnskendaraan jk ON jk.jnskendid = mw.jnskendid
    LEFT JOIN public.jnsmodel jm ON jm.modelid = mw.modelid
    LEFT JOIN public.jnsmilik jmil ON jmil.kdmilik = mw.kdmilik
    LEFT JOIN public.masterupt mu ON mu.idupt = tdk.idupt
    WHERE 1=1 AND NOT EXISTS (SELECT 1 FROM public.transstshistory hist WHERE hist.keterangan = bayar.keterangan) AND ((p_periode = 'harian' AND bayar.tglbayar::date = p_tanggal)
        OR (p_periode = 'bulanan' AND EXTRACT(MONTH FROM bayar.tglbayar)::int = p_bulan AND EXTRACT(YEAR FROM bayar.tglbayar)::int = p_tahun))
        AND (CASE
            WHEN p_idkabkota IS NOT NULL THEN mu.idkabkota = p_idkabkota
            WHEN p_idupt IS NOT NULL THEN tdk.idupt = p_idupt
            WHEN p_wilayah IS NOT NULL THEN COALESCE(mu.nmupt, '-') ILIKE p_wilayah
            ELSE TRUE
        END)
    ORDER BY kelompok_roda, kategori, bayar.tglbayar, tp.idpenetapan
     LIMIT p_limit;
$function$;
