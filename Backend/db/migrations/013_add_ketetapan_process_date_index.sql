-- Run outside a transaction so the index can be built while assessments are updated.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_transpenetapan_updated_at
    ON public.transpenetapan (updated_at);
