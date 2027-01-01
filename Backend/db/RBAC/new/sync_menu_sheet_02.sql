-- PostgreSQL | Matriks Hak Akses.xlsx, 02 Matriks Menu, 2026-12-29
-- Run the whole file in a fresh session. The final ROLLBACK previews the changes.
-- To apply, change ONLY the final ROLLBACK to COMMIT and rerun the whole file.
-- This reconciles direct grants (check = grant, dash = remove) for the listed
-- roles and groups. Existing matching rows, headers, dashboard, report children,
-- other roles and other groups are preserved. No CRUD flags or users are changed.
-- Rows 5, 7 and 8 share Master kendaraan (union). Rows 42 + 43 share Wilayah.
-- Rows 13 + 14 have current roles despite yellow shading, so use their checks.
-- Row 24 has no dedicated role. Row 17 is a separate vehicle entry
-- with no match. Sheet 05 row 13 overrides row 45 for Hitung Tarif. Dealer can only look up vehicles.
-- STPD is unconfirmed and missing locally. Report its grants without applying them.
-- User Aplikasi opens the user's own account for non-admins. Admin overrides
-- and other application policies still apply. Refresh sessions after commit.

BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.approle, public.appgroupuser IN SHARE MODE;
LOCK TABLE public.appotor IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE matrix_groups (kdgroup text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO matrix_groups VALUES
    ('administrator'), ('dealer'), ('bapenda'), ('polisi'), ('adminpol'), ('jr'), ('adminjr'), ('adminupt'), ('pendaftaran'), ('penetapan'), ('penerimaan'), ('penagihan'), ('hittarif');

CREATE TEMP TABLE matrix_roles (
    roleid text PRIMARY KEY,
    menu text NOT NULL,
    sheet_rows text NOT NULL,
    grants text NOT NULL
) ON COMMIT DROP;
INSERT INTO matrix_roles VALUES
    ('01.01.', 'Data SKPD UPT', '29', 'administrator adminupt'),
    ('01.02.', 'Data Pegawai', '30', 'administrator'),
    ('01.03.', 'Data Bendahara', '31', 'administrator'),
    ('01.04.', 'Data Umum', '32', 'administrator'),
    ('01.05.', 'Data Bank', '33', 'administrator'),
    ('01.06.', 'Jenis Kendaraan', '34', 'administrator'),
    ('01.07.', 'Merk Kendaraan', '35', 'administrator'),
    ('01.08.', 'Model Kendaraan', '36', 'administrator'),
    ('01.09.', 'Data KiosK', '37', 'administrator'),
    ('01.10.', 'Running Text', '38', 'administrator'),
    ('01.11.', 'Data Hari Libur', '44', 'administrator adminupt'),
    ('01.12.', 'Wilayah (Prov s.d RT)', '42, 43', 'administrator polisi adminpol adminupt pendaftaran'),
    ('01.13.', 'Target APBD', '39', 'administrator'),
    ('01.14.', 'Jenis Tarif', '40', 'administrator'),
    ('01.15.', 'Daftar Tarif', '41', 'administrator'),
    ('02.01.', 'Daftar Menu', '57', 'administrator'),
    ('02.02.', 'Group User', '58', 'administrator'),
    ('02.03.', 'Hak Akses', '55', 'administrator'),
    ('02.04.', 'User Aplikasi', '56', 'administrator dealer bapenda polisi adminpol jr adminjr adminupt pendaftaran penetapan penerimaan penagihan hittarif stpd'),
    ('03.01.', 'Master kendaraan', '5, 7, 8', 'administrator dealer bapenda polisi adminpol jr adminjr adminupt pendaftaran penetapan penerimaan penagihan hittarif'),
    ('03.02.', 'Data Historis', '6', 'administrator bapenda adminpol'),
    ('03.03.', 'Blokir Kendaraan', '9', 'polisi adminpol adminupt penagihan'),
    ('03.04.', 'Perubahan Nopol', '10', 'polisi adminpol'),
    ('03.05.', 'Mutasi Masuk', '11', 'polisi adminpol adminupt pendaftaran'),
    ('03.06.', 'Mutasi Keluar', '12', 'polisi adminpol adminupt pendaftaran'),
    ('03.07.', 'Hapus Data', '16', 'adminpol'),
    ('03.08.', 'Migrasi Data', '15', 'polisi adminpol'),
    ('03.09.', 'Cetak STNK', '13', 'polisi adminpol'),
    ('03.10.', 'Pengesahan STNK', '14', 'polisi adminpol'),
    ('04.01.', 'Pendataan', '46', 'adminupt pendaftaran penetapan'),
    ('04.02.', 'Penetapan', '47', 'adminupt penetapan'),
    ('04.03.', 'Ketetapan', '48', 'administrator bapenda polisi adminpol jr adminjr adminupt penetapan penerimaan penagihan'),
    ('04.04.', 'Pembayaran', '49', 'administrator bapenda polisi adminpol jr adminjr adminupt penerimaan'),
    ('04.05.', 'Penagihan', '50', 'administrator bapenda adminupt penagihan'),
    ('04.06.', 'Hitung Tarif', '45', 'administrator dealer bapenda polisi adminpol jr adminjr adminupt pendaftaran penetapan penerimaan penagihan hittarif'),
    ('04.07.', 'Pengajuan', '54', 'adminupt pendaftaran penetapan'),
    ('04.08.', 'Surat Tagihan', '51', 'administrator adminupt penagihan stpd'),
    ('04.09.', 'Rekap Penerimaan', '53', 'polisi adminpol jr adminjr'),
    ('04.10.', 'Hapus NTPD', '52', 'administrator'),
    ('05.01.', 'Setoran Pajak', '25', 'administrator bapenda adminupt penerimaan'),
    ('05.02.', 'Rekap Penerimaan', '26', 'administrator bapenda adminupt penerimaan'),
    ('05.03.', 'BPP Bendahara', '27', 'administrator bapenda adminupt penerimaan'),
    ('05.04.', 'Realisasi Pendapatan', '28', 'administrator bapenda adminupt penerimaan'),
    ('09.01.', 'Daftar Induk', '18', 'administrator bapenda polisi adminpol jr adminjr adminupt pendaftaran penetapan penerimaan penagihan'),
    ('09.02.', 'Buku WP', '19', 'administrator bapenda polisi adminpol jr adminjr adminupt pendaftaran penetapan penerimaan penagihan'),
    ('09.03.', 'Daftar SKP', '20', 'administrator bapenda polisi adminpol jr adminjr adminupt pendaftaran penetapan penerimaan penagihan'),
    ('09.04.', 'Rekapitulasi', '21', 'administrator bapenda polisi adminpol jr adminjr adminupt pendaftaran penetapan penerimaan penagihan'),
    ('09.05.', 'Tunggakan', '22', 'administrator bapenda adminupt penagihan'),
    ('09.06.', 'Data Piutang', '23', 'administrator bapenda');

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM matrix_roles m
        LEFT JOIN public.approle r ON r.roleid = m.roleid
        WHERE lower(trim(r.role)) IS DISTINCT FROM lower(m.menu)
    ) THEN
        RAISE EXCEPTION 'Menu ID or name differs from the reviewed database. Verify approle first.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM matrix_groups g
        LEFT JOIN public.appgroupuser u ON u.kdgroup = g.kdgroup
        WHERE u.kdgroup IS NULL
    ) THEN
        RAISE EXCEPTION 'A required group is missing. Verify appgroupuser first.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM matrix_roles m, unnest(string_to_array(m.grants, ' ')) AS t(code)
        WHERE code <> 'stpd' AND code NOT IN (SELECT kdgroup FROM matrix_groups)
    ) THEN
        RAISE EXCEPTION 'Unknown group in matrix';
    END IF;
END $$;

CREATE TEMP VIEW matrix_diff AS
SELECT m.sheet_rows, m.roleid, m.menu, g.kdgroup,
       CASE WHEN a.roleid IS NULL THEN 'GRANT' ELSE 'REVOKE' END AS change_type
FROM matrix_roles m CROSS JOIN matrix_groups g
LEFT JOIN public.appotor a ON a.roleid = m.roleid AND a.kdgroup = g.kdgroup
WHERE (a.roleid IS NOT NULL) <> (g.kdgroup = ANY(string_to_array(m.grants, ' ')));

CREATE TEMP TABLE matrix_changes ON COMMIT DROP AS TABLE matrix_diff;
SELECT * FROM matrix_changes ORDER BY roleid, kdgroup;
SELECT change_type, count(*) AS assignments FROM matrix_changes GROUP BY change_type;
SELECT sheet_rows, roleid, menu, 'stpd' AS pending_group
FROM matrix_roles WHERE 'stpd' = ANY(string_to_array(grants, ' '));

DELETE FROM public.appotor a USING matrix_changes c
WHERE c.change_type = 'REVOKE' AND a.kdgroup = c.kdgroup AND a.roleid = c.roleid;

INSERT INTO public.appotor (kdgroup, roleid, ket, created_by, updated_by)
SELECT kdgroup, roleid, 'Matriks Hak Akses - 02 Matriks Menu', 'matrix_02', 'matrix_02'
FROM matrix_changes WHERE change_type = 'GRANT';

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM matrix_diff) THEN
        RAISE EXCEPTION 'Direct grants still differ after synchronization';
    END IF;
END $$;
DROP VIEW matrix_diff;

ROLLBACK;
