SAMSAT-049[KEND-003]: Page Mutasi Keluar

Format A.C :

Nomor:
SAMSAT-049

- Scenario 1: 
Pencarian dan Validasi oleh Admin UPT

Given: 
Pengguna login sebagai Admin UPT dan membuka halaman Mutasi Keluar.

When: 
* Pengguna memasukkan Nomor Polisi pada komponen pencarian.

Pengguna menekan tombol Cari.

Pengguna mengklik tombol Edit pada baris data kendaraan yang ditemukan.

Pengguna mengisi Tanggal Validasi Admin UPT dan menekan tombol Simpan.

Then: 
* Data berhasil diperbarui dengan status validasi UPT.

Data tersebut kini otomatis muncul di tabel milik User Kepolisian untuk tahap selanjutnya.

Pass or Not Pass:

- Scenario 2: 
Validasi Kendaraan oleh User Kepolisian

Given: 
Pengguna login sebagai User Kepolisian dan membuka halaman Mutasi Keluar.

When: 
* Pengguna melihat daftar data yang telah divalidasi oleh Admin UPT.

Pengguna mengklik tombol Edit pada data kendaraan tersebut.

Pengguna mengisi Tanggal Validasi Kepolisian.

Pengguna menekan tombol Simpan.

Then: 
* Status data kendaraan di tabel user kepolisian kolom tanggal validasi kepolisian tersimpan

Pass or Not Pass: