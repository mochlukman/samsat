-- Run outside a transaction. Additive indexes; no vehicle data is changed.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_masterhistory_nopol_recent ON masterhistory ((CASE WHEN (upper(regexp_replace(coalesce(objekbadanno, ''), '\s+', '', 'g')) ~ '^[A-Z]+[0-9]+[A-Z0-9]*$') THEN upper(regexp_replace(coalesce(objekbadanno, ''), '\s+', '', 'g')) ELSE upper(regexp_replace(coalesce(kodepolisi, '') || upper(regexp_replace(coalesce(objekbadanno, ''), '\s+', '', 'g')) || coalesce(kodelokasi, ''), '\s+', '', 'g')) END), coalesce(dateupdhist, timezone('Asia/Jakarta', updated_at)) DESC NULLS LAST, idhistory DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_masterhistory_event_recent ON masterhistory (coalesce(dateupdhist, timezone('Asia/Jakarta', updated_at)) DESC NULLS LAST, idhistory DESC);
ANALYZE masterhistory;
