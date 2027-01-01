-- Supports the date-range scan and idwp join used by sp_induk_teguran.
CREATE INDEX IF NOT EXISTS idx_transpenagihan_tglteguran_idwp
    ON public.transpenagihan (tglteguran, idwp);

ANALYZE public.transpenagihan;
