-- Run before deploying the router that calls this function.
-- NULL parameters preserve the endpoint's optional filters and unlimited rows.
CREATE OR REPLACE FUNCTION public.sp_datapemilik(
    p_tahunbuat integer DEFAULT NULL,
    p_jnskendid text DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_idkabkota bigint DEFAULT NULL,
    p_limit integer DEFAULT NULL
)
RETURNS TABLE (
    roda integer,
    nopolisi character varying,
    namapemilik character varying,
    alamat character varying,
    tahunbuat integer,
    nilaipajak numeric,
    nilaijual numeric,
    jenis character varying,
    merk character varying,
    tipe character varying,
    cylinder integer,
    bbm character varying
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
        d.roda,
        a.objekbadanno AS nopolisi,
        a.namabadan AS namapemilik,
        a.alamat,
        a.tahunbuat,
        (
            SELECT m1.nilaitarif
            FROM public.mastertarif m1
            WHERE m1.idmerk = a.idmerk
              AND m1.tipe = a.tipe
              AND m1.thnbuat = a.tahunbuat
            LIMIT 1
        ) AS nilaipajak,
        (
            SELECT m2.nilaijual
            FROM public.mastertarif m2
            WHERE m2.idmerk = a.idmerk
              AND m2.tipe = a.tipe
              AND m2.thnbuat = a.tahunbuat
            LIMIT 1
        ) AS nilaijual,
        c.jnskend AS jenis,
        a.merk,
        a.tipe,
        a.cylinder,
        b.namabbm AS bbm
    FROM public.masterwp a
    LEFT JOIN public.masterbbm b ON a.kodebbm = b.kodebbm
    LEFT JOIN public.jnskendaraan c ON a.jnskendid = c.jnskendid
    LEFT JOIN public.jnsjr d ON c.jnsjrid = d.jnsjrid
    WHERE (p_tahunbuat IS NULL OR a.tahunbuat = p_tahunbuat)
      AND (p_jnskendid IS NULL OR a.jnskendid = p_jnskendid)
      AND (p_roda IS NULL OR d.roda = p_roda)
      AND (p_idkabkota IS NULL OR p_idkabkota = 0 OR a.idkabkokta = p_idkabkota)
    ORDER BY a.tahunbuat DESC
    LIMIT p_limit;
$function$;
