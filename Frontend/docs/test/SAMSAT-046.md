SAMSAT-046[KEND-002]:
Page Mutasi Masuk

Format A.C :

Nomor:
SAMSAT-046

deskripsi:
Mengelola proses pendaftaran Mutasi Masuk yang terdiri dari tiga jalur: Mutasi Masuk Dalam Provinsi (berdasarkan validasi Kepolisian), Mutasi Masuk Luar Provinsi (via integrasi SIMERI), dan Entri Manual.

- Scenario 1: Mutasi Masuk Dalam Provinsi (Lanjutan Mutasi Keluar)

Given: Pengguna berada di halaman Mutasi Masuk dan ingin Mutasi Masuk Dalam Provinsi.

When: * Pengguna memasukkan Nomor Polisi Lama pada kolom pencarian.

Sistem melakukan pengecekan status validasi pada modul Mutasi Keluar.

Then: * Jika Berhasil: Data muncul di tabel hasil pencarian (Hanya jika data sudah divalidasi oleh User Kepolisian).

Jika Gagal: Muncul pesan error: "Data tidak valid untuk mutasi masuk."

Proses Lanjut: Pengguna klik tombol Edit, memasukkan Nomor Polisi Baru, lalu sistem menampilkan form yang terisi otomatis. Pengguna dapat mengubah data dan menekan tombol Simpan.

Output: Data yang disimpan muncul di tabel Daftar Mutasi Masuk.

- Scenario 2: Mutasi Masuk Luar Provinsi (Integrasi SIMERI)

Given: Pengguna memilih kategori Luar Provinsi.

When: * Pengguna klik tombol Tambah Data.

Pengguna memasukkan Nomor Polisi pada kolom pencarian yang terintegrasi dengan API SIMERI.

Then: * Jika Data Ditemukan: Sistem menampilkan form input dengan data yang terisi otomatis berdasarkan respon SIMERI.

Jika Simpan: Pengguna menekan tombol Simpan, dan data tersimpan ke dalam Daftar Mutasi Masuk.

- Scenario 3: Mutasi Masuk Entri Manual

Given: Pengguna berada di menu Mutasi Masuk.

When: * Pengguna memberikan centang (checklist) pada opsi Entri Manual.

Pengguna klik tombol Tambah Data.

Then: * Sistem menampilkan form kosong yang wajib diisi secara manual oleh pengguna.

Pengguna mengisi seluruh field wajib dan menekan tombol Simpan.

Data berhasil tersimpan dan muncul di tabel Daftar Mutasi Masuk.

- Scenario 4: Manajemen Daftar Mutasi Masuk (UI & Aksesibilitas)

Given: Pengguna melihat tabel Daftar Mutasi Masuk.

Then: * Pagination: Menampilkan jumlah total data dan navigasi halaman dengan benar.

Aksi Edit: Pengguna dapat mengubah data yang sudah masuk jika terdapat kesalahan input.

Aksi Batal: Pengguna dapat membatalkan proses mutasi masuk (data akan dihapus/diubah statusnya menjadi batal).

Pass or Not Pass: