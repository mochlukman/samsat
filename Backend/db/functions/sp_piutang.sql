-- Data source: current PostgreSQL collection records, not the legacy MsPiutang table.
-- Mapping: Pokok = transpenagihan.pokokpkb; AkhirSKP = masaakhir.
-- Age intentionally follows SP_PIUTANG: round(days since AkhirSKP - 1 year / 365, 1).
-- Status 06 is settled. tglpaid records collector reward payment, NOT tax payment.
-- A settled record without tglstatus cannot be reconstructed historically and is excluded.
CREATE OR REPLACE FUNCTION public.sp_piutang_rincian(
    p_tanggal date,
    p_idkabkota bigint DEFAULT NULL,
    p_katid text DEFAULT NULL
)
RETURNS TABLE (
    "Kota" text,
    "JenisKendaraan" text,
    "ObyekBadanNo" text,
    "Umur" numeric,
    "Pokok" numeric,
    "Th1" numeric,
    "Th2" numeric,
    "Th5" numeric,
    "Th6" numeric,
    "PiutangID" bigint,
    "Jenis" text,
    "IdKabKota" bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    WITH sumber AS (
        SELECT
            COALESCE(k.nmkabkota, 'Wilayah tidak diketahui')::text AS kota,
            COALESCE(j.jnskend, w.jnskendid, 'Jenis tidak diketahui')::text AS jenis_kendaraan,
            COALESCE(w.objekbadanno, w.kodepolisi, '-')::text AS nomor_polisi,
            ROUND((p_tanggal - (a.masaakhir::date - INTERVAL '1 year')::date)::numeric / 365, 1) AS umur,
            a.pokokpkb AS pokok,
            a.idpenagihan::bigint AS piutang_id,
            w.jnskendid::text AS jenis,
            COALESCE(c.idkabkota, w.idkabkokta) AS idkabkota
        FROM public.transpenagihan a
        LEFT JOIN public.masterwp w ON w.idwp = a.idwp
        LEFT JOIN public.masterkecamatan c ON c.idkecamatan = w.idkecamatan
        LEFT JOIN public.masterkabkota k ON k.idkabkota = COALESCE(c.idkabkota, w.idkabkokta)
        LEFT JOIN public.jnskendaraan j ON j.jnskendid = w.jnskendid
        WHERE (a.masaakhir::date - INTERVAL '1 year')::date <= p_tanggal
          AND a.pokokpkb > 0
          AND (COALESCE(TRIM(a.status), '') <> '06' OR a.tglstatus::date > p_tanggal)
          AND (p_idkabkota IS NULL OR COALESCE(c.idkabkota, w.idkabkokta) = p_idkabkota)
          AND (p_katid IS NULL OR j.katid = p_katid)
    )
    SELECT
        s.kota,
        s.jenis_kendaraan,
        s.nomor_polisi,
        s.umur,
        s.pokok,
        CASE WHEN s.umur < 1 THEN s.pokok ELSE 0 END,
        CASE WHEN s.umur >= 1 AND s.umur <= 2 THEN s.pokok ELSE 0 END,
        CASE WHEN s.umur > 2 AND s.umur <= 5 THEN s.pokok ELSE 0 END,
        CASE WHEN s.umur > 5 THEN s.pokok ELSE 0 END,
        s.piutang_id,
        s.jenis,
        s.idkabkota
    FROM sumber s
    ORDER BY s.kota, s.idkabkota, s.jenis_kendaraan, s.jenis, s.nomor_polisi, s.piutang_id;
$function$;

CREATE OR REPLACE FUNCTION public.sp_piutang_rekapitulasi(
    p_tanggal date,
    p_idkabkota bigint DEFAULT NULL,
    p_katid text DEFAULT NULL
)
RETURNS TABLE (
    "Kota" text,
    "JenisKendaraan" text,
    "ObyekBadanNo" text,
    "Umur" numeric,
    "Pokok" numeric,
    "Th1" numeric,
    "Th2" numeric,
    "Th5" numeric,
    "Th6" numeric,
    "PiutangID" bigint,
    "Jenis" text,
    "IdKabKota" bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
        r."Kota", r."JenisKendaraan", ''::text, 0::numeric,
        SUM(r."Pokok"), SUM(r."Th1"), SUM(r."Th2"), SUM(r."Th5"), SUM(r."Th6"),
        0::bigint, r."Jenis", r."IdKabKota"
    FROM public.sp_piutang_rincian(p_tanggal, p_idkabkota, p_katid) r
    GROUP BY r."IdKabKota", r."Kota", r."Jenis", r."JenisKendaraan"
    ORDER BY r."Kota", r."IdKabKota", r."JenisKendaraan", r."Jenis";
$function$;
