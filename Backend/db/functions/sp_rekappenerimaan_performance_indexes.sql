CREATE INDEX IF NOT EXISTS idx_transpembayaran_report_day_bend
    ON public.transpembayaran (tglbayar, idbend, nokohir, idkohir)
    INCLUDE (jmlbayar, jmlbayardenda, keterangan);

CREATE INDEX IF NOT EXISTS idx_transpembayaran_report_year_bend
    ON public.transpembayaran (idbend, tglbayar, nokohir, idkohir)
    INCLUDE (jmlbayar, jmlbayardenda, keterangan);

CREATE INDEX IF NOT EXISTS idx_transpembayaran_idkohir_keterangan
    ON public.transpembayaran (idkohir, keterangan);

CREATE INDEX IF NOT EXISTS idx_transpembayaran_report_denda_year_bend
    ON public.transpembayaran (idbend, tglbayar, nokohir, idkohir)
    INCLUDE (jmlbayardenda, keterangan)
    WHERE jmlbayardenda > 0;

CREATE INDEX IF NOT EXISTS idx_transpembayaran_report_denda_day_bend
    ON public.transpembayaran (tglbayar, idbend, nokohir, idkohir)
    INCLUDE (jmlbayardenda, keterangan)
    WHERE jmlbayardenda > 0;

CREATE INDEX IF NOT EXISTS idx_transpendataandet_report_nokohir
    ON public.transpendataandet (nokohir, transid)
    INCLUDE (tarifpajak);

CREATE INDEX IF NOT EXISTS idx_report_penetapanomzet_cache_report_join
    ON public.report_penetapanomzet_cache (nokohir, idkohir, koderek)
    INCLUDE (
        wpid,
        idjnsd,
        namabadan,
        vwau,
        obn,
        vwplat,
        lokasikend,
        jkenaikan,
        jbayar,
        jdenda,
        vwopsprov,
        vwopskota,
        vwdendaopsprov,
        vwdendaopskota
    );

CREATE INDEX IF NOT EXISTS idx_report_penetapanomzet_cache_idkohir_koderek
    ON public.report_penetapanomzet_cache (idkohir, koderek)
    INCLUDE (
        nokohir,
        jbayar,
        jdenda,
        vwopsprov,
        vwopskota,
        vwdendaopsprov,
        vwdendaopskota,
        jenis
    );

CREATE INDEX IF NOT EXISTS idx_report_penetapanomzet_cache_swdk_iw
    ON public.report_penetapanomzet_cache (nokohir, idkohir)
    INCLUDE (jkenaikan)
    WHERE jkenaikan > 0;

CREATE INDEX IF NOT EXISTS idx_report_penetapanomzet_cache_idjnsd_join
    ON public.report_penetapanomzet_cache (idjnsd, nokohir, idkohir)
    INCLUDE (
        jdenda,
        jkenaikan,
        vwdendaopsprov,
        vwdendaopskota
    );

CREATE INDEX IF NOT EXISTS idx_masterhistory_future_report
    ON public.masterhistory (idwp, dateupdhist DESC, lastskp, objekbadanno);

CREATE INDEX IF NOT EXISTS idx_masterhistory_lastskp_idwp_date
    ON public.masterhistory (lastskp, idwp, dateupdhist DESC);

CREATE INDEX IF NOT EXISTS idx_masterwpdata_idwpdata_idwp_idjnsd
    ON public.masterwpdata (idwpdata, idwp, idjnsd);

CREATE INDEX IF NOT EXISTS idx_report_rekappenerimaan_result_cache_full_lookup
    ON public.report_rekappenerimaan_result_cache (
        cache_idtahu,
        cache_idpegawai,
        cache_badan,
        cache_pemda,
        cache_alamat,
        cache_telepon,
        cache_kota,
        cache_harini,
        cache_cek
    );

ANALYZE public.transpembayaran;
ANALYZE public.transpendataandet;
ANALYZE public.transdatakohir;
ANALYZE public.report_penetapanomzet_cache;
ANALYZE public.masterhistory;
ANALYZE public.masterwp;
ANALYZE public.masterwpdata;
ANALYZE public.transpenetapan;
ANALYZE public.report_rekappenerimaan_result_cache;
