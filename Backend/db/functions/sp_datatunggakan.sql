-- Install before deploying the corresponding report API.
-- NULL disables optional filters; NULL limit returns all matching rows.

CREATE OR REPLACE FUNCTION public.sp_datatunggakan_sampai(
    p_sampai date DEFAULT NULL,
    p_jnskendid text DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_kodeplat text DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_idkabkota bigint DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_limit integer DEFAULT NULL
)
RETURNS TABLE (
    roda integer,
    tahuntunggakan integer,
    nopolisi character varying,
    jnskendid character,
    kelompokkendaraan character varying,
    groupjeniskend text,
    idkabkokta bigint,
    tnk text,
    namapemilik character varying,
    alamat text,
    nobpkb character varying,
    merk character varying,
    tipe character varying,
    tahun integer,
    telepon character varying,
    notelppemilik character varying,
    norangka character varying,
    nomesin character varying,
    warna character varying,
    petugaspenagih character varying,
    pokokpkb numeric,
    dendapkb numeric,
    swdkljj numeric,
    sdstnk date,
    pajaksd timestamp without time zone
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
    g.roda,
    EXTRACT(YEAR FROM a.masaakhir)::int AS tahuntunggakan,
    b.objekbadanno AS nopolisi,
    b.jnskendid,
    COALESCE(jr.keterangan, e.jnskend, '-') AS kelompokkendaraan,
    'Kendaraan ' || COALESCE(RTRIM(b.jnskendid), '') || ' ' || COALESCE(RTRIM(e.jnskend), '') AS groupjeniskend,
    b.idkabkokta,
    CASE
    WHEN b.kdplat = 'H' THEN 'Pribadi'
    WHEN b.kdplat = 'M' THEN 'Pemerintah'
    WHEN b.kdplat = 'K' THEN 'Umum'
    ELSE '-'
    END AS tnk,
    b.namabadan AS namapemilik,
    'Kec ' || RTRIM(c.nmkecamatan) || ', ' || COALESCE(RTRIM(b.alamat),'') AS alamat,
    b.nobpkb,
    d.nmmerk AS merk,
    (SELECT namatarif FROM public.mastertarif m WHERE b.tipe = m.tipe
    AND b.tahunbuat = m.thnbuat LIMIT 1) AS tipe,
    b.tahunbuat AS tahun,
    b.telepon,
    b.notelppemilik,
    b.norangka,
    b.nomesin,
    b.warna,
    f.nama AS petugaspenagih,
    a.pokokpkb AS pokokpkb,
    a.dendapkb AS dendapkb,
    a.pokokswd AS swdkljj,
    b.sdstnk AS sdstnk,
    a.masaakhir AS pajaksd
    FROM public.transpenagihan a
    LEFT JOIN public.masterwp b
    ON a.idwp=b.idwp
    LEFT JOIN public.masterkecamatan c
    ON b.idkecamatan = c.idkecamatan
    LEFT JOIN public.mastermerk d
    ON b.idmerk=d.idmerk
    LEFT OUTER JOIN public.jnskendaraan e
    ON b.jnskendid=e.jnskendid
    LEFT OUTER JOIN public.masterpegawai f
    ON NULLIF(TRIM(a.petugas), '') = f.idpegawai::text
    LEFT OUTER JOIN public.jnsjr g
    ON e.jnsjrid=g.jnsjrid
    LEFT OUTER JOIN public.jnsjr jr
    ON e.jnsjrid=jr.jnsjrid
    WHERE 1=1
    AND (p_sampai IS NULL OR a.masaakhir < p_sampai)
    AND (p_jnskendid IS NULL OR b.jnskendid = p_jnskendid)
    AND (p_roda IS NULL OR g.roda = p_roda OR (p_roda = 2 AND g.roda = 3))
    AND (p_kodeplat IS NULL OR b.kdplat = p_kodeplat)
    AND (p_idmerk IS NULL OR b.idmerk = p_idmerk)
    AND (p_idkabkota IS NULL OR b.idkabkokta = p_idkabkota)
    AND (p_idkecamatan IS NULL OR b.idkecamatan = p_idkecamatan)
    AND (p_idkelurahan IS NULL OR b.idkelurahan = p_idkelurahan)
    ORDER BY EXTRACT(YEAR FROM a.masaakhir)::int, b.objekbadanno
    LIMIT p_limit;
$function$;

-- Compatibility for existing annual reports.
CREATE OR REPLACE FUNCTION public.sp_datatunggakan(
    p_periode integer DEFAULT NULL,
    p_jnskendid text DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_kodeplat text DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_idkabkota bigint DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_limit integer DEFAULT NULL
)
RETURNS TABLE (
    roda integer,
    tahuntunggakan integer,
    nopolisi character varying,
    jnskendid character,
    kelompokkendaraan character varying,
    groupjeniskend text,
    idkabkokta bigint,
    tnk text,
    namapemilik character varying,
    alamat text,
    nobpkb character varying,
    merk character varying,
    tipe character varying,
    tahun integer,
    telepon character varying,
    notelppemilik character varying,
    norangka character varying,
    nomesin character varying,
    warna character varying,
    petugaspenagih character varying,
    pokokpkb numeric,
    dendapkb numeric,
    swdkljj numeric,
    sdstnk date,
    pajaksd timestamp without time zone
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT * FROM public.sp_datatunggakan_sampai(
        make_date(p_periode + 1, 1, 1), p_jnskendid, p_roda, p_kodeplat,
        p_idmerk, p_idkabkota, p_idkecamatan, p_idkelurahan, p_limit
    );
$function$;

CREATE OR REPLACE FUNCTION public.sp_datatunggakan_rekap(
    p_periode integer DEFAULT NULL,
    p_jnskendid text DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_kodeplat text DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_idkabkota bigint DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_limit integer DEFAULT NULL
)
RETURNS TABLE (
    tahuntunggakan integer,
    kelompokkendaraan character varying,
    fisik bigint,
    dendapkb numeric,
    pokokpkb numeric,
    pkb numeric,
    swdkljj numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
    EXTRACT(YEAR FROM a.masaakhir)::int AS tahuntunggakan,
    COALESCE(jr.keterangan, e.jnskend, '-') AS kelompokkendaraan,
    COUNT(*) AS fisik,
    SUM(COALESCE(a.dendapkb, 0)) AS dendapkb,
    SUM(COALESCE(a.pokokpkb, 0)) AS pokokpkb,
    SUM(COALESCE(a.dendapkb, 0) + COALESCE(a.pokokpkb, 0)) AS pkb,
    SUM(COALESCE(a.pokokswd, 0)) AS swdkljj
    FROM public.transpenagihan a
    LEFT JOIN public.masterwp b
    ON a.idwp=b.idwp
    LEFT JOIN public.masterkecamatan c
    ON b.idkecamatan = c.idkecamatan
    LEFT JOIN public.mastermerk d
    ON b.idmerk=d.idmerk
    LEFT OUTER JOIN public.jnskendaraan e
    ON b.jnskendid=e.jnskendid
    LEFT OUTER JOIN public.masterpegawai f
    ON NULLIF(TRIM(a.petugas), '') = f.idpegawai::text
    LEFT OUTER JOIN public.jnsjr g
    ON e.jnsjrid=g.jnsjrid
    LEFT OUTER JOIN public.jnsjr jr
    ON e.jnsjrid=jr.jnsjrid
    WHERE 1=1
    AND (p_periode IS NULL OR EXTRACT(YEAR FROM a.masaakhir)::int <= p_periode)
    AND (p_jnskendid IS NULL OR b.jnskendid = p_jnskendid)
    AND (p_roda IS NULL OR g.roda = p_roda OR (p_roda = 2 AND g.roda = 3))
    AND (p_kodeplat IS NULL OR b.kdplat = p_kodeplat)
    AND (p_idmerk IS NULL OR b.idmerk = p_idmerk)
    AND (p_idkabkota IS NULL OR b.idkabkokta = p_idkabkota)
    AND (p_idkecamatan IS NULL OR b.idkecamatan = p_idkecamatan)
    AND (p_idkelurahan IS NULL OR b.idkelurahan = p_idkelurahan)
    GROUP BY EXTRACT(YEAR FROM a.masaakhir)::int, COALESCE(jr.keterangan, e.jnskend, '-')
    ORDER BY EXTRACT(YEAR FROM a.masaakhir)::int, COALESCE(jr.keterangan, e.jnskend, '-')
    LIMIT p_limit;
$function$;

CREATE OR REPLACE FUNCTION public.sp_datatunggakan_rekap_tnk_sampai(
    p_sampai date DEFAULT NULL,
    p_jnskendid text DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_kodeplat text DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_idkabkota bigint DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_limit integer DEFAULT NULL
)
RETURNS TABLE (
    tahuntunggakan integer,
    kelompokkendaraan character varying,
    roda integer,
    tnk text,
    fisik bigint,
    dendapkb numeric,
    pokokpkb numeric,
    pkb numeric,
    swdkljj numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
    EXTRACT(YEAR FROM a.masaakhir)::int AS tahuntunggakan,
    COALESCE(jr.keterangan, e.jnskend, '-') AS kelompokkendaraan,
    g.roda,
    CASE
    WHEN b.kdplat = 'H' THEN 'Pribadi'
    WHEN b.kdplat = 'M' THEN 'Pemerintah'
    WHEN b.kdplat = 'K' THEN 'Umum'
    ELSE '-'
    END AS tnk,
    COUNT(*) AS fisik,
    SUM(COALESCE(a.dendapkb, 0)) AS dendapkb,
    SUM(COALESCE(a.pokokpkb, 0)) AS pokokpkb,
    SUM(COALESCE(a.dendapkb, 0) + COALESCE(a.pokokpkb, 0)) AS pkb,
    SUM(COALESCE(a.pokokswd, 0)) AS swdkljj
    FROM public.transpenagihan a
    LEFT JOIN public.masterwp b
    ON a.idwp=b.idwp
    LEFT JOIN public.masterkecamatan c
    ON b.idkecamatan = c.idkecamatan
    LEFT JOIN public.mastermerk d
    ON b.idmerk=d.idmerk
    LEFT OUTER JOIN public.jnskendaraan e
    ON b.jnskendid=e.jnskendid
    LEFT OUTER JOIN public.masterpegawai f
    ON NULLIF(TRIM(a.petugas), '') = f.idpegawai::text
    LEFT OUTER JOIN public.jnsjr g
    ON e.jnsjrid=g.jnsjrid
    LEFT OUTER JOIN public.jnsjr jr
    ON e.jnsjrid=jr.jnsjrid
    WHERE 1=1
    AND (p_sampai IS NULL OR a.masaakhir < p_sampai)
    AND (p_jnskendid IS NULL OR b.jnskendid = p_jnskendid)
    AND (p_roda IS NULL OR g.roda = p_roda OR (p_roda = 2 AND g.roda = 3))
    AND (p_kodeplat IS NULL OR b.kdplat = p_kodeplat)
    AND (p_idmerk IS NULL OR b.idmerk = p_idmerk)
    AND (p_idkabkota IS NULL OR b.idkabkokta = p_idkabkota)
    AND (p_idkecamatan IS NULL OR b.idkecamatan = p_idkecamatan)
    AND (p_idkelurahan IS NULL OR b.idkelurahan = p_idkelurahan)
    GROUP BY EXTRACT(YEAR FROM a.masaakhir)::int, COALESCE(jr.keterangan, e.jnskend, '-'), g.roda, b.kdplat
    ORDER BY EXTRACT(YEAR FROM a.masaakhir)::int, COALESCE(jr.keterangan, e.jnskend, '-'), g.roda, b.kdplat
    LIMIT p_limit;
$function$;

-- Compatibility for existing annual reports.
CREATE OR REPLACE FUNCTION public.sp_datatunggakan_rekap_tnk(
    p_periode integer DEFAULT NULL,
    p_jnskendid text DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_kodeplat text DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_idkabkota bigint DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_limit integer DEFAULT NULL
)
RETURNS TABLE (
    tahuntunggakan integer,
    kelompokkendaraan character varying,
    roda integer,
    tnk text,
    fisik bigint,
    dendapkb numeric,
    pokokpkb numeric,
    pkb numeric,
    swdkljj numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT * FROM public.sp_datatunggakan_rekap_tnk_sampai(
        make_date(p_periode + 1, 1, 1), p_jnskendid, p_roda, p_kodeplat,
        p_idmerk, p_idkabkota, p_idkecamatan, p_idkelurahan, p_limit
    );
$function$;
