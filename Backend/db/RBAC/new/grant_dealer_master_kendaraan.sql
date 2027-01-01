-- Apply only the Dealer grant from sheet 02 row 7. No changes to reports or CRUD flags.
BEGIN;
INSERT INTO public.appotor (kdgroup, roleid, ket, created_by, updated_by)
SELECT g.kdgroup, r.roleid, 'Matriks Hak Akses - 02 Matriks Menu', 'matrix_02', 'matrix_02'
FROM public.appgroupuser g CROSS JOIN public.approle r
WHERE g.kdgroup = 'dealer' AND r.roleid = '03.01.'
  AND lower(trim(r.role)) = 'master kendaraan'
ON CONFLICT (kdgroup, roleid) DO NOTHING;
COMMIT;

SELECT a.kdgroup, a.roleid, r.role, g.stview
FROM public.appotor a
JOIN public.approle r USING (roleid)
JOIN public.appgroupuser g USING (kdgroup)
WHERE a.kdgroup = 'dealer' AND a.roleid = '03.01.';
