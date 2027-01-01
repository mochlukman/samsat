CREATE INDEX IF NOT EXISTS idx_report_penetapanomzet_cache_ownerskr_nokohir_idkohir
ON public.report_penetapanomzet_cache (ownerskr, nokohir, idkohir);

CREATE INDEX IF NOT EXISTS idx_report_penetapanomzet_cache_ownerskr_kdflow
ON public.report_penetapanomzet_cache (ownerskr, kdflow);

CREATE INDEX IF NOT EXISTS idx_report_rekap_bln_result_override_lookup_channel
ON public.report_rekap_bln_result_override (report_month, mode, channel);

CREATE INDEX IF NOT EXISTS idx_transpembayaran_idkohir_text
ON public.transpembayaran ((idkohir::character varying));

CREATE INDEX IF NOT EXISTS idx_transpembayaran_keterangan_idkohir
ON public.transpembayaran (keterangan, idkohir);

CREATE INDEX IF NOT EXISTS idx_masterwp_tglsah1_objekbadanno
ON public.masterwp (tglsah1, objekbadanno)
WHERE tglsah1 IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_masterwp_tglsah2_objekbadanno
ON public.masterwp (tglsah2, objekbadanno)
WHERE tglsah2 IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_masterwp_tglsah3_objekbadanno
ON public.masterwp (tglsah3, objekbadanno)
WHERE tglsah3 IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_masterwp_tglsah4_objekbadanno
ON public.masterwp (tglsah4, objekbadanno)
WHERE tglsah4 IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_masterhistory_kdhist_lastskp_objek_expr
ON public.masterhistory ((lastskp || objekbadanno))
WHERE kdhist IN ('hw1', 'jb1');
