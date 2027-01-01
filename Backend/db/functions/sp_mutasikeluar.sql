-- Install before deploying the corresponding report API.
-- NULL disables optional filters; NULL limit returns all matching rows.

CREATE OR REPLACE FUNCTION public.sp_mutasikeluar(
    p_periode integer DEFAULT NULL,
    p_jnskendid text DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_idkabkota bigint DEFAULT NULL,
    p_limit integer DEFAULT NULL
)
RETURNS TABLE (
    roda integer,
    nopolisi character varying,
    jnskendid character,
    groupjeniskend text,
    idkabkokta bigint,
    tnk text,
    namapemilik character varying,
    alamat text,
    nobpkb character varying,
    merk character varying,
    tahun integer,
    tipe character varying,
    norangka character varying,
    nomesin character varying,
    warna character varying,
    tanggalmasuk timestamp without time zone,
    nopollama character varying
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
    e.roda,
    a.objekbadanno AS nopolisi,
    a.jnskendid,
    'Kendaraan ' || COALESCE(RTRIM(a.jnskendid)) || ' ' || COALESCE(RTRIM(d.jnskend)) AS groupjeniskend,
    a.idkabkokta,
    CASE
    WHEN a.kdplat = 'H' THEN 'Pribadi'
    WHEN a.kdplat = 'M' THEN 'Pemerintah'
    ELSE 'Umum'
    END AS tnk,
    a.namabadan AS namapemilik,
    'Kec ' || RTRIM(b.nmkecamatan) || ', ' || COALESCE(RTRIM(a.alamat),'') AS alamat,
    a.nobpkb,
    c.nmmerk as merk,
    a.tahunbuat as tahun,
    (select namatarif from public.mastertarif m where a.tipe=m.tipe and a.tahunbuat=m.thnbuat limit 1) as tipe,
    a.norangka,
    a.nomesin,
    a.warna,
    a.dateupdhist as tanggalmasuk,
    a.nopollama
    FROM public.masterhistory a
    LEFT JOIN public.masterkecamatan b
    ON a.idkecamatan = b.idkecamatan
    LEFT JOIN public.mastermerk c
    ON a.idmerk=c.idmerk
    LEFT JOIN public.jnskendaraan d
    ON a.jnskendid=D.jnskendid
    LEFT JOIN public.jnsjr e
    ON d.jnsjrid=e.jnsjrid
    WHERE 1=1 and left(kdhist,2)='mk'
    AND (p_periode IS NULL OR EXTRACT(YEAR FROM a.dateupdhist) = p_periode)
    AND (p_jnskendid IS NULL OR a.jnskendid = p_jnskendid)
    AND (p_roda IS NULL OR e.roda = p_roda)
    AND (p_idkabkota IS NULL OR a.idkabkokta = p_idkabkota)
    ORDER BY a.tahunbuat DESC
    LIMIT p_limit;
$function$;
