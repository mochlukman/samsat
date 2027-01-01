# Hasil perbaikan keamanan e-SAMSAT Demo

17 Desember 2026 | Rahasia - Internal | Pemerintah Provinsi Maluku Utara

## Ringkasan hasil

### Keputusan rilis

Tunda penggunaan data nyata. Pembatasan wilayah untuk KTP, setoran pajak dan pegawai lulus uji lokal. Tim belum menguji server demo, sertifikat, konfigurasi proxy atau hak PostgreSQL. Semua temuan tetap memerlukan verifikasi sebelum penutupan formal.

Acuan pemeriksaan adalah Laporan Uji Ulang Keamanan e-SAMSAT Demo versi 1.1 tanggal 16 Desember 2026. Perubahan lokal berangkat dari Backend 7d7f8e6 dan Frontend 0b8ee84. Pengujian menggunakan data sintetis dan SQLite. Tidak ada perubahan pada akun, data atau layanan demo.

### Hasil pengujian

- Backend terfokus | 49 lulus pada test_security.py, test_audit_remediation.py dan test_setoran_pajak_list.py. Hasil ini termasuk dalam rangkaian lengkap.
- Backend lengkap | 122 lulus, 9 dilewati dan 2 gagal. Pengujian yang dilewati tidak menjadi bukti keberhasilan.
- Frontend | 17 tes Node lulus. Build TypeScript dan Vite berhasil dengan peringatan ukuran bundel. Pemeriksaan hasil build tidak menemukan contoh angka dan pelat yang dilaporkan.

### Dua kegagalan yang sudah ada

Kedua tes juga gagal saat dijalankan terpisah pada salinan Backend 7d7f8e6. Tes konfigurasi alur di test_hitung_tarif.py merujuk variabel res yang belum didefinisikan. Tes penetapan di test_penetapan_process.py mengharapkan nilai '2' dan menerima '1'. Konfirmasi aturan bisnis sebelum mengubah logika penetapan atau ekspektasi tes.

### Dampak bagi pengguna

Pengguna perlu masuk kembali setelah pergantian format token. Administrator pusat tetap dapat melihat lintas wilayah. Peran dengan akses wilayah memerlukan pemetaan UPT atau kabupaten yang valid. Dashboard sementara menampilkan petunjuk layanan sampai sumber data ringkasan tersedia.

## Akses dan validasi aplikasi

### P-02 | Kritis | KTP - lulus lokal

API membatasi daftar, total dropdown, pencarian dan detail berdasarkan kabupaten/kota akun. Perubahan data tidak boleh memindahkan wilayah melalui formulir KTP. Tes dua wilayah memeriksa hasil lokal, respons 404 untuk detail luar wilayah, 403 tanpa pemetaan, dan akses administrator. Tinjau riwayat akses KTP bersama pengelola sistem.

### P-03 | Tinggi | Setoran - lulus lokal

Daftar memakai UPT sesi meskipun klien meminta UPT lain. Pemeriksaan kepemilikan mencakup detail, cetak, pembayaran tersedia dan perubahan setoran. API memeriksa UPT bendahara saat membuat atau mengubah header. Tes mencakup pengabaian parameter UPT, penolakan pindah UPT dan akses ke ID luar unit. Uji lagi proses simpan rincian dan cetak dengan view PostgreSQL.

### P-04 | Sedang | Pegawai - lulus lokal

Daftar dan detail mengikuti UPT. NIK, telepon dan ID KTP disembunyikan bagi nonadministrator. NIP tetap tersedia untuk laporan. Akses langsung master pegawai dibatasi ke administrator, adminupt, bapenda, penerimaan, penagihan dan penetapan. Pemilik proses perlu mengonfirmasi daftar peran tersebut dan menguji pemilihan penanda tangan.

### P-05 | Sedang | Pencarian kendaraan - lulus lokal

API menolak wildcard, parameter asing termasuk search_key dan search_value, serta teks bebas di bawah tiga karakter. Gunakan nama kolom sebagai parameter. Pencocokan persis dan kode pendek dikecualikan dari batas panjang. Batas halaman 200 baris. Pemantauan volume pencarian masih perlu disiapkan.

### P-06 | Rendah | Masa pajak - lulus lokal

Hitung dan cetak menerima yearcount 1 sampai 30 atau tanpa nilai. Layanan mensyaratkan minimal satu tahun. Nilai -5, 0 dan 999 menghasilkan JSON 422. Tes tahun kabisat memastikan 29 Februari bergeser ke 28 Februari pada tahun biasa berikutnya. Konfirmasi batas maksimum dengan pemilik proses.

### P-12 | Rendah | Dashboard - build terverifikasi

Kartu, grafik dan log transaksi simulasi dihapus dari DashboardPage.tsx. Tim perlu memeriksa tampilan setelah login pada hasil deployment.

## Sesi, infrastruktur dan tindak lanjut

### P-01 | Tinggi | HTTPS - terbuka

Infrastruktur perlu memasang sertifikat sah di kedua host, mengaktifkan redirect 301 dan HSTS, lalu membangun ulang frontend dengan API HTTPS. Verifikasi cookie __Host-samsat, Secure, HttpOnly dan SameSite. Selama HTTP masih digunakan, kredensial dan token tetap berisiko.

### P-07 dan P-08 | Sedang | Batas permintaan - sebagian

Penghitung atomik di tabel app_request_window dipakai bersama antarproses. Batas per 60 detik adalah 60 GET publik per IP per rute, 20 login per IP dan 8 login per pasangan IP dan ID pengguna. Respons 429 menyertakan Retry-After. Login berhasil juga dihitung. Uji lintas worker dan pastikan proxy meneruskan alamat klien tepercaya. Jeda adaptif belum diterapkan.

### P-09 | Sedang | SQL Server lama - perlu verifikasi

Kode awal sudah menghapus rute mobile lama. Tes memastikan rute tersebut tidak terdaftar. Periksa layanan terpisah, rotasi kunci lama dan tinjau akun SQL Server serta hash MD5 yang tersisa.

### P-10 dan P-13 | Sedang dan rendah | Akun - sebagian

Sesi berlaku maksimal dua jam dan berakhir setelah sekitar 30 menit tanpa aktivitas. Sandi baru wajib minimal 12 karakter dan melewati pemeriksaan pola umum. Mode HTTP masih memakai sessionStorage. MFA administrator, penggantian sandi bawaan dan pemeriksaan akun aktif masih perlu dilakukan.

### P-11 dan P-14 | Rendah dan sedang | Infrastruktur - terbuka

Periksa banner IIS, ASP.NET dan Uvicorn dari luar proxy. Uji CSP tanpa style inline termasuk alur cetak. DBA perlu memisahkan role aplikasi dan laporan, mencabut hak berlebih dan menguji Row Level Security pada tabel wilayah. Kontrol ini belum diverifikasi pada server.

### Urutan penerapan dan bukti

1. Siapkan TLS dan role database. Pastikan tabel app_request_window beserta indeks deadline tersedia sebelum trafik masuk. Aplikasi mendaftarkannya melalui create_all. Beri role runtime akses baca, tambah, ubah dan hapus pada tabel penghitung.
2. Rilis backend dan frontend bersama. Uji dua UPT dengan data sintetis. Catat respons 200 untuk akses sah, 404 untuk objek luar wilayah dan 403 bila pemetaan kosong.
3. Simpan hasil uji login, batas permintaan, sertifikat, header dan izin database tanpa token atau data pribadi. Minta tim audit memverifikasi ulang sebelum membuka akses lebih luas.
