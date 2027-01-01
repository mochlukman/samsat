-- Run each statement outside a transaction (psql with autocommit).
-- Match the NoKohir eligibility check against vw_bend without rescanning history.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stshistory_nokohir_bend
    ON public.transstshistory (nokohir, bendaharaid);

-- Restrict the initial lookup to payment rows with a non-default serial.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stshistory_available_date
    ON public.transstshistory (tglbayar, nokohir, idkohir)
    WHERE transaksi = 'T' AND right(keterangan, 8) <> '00000000';

-- Retrieve idbayar for the matching payment component.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pembayaran_component
    ON public.transpembayaran (nokohir, idkohir, nourut);

ANALYZE public.transstshistory;
ANALYZE public.transpembayaran;
