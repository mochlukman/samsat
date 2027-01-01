-- Install before deploying the corresponding report endpoint.
-- Parameters are normalized and validated by the API before calling these functions.

CREATE OR REPLACE FUNCTION public.sp_rekapitulasi(
    p_bulan integer,
    p_tahun integer,
    p_hanya_bernilai boolean
)
RETURNS TABLE (
    idupt bigint,
    wilayah character varying,
    idjnsd integer,
    rekening text,
    jenis_pendapatan text,
    penetapan numeric,
    penerimaan numeric,
    tunggakan numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    WITH batas AS (
        SELECT
            MAKE_DATE(p_tahun, 1, 1) AS tanggal_awal,
            (MAKE_DATE(p_tahun, p_bulan, 1) + INTERVAL '1 month')::date AS tanggal_akhir
    ),
    wilayah AS (
        SELECT idupt, nmupt
        FROM public.masterupt
        WHERE nmupt ILIKE 'UPTD Pengelolaan Pendapatan Daerah%'
    ),
    pendapatan AS (
        SELECT
            MIN(idjnsd) AS idjnsd,
            TRIM(kdrek) AS rekening,
            TRIM(nmjnspendapatan) AS jenis_pendapatan
        FROM public.masterjnspendapatan
        WHERE stjnsd = 'P' AND COALESCE(status, '1') = '1'
        GROUP BY TRIM(kdrek), TRIM(nmjnspendapatan)
    ),
    penetapan AS (
        SELECT
            tdk.idupt,
            TRIM(m.kdrek) AS rekening,
            TRIM(m.nmjnspendapatan) AS jenis_pendapatan,
            SUM(
                COALESCE(tp.tarifpajak, 0)
                + COALESCE(tp.denda, 0)
                + COALESCE(tp.kenaikan, 0)
            ) AS nilai
        FROM public.transpenetapan tp
        JOIN batas b
            ON tp.tglpenetapan >= b.tanggal_awal
            AND tp.tglpenetapan < b.tanggal_akhir
        JOIN public.transdatakohir tdk ON tdk.idkohir = tp.idkohir
        JOIN public.masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
        JOIN public.masterjnspendapatan m ON m.idjnsd = mwd.idjnsd
        WHERE m.stjnsd = 'P'
        GROUP BY tdk.idupt, TRIM(m.kdrek), TRIM(m.nmjnspendapatan)
    ),
    penerimaan AS (
        SELECT
            tdk.idupt,
            TRIM(m.kdrek) AS rekening,
            TRIM(m.nmjnspendapatan) AS jenis_pendapatan,
            SUM(COALESCE(bayar.jmlbayar, 0) + COALESCE(bayar.jmlbayardenda, 0)) AS nilai
        FROM public.transpembayaran bayar
        JOIN batas b
            ON bayar.tglbayar::date >= b.tanggal_awal
            AND bayar.tglbayar::date < b.tanggal_akhir
        JOIN public.transpenetapan tp ON tp.nokohir = bayar.nokohir
        JOIN public.transdatakohir tdk ON tdk.idkohir = bayar.idkohir
        JOIN public.masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
        JOIN public.masterjnspendapatan m ON m.idjnsd = mwd.idjnsd
        WHERE m.stjnsd = 'P'
        GROUP BY tdk.idupt, TRIM(m.kdrek), TRIM(m.nmjnspendapatan)
    ),
    hasil AS (
        SELECT
            w.idupt,
            w.nmupt AS wilayah,
            p.idjnsd,
            p.rekening,
            p.jenis_pendapatan,
            COALESCE(pt.nilai, 0) AS penetapan,
            COALESCE(pr.nilai, 0) AS penerimaan,
            COALESCE(pr.nilai, 0) - COALESCE(pt.nilai, 0) AS tunggakan
        FROM wilayah w
        CROSS JOIN pendapatan p
        LEFT JOIN penetapan pt
            ON pt.idupt = w.idupt
            AND pt.rekening = p.rekening
            AND pt.jenis_pendapatan = p.jenis_pendapatan
        LEFT JOIN penerimaan pr
            ON pr.idupt = w.idupt
            AND pr.rekening = p.rekening
            AND pr.jenis_pendapatan = p.jenis_pendapatan
    )
    SELECT *
    FROM hasil
    WHERE NOT p_hanya_bernilai
       OR penetapan <> 0
       OR penerimaan <> 0
       OR tunggakan <> 0
    ORDER BY idupt, rekening, jenis_pendapatan;
$function$;
