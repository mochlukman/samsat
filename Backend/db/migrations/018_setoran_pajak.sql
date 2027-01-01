-- Targeted alternative to 016_remap_appotor.sql for legacy app011.
-- Run once after appgroupuser and approle are seeded. Does not change CRUD flags.
INSERT INTO public.appotor (kdgroup, roleid, ket, created_by, updated_by)
SELECT g.kdgroup, r.roleid, 'Legacy RBAC - app011', 'legacy_rbac', 'legacy_rbac'
FROM public.appgroupuser g
CROSS JOIN public.approle r
WHERE g.kdgroup IN ('administrator', 'adminupt', 'penerimaan', 'bapenda')
  AND r.roleid IN ('05.', '05.01.')
ON CONFLICT (kdgroup, roleid) DO NOTHING;
