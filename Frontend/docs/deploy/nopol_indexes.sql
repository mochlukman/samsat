-- Run outside a transaction, on the database used by the API server.
-- Supports the default active-vehicle list ordered by plate and a stable ID tie-breaker.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_masterwp_active_nopol
ON masterwp (objekbadanno ASC, idwp DESC)
WHERE status = '1';

ANALYZE masterwp;
