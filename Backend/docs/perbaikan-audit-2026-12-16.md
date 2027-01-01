# Status 24 temuan audit keamanan e-SAMSAT Demo

**16 Desember 2026 · Internal · Backend dan Frontend**

**13 temuan masih memerlukan tindakan perbaikan.** Sebanyak 11 temuan lainnya siap diuji ulang. Belum ada temuan yang dinyatakan ditutup melalui pengujian ulang formal.

Acuan penomoran dan tingkat risiko adalah bagian 1.3 laporan `Laporan_Audit_Pentest_eSAMSAT_Demo.pdf`. Status di bawah merupakan penilaian tim pengembangan berdasarkan kode, hasil uji lokal dan log deployment yang tersedia. Penutupan setiap temuan memerlukan bukti pengujian ulang sesuai bagian 7.3 laporan.

| Status | Jumlah | Persentase | Arti |
|---|---:|---:|---|
| Siap diuji ulang | 11 | 45,8% | Perubahan kode untuk temuan utama sudah tersedia. Perilaku di server perlu dikonfirmasi. |
| Sebagian | 10 | 41,7% | Sudah ada perbaikan, tetapi masih ada pekerjaan pada aplikasi, integrasi, database atau konfigurasi. |
| Terbuka | 3 | 12,5% | Kontrol utama belum diterapkan pada lingkungan yang diaudit. |
| **Total** | **24** | **100%** | |

## Urutan tindak lanjut yang disarankan

| Prioritas | Temuan | Penanggung jawab yang disarankan | Hasil yang dituju |
|---|---|---|---|
| P0 | F-02 | Backend dan pemilik proses | Matriks hak 13 grup disetujui dan akses antarwilayah dibatasi. |
| P0 | F-24 | Backend dan DBA PostgreSQL | Indeks unik terpasang dan dua permintaan bersamaan hanya menghasilkan satu tagihan. |
| P0 | F-04, F-14 | Tim mobile, DBA dan infrastruktur | Kunci lama dicabut, akses istimewa dikurangi dan rotasi kredensial tercatat. |
| P0 sebelum produksi | F-05, F-12, F-22 | Infrastruktur IIS, frontend dan backend | Sertifikat kedua host valid. HTTPS, header keamanan dan sesi browser teruji. |
| P1 | F-06, F-10, F-13 | Backend dan DevOps | Pembatasan login lintas proses, pelacakan kesalahan dan pemeriksaan repositori berjalan. |
| P1 | F-09, F-23 | Backend dan infrastruktur | Batas unggahan, antivirus dan pengamanan unduhan teruji. |
| P1 | F-11 | DBA SQL Server | Prosedur lama aman dijalankan secara bersamaan. |

**Keputusan sementara untuk demo.** HTTP masih digunakan selama sertifikat belum tersedia. Batasi demo pada lingkungan terisolasi dengan data sintetis dan akun uji. Token Bearer disimpan per tab dan terkirim melalui HTTP tanpa enkripsi. Penundaan tiga temuan terkait HTTPS menyisakan 10 temuan lain yang dapat dikerjakan sekarang. Lihat [konfigurasi HTTP dan HTTPS](deploy-https.md).

## Status per temuan

### Terbuka · 3 temuan

| ID | Risiko | Temuan dan kondisi saat ini | Syarat penutupan |
|---|---|---|---|
| F-05 | Tinggi | HTTPS dan HSTS. Kedua host demo masih menggunakan HTTP. Sertifikat yang diperiksa sebelumnya hanya mencakup host ePAD. | Pasang sertifikat yang sesuai pada kedua host, periksa binding SNI, aktifkan pengalihan 301 dan HSTS, lalu verifikasi dari browser dan runner. |
| F-11 | Sedang | Prosedur SQL Server lama masih menggunakan SQL dinamis dan tabel sementara global. | Tinjau parameterisasi dan gunakan tabel sementara per sesi. Uji akses bersamaan serta kesesuaian hasil laporan. |
| F-14 | Tinggi | Hak database, kredensial tersimpan, MD5 dan pencatatan akses. Kredensial PostgreSQL bawaan telah dihapus dari kode. Konfigurasi server belum terverifikasi. | Terapkan akun aplikasi dengan hak minimum, rotasi rahasia, migrasi MD5, TLS dan audit database. Tinjau akun kosong, akses RDP, hak sysadmin serta pembaruan versi. |

### Sebagian · 10 temuan

| ID | Risiko | Perbaikan yang tersedia | Tindakan tersisa dan bukti yang diperlukan |
|---|---|---|---|
| F-02 | Kritis | Izin per grup, modul dan aksi melengkapi flag CRUD. Administrasi akun, pembayaran, laporan dan akses master kendaraan dibatasi. | Sahkan matriks 13 grup, sesuaikan flag database dan uji izin per objek serta wilayah di semua modul. Buktikan akses sah berhasil dan akses di luar kewenangan ditolak. |
| F-04 | Tinggi | Perubahan kata sandi SQL Server memerlukan sesi administrator, API key dan kata sandi lama. | Sesuaikan klien mobile, rotasi API key dan buktikan kunci lama ditolak. Uji perubahan yang sah dan penolakan saat syarat tidak lengkap. |
| F-06 | Sedang | Login menggunakan bcrypt, pembatasan per IP dan ID, pengecekan status akun serta sesi database yang dapat dicabut. | Reset akun plaintext lama, terapkan MFA admin dan pembatasan lintas proses. Verifikasi pemblokiran sementara dan pencabutan sesi lintas worker. |
| F-09 | Sedang | Kedua jalur unggah menerapkan batas 5 MiB, validasi MIME, ekstensi, penanda dan struktur berkas JPG/PDF. | Terapkan batas request multipart pada IIS atau proxy dengan ruang untuk metadata formulir. Uji berkas pada batas ukuran dan di atas batas. |
| F-10 | Sedang | Respons HTTP 5xx dari handler disamarkan. | Tambahkan ID permintaan dan log terpusat. Verifikasi bahwa pesan dari aplikasi maupun proxy tidak memuat SQL, rahasia atau data pribadi. |
| F-12 | Rendah | API mengirim header keamanan. Daftar origin CORS dapat dikonfigurasi. | Periksa header pada respons situs dan API. Hapus origin HTTP dan localhost dari produksi, lalu uji penolakan origin asing. |
| F-13 | Rendah | Dokumentasi dump diperbarui, pola ignore serta pengecualian deployment ditambah dan transfer FTPS dikonfigurasi. | Tinjau artefak yang masih dilacak Git, termasuk newsamsat, tesapi dan .tmp. Bersihkan artefak yang tidak diperlukan, aktifkan pemindaian rahasia di CI dan verifikasi paket deployment. |
| F-22 | Sedang | Kunci autentikasi lama di localStorage dibersihkan. CSP aktif. Mode HTTPS mendukung cookie Secure, HttpOnly, SameSite=Strict dan bukti CSRF. | Aktifkan HTTPS. Periksa cookie di browser, penolakan framing, logout, CSP dan Cache-Control pada respons aktual. Pastikan token sesi tidak bisa dibaca JavaScript. |
| F-23 | Sedang | Berkas rusak, tipe yang tidak didukung dan PDF tertentu yang berisiko ditolak. Jika parser tidak tersedia, unggahan gagal dengan 503. | Tambahkan pemindaian antivirus dan amankan unduhan. Verifikasi penolakan berkas tidak valid, izin baca, tipe konten dan header unduhan. |
| F-24 | Tinggi | Server menghitung ulang enam komponen, memeriksa periode dan mengunci baris kendaraan. [Migrasi indeks unik](../db/audit_security.sql) tersedia. | Verifikasi indeks di database tujuan. Uji nominal tidak cocok dan periode terbalik menghasilkan 422, serta duplikasi bersamaan menghasilkan satu keberhasilan dan satu 409. Konfirmasi aturan penerbitan untuk periode berbeda. |

### Siap diuji ulang · 11 temuan

| ID | Risiko | Perbaikan kode | Hasil yang harus dibuktikan di staging |
|---|---|---|---|
| F-01 | Kritis | Pencarian publik menggunakan pelat lengkap, pencocokan persis, maksimal satu kendaraan dan daftar kolom terbatas. | Tidak ada nama, NIK, alamat, nomor rangka, mesin, BPKB atau pengenal transaksi pada respons, termasuk [ringkasan tagihan](masterwp-public-tagihan.md). |
| F-03 | Tinggi | Pendaftaran, tarikdata dan pengambilan SIM-ERI untuk mutasi masuk memeriksa wilayah setiap baris. | Wilayah berbeda atau tidak diketahui ditolak dengan 403. Pengguna yang berwenang dapat menyelesaikan proses yang sah. |
| F-07 | Sedang | Pencarian publik membatasi permintaan dan menolak pencarian wildcard. | Uji beban terkendali menunjukkan pencarian tidak valid ditolak sebelum kueri. Bandingkan p95 dan tingkat kesalahan dengan hasil audit awal. |
| F-08 | Sedang | Swagger dan OpenAPI dinonaktifkan secara bawaan. | Pastikan ENABLE_API_DOCS=0 dan skema API serta antarmuka dokumentasi tidak dapat dibaca publik. |
| F-15 | Kritis | Pengecualian sesi berbasis parameter pada daftar masterwp dihapus. | Daftar masterwp tanpa sesi menghasilkan 401 dengan maupun tanpa garis miring penutup. |
| F-16 | Tinggi | Hanya pembacaan koleksi infopemda yang dikecualikan dari autentikasi. | Pembacaan publik berhasil. Penulisan tanpa sesi ditolak 401 dan pengguna tanpa izin mendapat 403. |
| F-17 | Sedang | Login memeriksa hash bcrypt pengganti saat akun tidak ditemukan atau masih memakai plaintext. | Bandingkan distribusi waktu dan pesan kegagalan dengan akun uji valid dan akun yang tidak terdaftar. |
| F-18 | Rendah | Katalog kontrak contoh dikeluarkan dari build produksi. | Periksa berkas JavaScript yang benar-benar disajikan server. Pastikan contoh akun, payload dan katalog internal tidak ikut diterbitkan. |
| F-19 | Tinggi | Daftar kendaraan tarif dibatasi 1–100 baris. Daftar, total dan detail kalkulasi mengikuti wilayah UPT. | Uji dua wilayah. Dealer hanya melihat daftar lokal, total sesuai wilayah dan parameter halaman tidak valid menghasilkan 422. |
| F-20 | Sedang | Pencarian nopol memvalidasi format pelat. | Pencarian sah tetap berhasil. Wildcard dan format salah menghasilkan 422 tanpa kesalahan database. |
| F-21 | Sedang | Panjang kueri dibatasi 4.096 byte dan setiap nilai parameter maksimal 256 karakter. | Parameter melampaui batas ditolak 422 sebelum diproses database. Pastikan formulir dengan input sah tetap berfungsi. |

## Bukti deployment backend

Hasil GitHub Actions untuk [merge PR #231](https://github.com/devsamsat/Backend/pull/231), revisi `400015c`, pada 16 Desember 2026.

| Lingkungan | Hasil | Bukti dari log |
|---|---|---|
| [Maluku Utara](https://github.com/devsamsat/Backend/actions/runs/49740884811) | Berhasil | Pillow dan pypdf dipasang. Pemeriksaan impor lulus. Endpoint /health merespons pada percobaan kedua. |
| [Maluku](https://github.com/devsamsat/Backend/actions/runs/49740884920) | Gagal pada validasi URL | Dependensi terpasang dan pemeriksaan impor lulus. Permintaan /health mengalami timeout. Pemeriksaan loopback tidak berjalan karena curl.exe tidak tersedia. |

Kedua runner memeriksa URL publik yang sama. Konfirmasi URL tujuan setiap wilayah sebelum menyimpulkan bahwa keduanya dapat diakses. Tindak lanjut Maluku dicatat di [panduan diagnosis deployment](deploy-https.md). Kendala deployment ini dicatat terpisah dari 24 temuan audit.

## Keputusan akses yang perlu dikonfirmasi

Aturan lengkap berada di [access_policy.py](../app/core/access_policy.py). Grup administrator tetap memerlukan flag CRUD. Penerimaan dan adminupt mendapat akses pemrosesan dan pembatalan pembayaran. Penagihan dan adminupt mengelola surat. Bapenda mendapat akses laporan. Dealer dapat membaca referensi tertentu, informasi grup sendiri, SIM-ERI sesuai wilayah, serta daftar kendaraan tarif lokal. Akses modul baru untuk grup operasional ditolak sampai ditentukan. Menu frontend tetap mengikuti konfigurasi appotor.

Batas per proses selama satu menit adalah 20 permintaan per IP untuk setiap jalur login publik, 8 per ID untuk login aplikasi dan 60 per IP untuk masing-masing jalur GET publik. Pastikan proxy meneruskan alamat klien dari sumber tepercaya.

## Urutan penerapan untuk produksi

1. Cadangkan database dan konfigurasi. Tinjau hasil SELECT duplikasi pada [audit_security.sql](../db/audit_security.sql) terlebih dahulu. Selesaikan konflik bersama pemilik data. Tidak ada penghapusan otomatis. Jalankan migrasi sebelum merilis aplikasi. Pembuatan indeks dapat menahan operasi tulis.
2. Pasang dependensi requirements.txt. Konfigurasikan DATABASE_URL, APP_API_KEY, SIM_ERI dan CORS_ORIGINS menggunakan penyimpanan rahasia server. Biarkan ENABLE_API_DOCS=0. Untuk pengembangan, tentukan origin lokal secara eksplisit. Pastikan hak akses mencukupi untuk skema aplikasi dan tabel sesi.
3. Siapkan HTTPS kedua host, sesuaikan aturan IIS dan batas multipart, lalu rilis backend dan frontend bersamaan. Klien lama perlu menambahkan kdflow dan yearcount saat membuat tagihan. Seluruh pengguna harus login ulang.
4. Ulangi daftar uji bagian 7.3 laporan dengan data sintetis di staging. Periksa 401 tanpa sesi, 403 lintas hak atau wilayah, 422 untuk input salah, 409 untuk duplikasi, 413/415 untuk unggahan, 429 untuk pembatasan login, serta pencabutan setelah logout. Periksa juga alur yang sah untuk setiap grup.

## Bukti pengujian lokal

- Backend revisi `f190d07` menghasilkan **107 lulus, 9 dilewati, 2 gagal** pada rangkaian tes lengkap. Sebanyak 41 tes terpilih lulus dalam pengujian terpisah. Angka 41 sudah termasuk dalam cakupan rangkaian lengkap. Lihat [audit](../tests/test_audit_remediation.py), [keamanan](../tests/test_security.py), [transport](../tests/test_transport.py) dan [tagihan publik](../tests/test_public_bill.py).
- Kedua kegagalan juga muncul pada versi sebelum perbaikan. Tes konfigurasi flow di [test_hitung_tarif.py](../tests/test_hitung_tarif.py) mengacu pada variabel res yang belum didefinisikan. Tes riwayat kohir di [test_penetapan_process.py](../tests/test_penetapan_process.py) mengharapkan status 2 dan menerima 1.
- Frontend revisi `0b8ee84` lulus **17 tes Node** dan build untuk HTTP serta HTTPS. Build dengan protokol situs dan API yang berbeda ditolak. Pemeriksaan koneksi PostgreSQL lokal dalam mode baca-saja dan impor aplikasi berhasil.
- Hasil ini belum membuktikan bahwa migrasi sudah terpasang di setiap database tujuan atau bahwa pengujian keamanan lengkap sudah dilakukan pada IIS, SQL Server, SIM-ERI dan browser.

## Pencatatan penutupan

Saat pengujian ulang dilakukan, catat satu baris per temuan dan lingkungan. Sertakan tanggal, revisi aplikasi, hasil aktual, tautan bukti yang sudah disamarkan dan pihak yang memverifikasi. Ubah status menjadi **Ditutup** setelah seluruh syarat penutupan terpenuhi di lingkungan yang relevan.

| ID | Lingkungan | Tanggal dan revisi | Hasil aktual | Bukti | Pemeriksa | Keputusan |
|---|---|---|---|---|---|---|
| — | — | — | Belum ada pengujian ulang formal yang tercatat | — | — | Menunggu |
