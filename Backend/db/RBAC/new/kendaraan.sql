-- Run after the appgroupuser and approle seeds. Leaves existing grants intact.
-- Compare the proposed grants with the deployment's group policy before rollout.
BEGIN;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.approle
        WHERE (roleid = '03.09.' AND link IS DISTINCT FROM '/kendaraan/kendaraan-stnk')
           OR (roleid = '03.10.' AND link IS DISTINCT FROM '/kendaraan/kendaraan-pengesahan')
    ) THEN
        RAISE EXCEPTION 'Kendaraan STNK role IDs already assigned to other menus';
    END IF;
END $$;

INSERT INTO public.approle (roleid, idapp, "role", role_type, menuid, parentid, link, kdlevel, is_show, created_by)
VALUES ('03.09.', 2, 'Cetak STNK', 'D ', '309', '3', '/kendaraan/kendaraan-stnk', 2, 1, 'legacy_rbac'),
       ('03.10.', 2, 'Pengesahan STNK', 'D ', '310', '3', '/kendaraan/kendaraan-pengesahan', 2, 1, 'legacy_rbac')
ON CONFLICT (roleid) DO NOTHING;

-- Menu suffixes from tblGroupFungsi, limited to implemented actions.
WITH grants(kdgroup, menus) AS (VALUES
    ('administrator', '1 2 3 4 7 8 9 10'),
    ('polisi', '1 3 4 5 6 8 9 10'),
    ('adminpol', '1 2 3 4 5 6 7 8 9 10'),
    ('adminupt', '1 3 5 6'), ('pendaftaran', '1 5 6'), ('penagihan', '1 3'),
    ('bapenda', '1 2'), ('jr', '1'), ('adminjr', '1'), ('penetapan', '1'),
    ('penerimaan', '1'), ('hittarif', '1')
)
INSERT INTO public.appotor (kdgroup, roleid, ket, created_by, updated_by)
SELECT g.kdgroup, r.roleid, 'Legacy Kendaraan', 'legacy_rbac', 'legacy_rbac'
FROM grants g JOIN public.appgroupuser u ON u.kdgroup = g.kdgroup
JOIN public.approle r ON r.roleid = '03.' OR
    (r.parentid = '3' AND r.roleid = ANY(ARRAY(
        SELECT '03.' || lpad(n, 2, '0') || '.' FROM unnest(string_to_array(g.menus, ' ')) AS t(n)
    )))
ON CONFLICT (kdgroup, roleid) DO NOTHING;
COMMIT;
