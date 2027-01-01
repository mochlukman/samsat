SAMSAT-060[TRNS-002]:
FE - Penetapan

Format A.C :

Nomor:
SAMSAT-060

Deskripsi: Implementasi halaman Penetapan Pajak Kendaraan untuk memproses data yang telah berstatus "Terdata" menjadi data yang siap masuk ke tahap Ketetapan.

Given:

User telah berhasil login ke sistem eSamsat.

Terdapat data kendaraan yang telah melalui proses di menu Pendataan dengan status "Terdata".

Data yang ditampilkan di tabel hanya data yang belum dilakukan proses penetapan.

When:

Navigasi: User masuk ke menu Penetapan.

Pencarian: User mencari data menggunakan:

Input Nomor Polisi.

Checkbox Match.

Proses Data: User memilih data dari Tabel Daftar Penetapan lalu klik tombol [Proses] pada kolom aksi.

Input Form: Di halaman Form Penetapan:

User memilih Tanggal Penetapan.

Sistem menampilkan data kendaraan dan jenis flow secara otomatis.

Simpan: User klik tombol [Simpan].

Then:

Sistem memvalidasi inputan (Tanggal Penetapan wajib diisi).

Setelah berhasil disimpan, muncul notifikasi "Data Berhasil Ditetapkan".

Logika Perpindahan Data:

Data tersebut secara otomatis hilang (tidak ditampilkan lagi) dari Tabel Daftar Penetapan.

Data tersebut secara otomatis pindah/muncul di Menu Ketetapan.

Status data diperbarui (misal: dari "Terdata" menjadi "SKP").

Pass or Not Pass: