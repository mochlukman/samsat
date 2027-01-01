BEGIN;

SET LOCAL search_path = pg_catalog, public;

-- PostgreSQL equivalent of dbo.vw_setoranupt.
CREATE OR REPLACE VIEW public.vw_setoranupt AS
SELECT h.idsts AS headerid,
       h.nosts,
       h.tglsts AS tglsetoran,
       h.idupt AS uptid,
       COALESCE(CASE WHEN btrim(u.akroupt) IN ('', '-') THEN u.nmupt
                     ELSE u.akroupt END, '') AS singkatupt,
       COALESCE(u.nmupt, '') AS upt,
       h.setorandari,
       h.idbend AS bendaharaid,
       'N'::text AS ssrdbenda,
       COALESCE(CASE WHEN btrim(p.akroupt) IN ('', '-') THEN p.nmupt
                     ELSE p.akroupt END, '') AS setorandariupt,
       COALESCE(p.kdupt, '') AS kodesatker,
       COALESCE(u.idparent, 0) AS parentid,
       CASE WHEN h.statbayar = '3' THEN 'SKPD' ELSE 'WR' END AS penyetor,
       COALESCE(u.status, '1') AS uptstatus,
       h.ntpd,
       COALESCE(d.total, 0) AS jmlsetoran,
       h.keterangan,
       ''::text AS skpdkode, -- masterupt has no legacy KodeSKPD column.
       COALESCE(u.kdlevel, '0') AS levelupt,
       h.statbayar AS kodesb
FROM public.transsts AS h
LEFT JOIN public.masterupt AS u ON u.idupt = h.idupt
-- Legacy SetoranDari held a UPT ID. Ignore blank or nonnumeric values.
LEFT JOIN public.masterupt AS p
       ON p.idupt = CASE WHEN btrim(h.setorandari) ~ '^[0-9]+$'
                         THEN btrim(h.setorandari)::bigint END
LEFT JOIN (
    SELECT idsts, SUM(nilaists) AS total
    FROM public.transstsdet
    GROUP BY idsts
) AS d ON d.idsts = h.idsts;

SELECT headerid, nosts, tglsetoran, uptid, upt, singkatupt, penyetor, keterangan,
       bendaharaid, jmlsetoran, kodesb
FROM public.vw_setoranupt LIMIT 0;

COMMIT;
