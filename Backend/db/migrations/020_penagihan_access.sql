BEGIN;

-- app009 maps to Transaksi / Penagihan only. Keep the shared parent and CRUD flags.
DELETE FROM public.appotor
WHERE roleid = '04.05.' AND kdgroup IN ('adminpol', 'polisi');

INSERT INTO public.appotor (kdgroup, roleid, ket, created_by, updated_by)
SELECT kdgroup, '04.05.', 'Penagihan', 'legacy_rbac', 'legacy_rbac'
FROM public.appgroupuser
WHERE kdgroup IN ('administrator', 'adminupt', 'penagihan', 'bapenda')
ON CONFLICT (kdgroup, roleid) DO NOTHING;

COMMIT;
