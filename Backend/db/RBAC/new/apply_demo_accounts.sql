-- Local demo only. Includes administrator access with a shared test password.
-- APPLY: run this whole file once in the local newsamsat database. Changes are committed.
-- Change 5 below to select another UPT. Existing usernames are never updated.
-- If the editor reports 25P02, run ROLLBACK separately in that connection first.
-- All inserts are skipped if the UPT or any of the 13 groups is missing.
BEGIN;
WITH demo_config AS (
    SELECT 5::bigint AS idupt, current_date + 7 AS expires_on
), demo_groups(kdgroup, pwd) AS (
    VALUES
    ('administrator', '$2b$12$udlPL4vR.i5XB.SS6tibmeVb7.7M4/Nt1IX7xCi321n38IkxMI9DG'),
    ('adminjr', '$2b$12$tHYc9VH05BjZNT8bdurXLO7caKD5Rc3P9KVm9Ku4F1uwcH7VcSRSq'),
    ('adminpol', '$2b$12$95hioLMxN8WAAcEjakd8HuFMUito9E6DZ4NnUEWgOZh9Fo/lAjtlu'),
    ('adminupt', '$2b$12$.SfNxlzaFeN8/D/INrl.1uZFT9iXE5xGFbDNrQU6lfWsJ4ZTgcEam'),
    ('bapenda', '$2b$12$Px1P4RXo3lZae/pbCHWTy.Zk09hjQblhwzOdHf.PKo5SiqZhJ4IRa'),
    ('dealer', '$2b$12$ZEf7EKTr6dKJBc/q7SiqAenm2vCmeB2VsylDniZ5W7bVBJMbMQuDC'),
    ('hittarif', '$2b$12$JTBGq9hbA6exr9t.kL8SauLts4nnwbvhPfVhlhBhn2iGxNgXZzmYO'),
    ('jr', '$2b$12$LjIO3wzqvBKd3vMR/IwP9ejm9nmpkSZpIpytrIvzA/kzmIfJKiVYK'),
    ('penagihan', '$2b$12$U6eD/SMlGTZGWSG6lRzoSe5DrormHMZSIeOMzXZ.asYo7cxTFXyb2'),
    ('pendaftaran', '$2b$12$bsTAswCZnN16yQHZOpUrQOxr45BnP1Fd6pC/4s52qv8Z7L7k23SDm'),
    ('penerimaan', '$2b$12$47Fl8Aeu32Mf/AcW4cgpvuBUnW1aG82JmariLqx5y.mEABOU2vJrG'),
    ('penetapan', '$2b$12$aM/jO0q.OtvII2J2ziZqA.ZDvgxHabIhuvHCkBGpNUwz7u8a3kOb2'),
    ('polisi', '$2b$12$waMKtEStesD01FMJLfYnxuw9NzFpWoySHhWELA5CaUR8nFglhQK9q')
), validated_config AS (
    SELECT c.*
    FROM demo_config c
    JOIN public.masterupt u USING (idupt)
    WHERE NOT EXISTS (
        SELECT kdgroup FROM demo_groups EXCEPT SELECT kdgroup FROM public.appgroupuser
    )
)
INSERT INTO public.appuser
    (userid, kdgroup, nama, idupt, kdtahap, status, masaaktif, pwd, created_by, updated_by)
SELECT d.kdgroup || '_demo', d.kdgroup, 'Demo - ' || g.nmgroup, c.idupt,
       '1', '1', c.expires_on, d.pwd, 'demo_seed', 'demo_seed'
FROM demo_groups d
JOIN public.appgroupuser g USING (kdgroup)
CROSS JOIN validated_config c
WHERE NOT EXISTS (
    SELECT FROM public.appuser u WHERE lower(u.userid) = d.kdgroup || '_demo'
)
ON CONFLICT (userid) DO NOTHING
RETURNING userid, kdgroup, idupt, masaaktif;

COMMIT;

SELECT current_database() AS database_name, userid, kdgroup, status, masaaktif
FROM public.appuser
WHERE right(userid, 5) = '_demo'
ORDER BY userid;
