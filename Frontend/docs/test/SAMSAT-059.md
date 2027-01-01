SAMSAT-059[TRNS-001]:
FE - Pendataan

Format A.C :

Nomor:
SAMSAT-059

Deskripsi: Modul Pendataan Kendaraan dengan validasi status operasional (STNK, Blokir, Terdata) sebelum masuk ke form pendataan.

Given:

User berada di halaman Pendataan.

Sistem telah menampilkan daftar kendaraan pada Tabel Data Kendaraan (Hasil Pilihan Antrean) setelah user memilih data dari Tabel Antrean.

When:

Cek Status Kendaraan: User melihat kolom status pada Tabel Data Kendaraan.

Validasi Sistem: Sistem secara otomatis mengecek status kendaraan:

STNK: (Misal: Masa berlaku habis/mati).

Blokir: (Kendaraan dalam status blokir).

Terdata.

Kendali Tombol:

Jika status adalah "STNK", "Blokir", atau "Terdata", maka Tombol [Proses] dinonaktifkan (Disabled).

Jika status adalah "terdata", maka Tombol [Proses] aktif.

Input Form: User klik Proses (pada data yang valid) -> Masuk ke Form Pendataan -> Isi Tanggal Masa Pajak, Durasi, & Tanggal Pendataan -> Klik Simpan.

Then:

Sistem mencegah user melanjutkan proses pendataan jika kendaraan memiliki catatan blokir.

Tampilan icon blokir saat diarahkan ke pada tombol yang mati (misal: "Proses tidak dapat dilanjutkan karena kendaraan terblokir atau terkena validasi stnk").

Setelah Simpan berhasil, data di Tabel Riwayat Pendataan akan tercatat dengan status "Terdata".

Pass or Not Pass: