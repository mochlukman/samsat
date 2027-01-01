-- PostgreSQL. Run after appgroupuser and approle are seeded. The appotor
-- export is optional. Existing grants and nonblank descriptions are preserved.
-- This changes menu access only. API checks in access_policy.py still apply.
--
-- Source: legacy/tblGroupUser.sql and tblGroupFungsi.sql (both M and P rows).
-- UPT6 (STPD) has no target group. Do not merge it into penagihan.
-- Dashboard follows the new seed. Legacy numeric headers are replaced by
-- the parents of mapped roles. ADM keeps the full supplied menu set.
-- app001dat and app001mst share Master kendaraan. RW and RT share Wilayah.
-- lap010 belongs to Setoran (site 11). lap008 prints Teguran.
-- sec003 was self-service outside ADM (UserApp.aspx.vb). Do not add user
-- administration for it. Dealer.aspx (app010) is not the new vehicle report.
-- No matching roles for STNK print/validation, lap002 or app013-017/app019.
WITH legacy(code_group, kdgroup, functions) AS (
    VALUES
        ('ADM', 'administrator',
         'app001dat app001his app007 app008 app009 app010 app011 app013 app016 app017 app018 app019 lap001 lap003 lap004 lap005 lap006 lap007 lap008 lap009 lap010 lap011 msp005 msp006 msp007 msp008 msp009 msp010 msp011 msp012 msp013 msp014 msp015 msp016 msp017 msp018 msp019 msp020 sec002 sec003 sec004'),
        ('DLR', 'dealer',
         'app010 sec003'),
        ('KRD', 'bapenda',
         'app001dat app001his app007 app008 app009 app011 app013 app019 lap001 lap003 lap004 lap005 lap006 lap007 lap009 lap010 lap011 sec003'),
        ('POL', 'polisi',
         'app001blk app001mkl app001msk app001mst app001pnp app001prt app001sah app006 app007 app008 lap001 lap003 lap005 lap006 lap010 msp005 msp006 sec003'),
        ('POL1', 'adminpol',
         'app001blk app001del app001his app001mkl app001msk app001mst app001pnp app001prt app001sah app006 app007 app008 lap001 lap003 lap005 lap006 lap010 msp005 msp006 sec003'),
        ('UJR', 'jr',
         'app001dat app002 app007 app008 lap001 lap002 lap003 lap005 lap006 lap010 sec003'),
        ('UJR1', 'adminjr',
         'app001dat app002 app007 app008 lap001 lap002 lap003 lap005 lap006 lap010 sec003'),
        ('UPT', 'adminupt',
         'app001blk app001mkl app001msk app001mst app002 app003 app004 app005 app007 app008 app009 app011 app013 app014 app015 app016 app017 app018 app019 lap001 lap003 lap005 lap006 lap007 lap008 lap009 lap010 lap011 msp005 msp006 msp009 msp010 sec003'),
        ('UPT1', 'pendaftaran',
         'app001mkl app001msk app001mst app002 app003 app005 app013 app019 lap001 lap003 lap005 lap006 msp005 msp006 sec003'),
        ('UPT2', 'penetapan',
         'app001dat app003 app004 app005 app008 app013 app019 lap001 lap003 lap005 lap006 sec003'),
        ('UPT3', 'penerimaan',
         'app001dat app007 app008 app011 app013 app019 lap001 lap003 lap005 lap006 lap007 lap009 lap010 sec003'),
        ('UPT4', 'penagihan',
         'app001blk app001dat app008 app009 app013 app019 lap001 lap003 lap005 lap006 lap008 lap011 sec003'),
        ('UPT5', 'hittarif',
         'app001dat app002 sec003')
), role_map(code_fungsi, roleid) AS (
    VALUES
        ('msp009', '01.01.'), -- Data SKPD UPT
        ('msp012', '01.02.'), -- Data Pegawai
        ('msp014', '01.03.'), -- Data Bendahara
        ('msp007', '01.04.'), -- Data Umum
        ('msp013', '01.05.'), -- Data Bank
        ('msp018', '01.06.'), -- Jenis Kendaraan
        ('msp019', '01.07.'), -- Merk Kendaraan
        ('msp015', '01.08.'), -- Model Kendaraan
        ('msp011', '01.09.'), -- Data KiosK
        ('msp020', '01.10.'), -- Running Text
        ('msp010', '01.11.'), -- Data Hari Libur
        ('msp005', '01.12.'), -- Wilayah (Prov s.d RT)
        ('msp006', '01.12.'), -- Wilayah (Prov s.d RT)
        ('msp008', '01.13.'), -- Target APBD
        ('msp017', '01.14.'), -- Jenis Tarif
        ('msp016', '01.15.'), -- Daftar Tarif
        ('sec002', '02.03.'), -- Hak Akses
        ('app001mst', '03.01.'), -- Master kendaraan
        ('app001dat', '03.01.'), -- Master kendaraan
        ('app001his', '03.02.'), -- Data Historis
        ('app001blk', '03.03.'), -- Blokir Kendaraan
        ('app001pnp', '03.04.'), -- Perubahan Nopol
        ('app001msk', '03.05.'), -- Mutasi Masuk
        ('app001mkl', '03.06.'), -- Mutasi Keluar
        ('app001del', '03.07.'), -- Hapus Data
        ('app006', '03.08.'), -- Migrasi Data
        ('app003', '04.01.'), -- Pendataan
        ('app004', '04.02.'), -- Penetapan
        ('app008', '04.03.'), -- Ketetapan
        ('app007', '04.04.'), -- Pembayaran
        ('app009', '04.05.'), -- Penagihan
        ('app002', '04.06.'), -- Hitung Tarif
        ('app005', '04.07.'), -- Pengajuan
        ('sec004', '04.10.'), -- Hapus NTPD
        ('app011', '05.01.'), -- Setoran Pajak
        ('lap010', '05.02.'), -- Rekap Penerimaan
        ('lap009', '05.03.'), -- BPP Bendahara
        ('lap007', '05.04.'), -- Realisasi Pendapatan
        ('app018', '05.05.'), -- Setoran Alat Berat
        ('lap001', '09.01.'), -- Daftar Induk
        ('lap008', '09.01.08.'), -- Data Surat Teguran
        ('lap006', '09.02.'), -- Buku WP
        ('lap005', '09.03.'), -- Daftar SKP
        ('lap003', '09.04.'), -- Rekapitulasi
        ('lap011', '09.05.'), -- Tunggakan
        ('lap004', '09.06.')  -- Data Piutang
), mapped AS (
    SELECT l.kdgroup, m.roleid
    FROM legacy l
    JOIN role_map m ON m.code_fungsi = ANY(string_to_array(l.functions, ' '))
    UNION
    SELECT kdgroup, '00.' FROM legacy
    UNION
    -- CetDaftarInduk.aspx and its group-specific AddAkses options.
    SELECT l.kdgroup, report.roleid
    FROM legacy l
    CROSS JOIN (VALUES
        ('09.01.01.', 'lap001'), ('09.01.02.', 'lap001'),
        ('09.01.03.', 'lap001'), ('09.01.04.', 'app001msk'),
        ('09.01.05.', 'app001mkl'), ('09.01.06.', 'app001blk'),
        ('09.01.07.', 'app009')
    ) AS report(roleid, required_code)
    WHERE 'lap001' = ANY(string_to_array(l.functions, ' '))
      AND report.required_code = ANY(string_to_array(l.functions, ' '))
      AND (report.required_code <> 'app009' OR l.code_group LIKE 'UPT%')
    UNION
    -- Pin the administrator override to this snapshot, excluding future roles.
    SELECT 'administrator', unnest(ARRAY[
        '00.', '01.', '01.01.', '01.02.', '01.03.', '01.04.', '01.05.', '01.06.',
        '01.07.', '01.08.', '01.09.', '01.10.', '01.11.', '01.12.', '01.13.', '01.14.',
        '01.15.', '01.16.', '02.', '02.01.', '02.02.', '02.03.', '02.04.', '03.',
        '03.01.', '03.02.', '03.03.', '03.04.', '03.05.', '03.06.', '03.07.', '03.08.',
        '04.', '04.01.', '04.02.', '04.03.', '04.04.', '04.05.', '04.06.', '04.07.',
        '04.08.', '04.09.', '04.10.', '05.', '05.01.', '05.02.', '05.03.', '05.04.',
        '05.05.', '09.', '09.01.', '09.01.01.', '09.01.02.', '09.01.03.', '09.01.04.', '09.01.05.',
        '09.01.06.', '09.01.07.', '09.01.08.', '09.02.', '09.03.', '09.04.', '09.05.', '09.06.'
    ])
), grants AS (
    SELECT kdgroup, roleid FROM mapped
    UNION
    SELECT kdgroup, left(roleid, 3) FROM mapped
    UNION
    SELECT kdgroup, left(roleid, 6) FROM mapped WHERE length(roleid) = 9
)
INSERT INTO public.appotor AS a (kdgroup, roleid, ket, created_by, updated_by)
SELECT kdgroup, roleid,
       CASE WHEN kdgroup = 'administrator' THEN 'Super Admin'
            ELSE 'Legacy RBAC - ' || kdgroup END,
       'legacy_rbac', 'legacy_rbac'
FROM grants
ON CONFLICT (kdgroup, roleid) DO UPDATE
SET ket = EXCLUDED.ket, updated_at = now(), updated_by = EXCLUDED.updated_by
WHERE NULLIF(btrim(a.ket), '') IS NULL;
