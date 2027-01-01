SAMSAT-051[KEND-003]:
Page Mutasi:
Proses Mutasi keluar provinsi
Proses Mutasi dalam provinsi (kab/kota)

Format A.C :

Nomor:
SAMSAT-051

Deskripsi:
Mengelola alur kerja (workflow) eksekusi mutasi kendaraan, baik untuk keluar provinsi (Admin UPT & Kepolisian) maupun perpindahan antar kabupaten/kota dalam provinsi (Kepolisian).

- Scenario 1: Proses Mutasi Keluar Provinsi (Workflow Berjenjang)

Given: Pengguna login sebagai Admin UPT atau User Kepolisian.

When (Admin UPT):

Admin UPT mencari data kendaraan di submenu "Mutasi Keluar".

Admin UPT melakukan pengecekan kelengkapan data dan menekan tombol simpan.

When (User Kepolisian):

User Kepolisian melihat daftar kendaraan yang sudah di-proses awal oleh Admin UPT.

User Kepolisian menekan tombol edit untuk melakukan validasi mutasi keluar by kepolisian.

Then: * data berhasil di mutasi keluar.

- Scenario 2: Proses Mutasi Dalam Provinsi (Antar Kab/Kota)

Given: Pengguna login sebagai User Kepolisian.

When: * User Kepolisian membuka submenu "Mutasi Masuk".

User Kepolisian memasukkan Nomor Polisi dan memilih Kabupaten/Kota Tujuan yang baru.

User Kepolisian menekan tombol "simpan".

Then: * Sistem memperbarui Kode wilayah kendaraan pada database Master WP.

Sistem secara otomatis menyesuaikan Seri Nomor Polisi jika perpindahan wilayah mengakibatkan perubahan kode plat (misal: dari kode wilayah A ke kode wilayah B).