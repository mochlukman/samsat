-- Use existing masterkabkotaall records for out-of-province transfers.
-- For historical transfers, match KotaBadan to kdkabkota to resolve idkabkotaall.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE masterwp ADD COLUMN IF NOT EXISTS idkabkotaall bigint
    REFERENCES masterkabkotaall(idkabkotaall);

COMMIT;
