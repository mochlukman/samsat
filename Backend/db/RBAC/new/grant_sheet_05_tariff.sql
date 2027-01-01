-- Apply after seeding appgroupuser and approle. Sheet 05 row 13.
-- Dealer shares the menu but access_policy permits only GET kendaraan.
INSERT INTO public.appotor (kdgroup, roleid, ket, created_by, updated_by)
SELECT g.kdgroup, r.roleid, 'Matriks Hak Akses - 05 Hitung Tarif', 'matrix_05', 'matrix_05'
FROM public.appgroupuser g
CROSS JOIN public.approle r
WHERE g.kdgroup IN ('administrator', 'dealer', 'bapenda', 'polisi', 'adminpol',
                    'jr', 'adminjr', 'adminupt', 'pendaftaran', 'penetapan',
                    'penerimaan', 'penagihan', 'hittarif')
  AND (r.roleid = '04.' OR (r.roleid = '04.06.' AND lower(trim(r.role)) = 'hitung tarif'))
ON CONFLICT (kdgroup, roleid) DO NOTHING;
