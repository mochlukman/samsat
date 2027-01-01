<!-- SAMSAT-001: HALAMAN MENU MASTER KENDARAAN -->

Nama Developer: Ikhlas890
Tanggal Create/Upload: 2026-01-22


Nomor:
SAMSAT-001 - Halaman Menu Master Kendaraan

Deskripsi:
Menyediakan antarmuka untuk mengelola data master kendaraan dengan fitur pencarian tingkat lanjut, termasuk filter presisi (Match) dan filter berbasis wilayah (Lokal).

## Form
| Elemen | Keterangan |
| --- | --- |
| Input Pencarian | Parameter pencarian (misal: Nopol). |
| Checkbox Match | Mengatur pencarian parsial vs spesifik. |
| Checkbox Kendaraan Lokal | Menyaring data berdasarkan wilayah user login. |
| Tombol Tambah Data | Navigasi ke form pengisian kendaraan baru. |

## Tabel A/C
| No | Skenario | Given | When | Then  | Status | Keterangan |
| --- | --- | --- | --- | ---  | --- | --- |
| 1 | Visualisasi Daftar Master Kendaraan | Pengguna membuka menu Master Kendaraan. | Halaman dimuat secara sempurna. | Sistem menampilkan tabel daftar kendaraan yang terdaftar. Tabel memuat kolom informasi penting seperti: Nopol, Nama Pemilik, Tipe Kendaraan, dan informasi relevan lainnya.  | PASSED |  |
| 2 | Fitur Pencarian & Validasi "Checkbox Match" | Pengguna berada di halaman Master Kendaraan dan ingin mencari data tertentu. | Pengguna mengetik parameter (misal: Nopol) di kolom pencarian. Pengguna memilih untuk mencentang atau mengosongkan checkbox "Match". | Jika "Match" TIDAK dicentang: Sistem menampilkan semua data yang mengandung atau merupakan bagian dari kata kunci (Pencarian Parsial). Jika "Match" DICENTANG: Sistem hanya menampilkan data yang sama persis dengan kata kunci yang diketik (Pencarian Spesifik).  | PASSED |  |
| 3 | Filter Kendaraan Lokal (Berdasarkan Wilayah) | Pengguna telah login dan memiliki data Wilayah yang terasosiasi dengan akunnya. | Pengguna melakukan interaksi pada checkbox "Kendaraan Lokal". | Jika "Kendaraan Lokal" DICENTANG: Tabel hanya menampilkan data kendaraan yang berasal dari wilayah yang sama dengan wilayah user login. Jika "Kendaraan Lokal" TIDAK dicentang: Tabel menampilkan seluruh data kendaraan dari semua wilayah tanpa terkecuali.  | PASSED |  |
| 4 | Navigasi Penambahan Data Baru | Pengguna ingin mendaftarkan kendaraan baru ke dalam sistem. | Pengguna menekan tombol "Tambah Data". | Sistem mengarahkan pengguna dari halaman daftar ke halaman Form Pengisian Kendaraan Baru.  | PASSED |  |

Keterangan:
1. Performa: Pencarian otomatis atau manual (tombol cari) harus memberikan respon yang cepat meskipun data kendaraan berjumlah besar.
2. Default State: Secara default, checkbox "Match" dan "Kendaraan Lokal" sebaiknya dalam kondisi tidak tercentang kecuali ditentukan lain oleh kebutuhan bisnis.
3. Data Integrity: Pastikan filter wilayah benar-benar mengunci data berdasarkan ID Wilayah yang tersimpan di session user.

<!-- SAMSAT-OO1: Fungsionalitas Form Master Kendaraan -->

Nomor:
SAMSAT-001

Deskripsi:
Mengimplementasikan proses pengisian data kendaraan yang terintegrasi dengan sistem pusat (Simeri), sistem penyimpanan bertahap, dan modul pembaruan data yang komprehensif.

## Form
| Elemen | Keterangan |
| --- | --- |
| Input Nomor Polisi (Nopol) | Memicu penarikan data otomatis dari Simeri. |
| Tombol Lanjut | Menyimpan data tahap 1 secara temporer dan berpindah ke form berikutnya. |
| Tombol Simpan | Menyimpan pembaruan data pada mode edit. |

## Tabel A/C
| No | Skenario | Given | When | Then  | Status | Keterangan |
| --- | --- | --- | --- | ---  | --- | --- |
| 1 | Integrasi Data Otomatis (Tarik Data Simeri) | Pengguna sedang berada di halaman tambah data baru. Sistem terhubung dengan database pusat (Simeri). | Pengguna menginput Nomor Polisi (Nopol) pada kolom yang tersedia. | Sistem melakukan penarikan data secara otomatis. Kolom informasi kendaraan lainnya terisi secara otomatis tanpa perlu input manual. Validasi: Jika Nopol tidak ditemukan di Simeri, muncul peringatan "Data tidak ditemukan". Validasi: Jika Nopol sudah tersimpan ke database, muncul peringatan "Data sudah tersimpan". Validasi: Jika Nopol berdasarkan wilayah user yang sedang login, muncul peringatan "User tidak diizinkan mengambil di luar wilayah".  | PASSED |  |
| 2 | Penyimpanan Bertahap (Step 1) | Pengguna telah berhasil menarik data atau mengisi informasi awal. Pengguna berada di bagian pertama formulir. | Pengguna menekan tombol "Lanjut". | Sistem menyimpan data secara temporer (mengamankan data agar tidak hilang jika koneksi terputus). Pengguna diarahkan ke bagian formulir berikutnya (Form Data Kendaraan detail).  | PASSED |  |
| 3 | Visualisasi Data Lengkap (Mode Edit) | Pengguna berada di halaman utama Master Kendaraan. Pengguna memilih salah satu data dan menekan tombol "Edit". | Halaman Edit berhasil dimuat. | Sistem menyatukan dan menampilkan seluruh kategori data dalam satu layar (Data Wajib Pajak, Data Kendaraan, dan Data BPKB). Memudahkan pengguna untuk melakukan pengecekan ulang (cross-check) antar kategori data tanpa berpindah tab.  | PASSED |  |
| 4 | Pembaruan Data & Konfirmasi | Pengguna telah selesai melakukan perubahan informasi pada form edit. | Pengguna menekan tombol "Simpan". | Sistem menampilkan dialog konfirmasi bahwa "Data Berhasil Diubah". Perubahan tersimpan secara permanen ke database. Sistem mengarahkan kembali pengguna ke halaman Daftar Utama Master Kendaraan.  | PASSED |  |

Keterangan:
1. Keamanan Data: Sistem harus memastikan data yang sudah di-input pada "Tahap 1" tidak hilang meski browser tertutup secara tidak sengaja.
