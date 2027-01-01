-- PostgreSQL. Resolve existing duplicates with the business owner before rollout.
SELECT idwp, masaawal, masaakhir, count(*)
FROM transpenagihan GROUP BY idwp, masaawal, masaakhir HAVING count(*) > 1;

BEGIN;
CREATE TABLE IF NOT EXISTS app_login_session (
    digest varchar(64) PRIMARY KEY,
    userid varchar(100) NOT NULL,
    expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_app_login_session_userid ON app_login_session (userid);
CREATE INDEX IF NOT EXISTS ix_app_login_session_expires_at ON app_login_session (expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS uq_transpenagihan_periode
    ON transpenagihan (idwp, masaawal, masaakhir);
COMMIT;
