-- Install before deploying the corresponding report endpoint.
-- Parameters are normalized and validated by the API before calling these functions.

CREATE OR REPLACE FUNCTION public.sp_setoranbpp(
    p_tanggal date,
    p_idbend bigint,
    p_jenis text,
    p_limit integer
)
RETURNS TABLE (
    tglbayar date,
    rekening character varying,
    nmjnspendapatan character varying,
    fisik bigint,
    penerimaan numeric,
    uptd text,
    target numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
        t.tglbayar::date AS tglbayar,
        COALESCE(m.kdrek, '-') AS rekening,
        COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
        COUNT(DISTINCT (tp.idkohir, tp.nokohir)) AS fisik,
        SUM(COALESCE(tp.jmlbayar, t.jmlbayar, tp.tarifpajak, 0)) AS penerimaan,
        MAX(mu.nmupt) AS uptd,
        COALESCE(MAX(tg.targetnilai), 0) AS target
    FROM public.transstshistory t
    INNER JOIN public.transpenetapan tp
        ON tp.idkohir = t.idkohir
        AND COALESCE(tp.nokohir, '') = COALESCE(t.nokohir, '')
    INNER JOIN public.masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
    INNER JOIN public.masterwp mw ON mw.idwp = mwd.idwp
    LEFT JOIN public.masterjnspendapatan m
        ON m.idjnsd = COALESCE(mwd.idjnsd, mw.idjnsd)
    LEFT JOIN public.transsts tr ON tr.idsts = t.sts
    LEFT JOIN public.masterupt mu ON mu.idupt = tr.idupt
    LEFT JOIN public.targetpendapatan tg
        ON tg.idjnsd = m.idjnsd
        AND (EXTRACT(YEAR FROM t.tglbayar)::int = tg.tahun OR tg.tahun IS NULL)
    WHERE 1=1 AND (p_tanggal IS NULL OR t.tglbayar::date = p_tanggal) AND (p_idbend IS NULL OR COALESCE(t.bendaharaid, tr.idbend) = p_idbend) AND (p_jenis IS NULL OR m.stjnsd = p_jenis)
    GROUP BY t.tglbayar::date, m.kdrek, m.nmjnspendapatan
    ORDER BY t.tglbayar::date, m.kdrek, m.nmjnspendapatan
     LIMIT p_limit;
$function$;

CREATE OR REPLACE FUNCTION public.sp_setoranbpp_rincian(
    p_tanggal date,
    p_idbend bigint,
    p_jenis text,
    p_limit integer
)
RETURNS TABLE (
    nomorbku text,
    tanggalsetor date,
    nomorsts character varying,
    jumlah numeric,
    nmjnspendapatan character varying,
    uptd text,
    target numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $function$
    SELECT
        COALESCE(CAST(t.nourut AS TEXT), CAST(tr.idsts AS TEXT), '-') AS nomorbku,
        t.tglbayar::date AS tanggalsetor,
        COALESCE(tr.nosts, '-') AS nomorsts,
        SUM(COALESCE(tp.jmlbayar, t.jmlbayar, tp.tarifpajak, 0)) AS jumlah,
        COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
        MAX(mu.nmupt) AS uptd,
        COALESCE(MAX(tg.targetnilai), 0) AS target
    FROM public.transstshistory t
    INNER JOIN public.transpenetapan tp
        ON tp.idkohir = t.idkohir
        AND COALESCE(tp.nokohir, '') = COALESCE(t.nokohir, '')
    INNER JOIN public.masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
    INNER JOIN public.masterwp mw ON mw.idwp = mwd.idwp
    LEFT JOIN public.masterjnspendapatan m
        ON m.idjnsd = COALESCE(mwd.idjnsd, mw.idjnsd)
    LEFT JOIN public.transsts tr ON tr.idsts = t.sts
    LEFT JOIN public.masterupt mu ON mu.idupt = tr.idupt
    LEFT JOIN public.targetpendapatan tg
        ON tg.idjnsd = m.idjnsd
        AND (EXTRACT(YEAR FROM t.tglbayar)::int = tg.tahun OR tg.tahun IS NULL)
    WHERE 1=1 AND (p_tanggal IS NULL OR t.tglbayar::date = p_tanggal) AND (p_idbend IS NULL OR COALESCE(t.bendaharaid, tr.idbend) = p_idbend) AND (p_jenis IS NULL OR m.stjnsd = p_jenis)
    GROUP BY t.nourut, tr.idsts, tr.nosts, t.tglbayar::date, m.nmjnspendapatan
    ORDER BY t.tglbayar::date, t.nourut, tr.idsts, tr.nosts
     LIMIT p_limit;
$function$;
