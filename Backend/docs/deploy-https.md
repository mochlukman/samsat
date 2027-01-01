# Deployment HTTP untuk demo dan HTTPS untuk produksi

Workflow demo Malut dan Maluku menggunakan HTTP untuk sementara. Gunakan lingkungan terisolasi dan data sintetis. Kredensial dan token Bearer dapat terbaca selama pengiriman HTTP. Temuan F-05 tetap terbuka hingga HTTPS aktif.

## Konfigurasi GitHub Actions

Di kedua repositori, gunakan Settings → Secrets and variables → Actions → Variables, atau gunakan variabel organisasi yang dapat dibaca keduanya. URL menentukan protokol. Tidak ada flag tambahan dan tidak ada perpindahan otomatis ke HTTP bila pemeriksaan sertifikat gagal.

| Variabel | Bawaan demo saat ini | Setelah sertifikat terpasang |
|---|---|---|
| FRONTEND_URL | http://esamsatdemo.usadi.co.id | https://esamsatdemo.usadi.co.id |
| API_BASE_URL | http://esamsatdemo-api.usadi.co.id | https://esamsatdemo-api.usadi.co.id |

Gunakan URL tanpa garis miring penutup. Untuk host berbeda, gunakan akhiran _MALUT atau _MALUKU pada kedua nama variabel. Workflow FTPS backend juga menerima akhiran _FTP. Nilai khusus wilayah mengalahkan nilai umum. Periksa variabel lama API_HEALTH_URL_MALUT, API_HEALTH_URL_MALUKU dan API_HEALTH_URL_FTP karena masing-masing menggantikan URL pemeriksaan yang otomatis dibentuk dari API_BASE_URL dan /health.

Runner menyalin origin frontend ke app/deployment-origin.txt. FRONTEND_URL pada environment atau .env server mengalahkan berkas ini. CORS_ORIGINS tetap dapat menambahkan origin lain yang dipisahkan koma. Bersihkan origin lokal dan HTTP saat masuk produksi. Tanpa konfigurasi deployment atau origin, backend menggunakan origin HTTPS demo. Pemeriksaan layanan mempertahankan validasi sertifikat untuk HTTPS. Transfer berkas FTPS tetap terenkripsi.

## Konfigurasi manual untuk demo

Backend .env

```dotenv
FRONTEND_URL=http://esamsatdemo.usadi.co.id
```

Frontend .env

```dotenv
VITE_API_BASE_URL=http://esamsatdemo-api.usadi.co.id
```

Muat ulang backend dan build ulang frontend. Pastikan IIS menerima HTTP di kedua host tanpa pengalihan selama demo. Periksa juga HSTS yang pernah tersimpan di browser. Workflow tidak mengubah web.config. Periksa dari runner Windows dengan Invoke-RestMethod -Uri 'http://esamsatdemo-api.usadi.co.id/health'. Endpoint ini harus mengembalikan service esamsat-api dan status ok. Jika timeout, cek proses aplikasi, binding dan log IIS. Timeout berbeda dari kegagalan sertifikat.

## Beralih ke HTTPS

Pasang sertifikat, ubah kedua URL di atas menjadi HTTPS pada konfigurasi yang berlaku, deploy ulang backend dan frontend, lalu aktifkan pengalihan dan HSTS pada IIS atau proxy. Jangan tinggalkan URL pemeriksaan khusus yang masih menggunakan HTTP.

Pada pemeriksaan 16 Desember 2026, koneksi ke dua host demo menerima sertifikat dengan nama tunggal `epad-api.usadi.co.id`. Nama tersebut tidak mencakup kedua host demo. Kegagalan pada tahap Validate deployment URL terjadi setelah langkah penyalinan berkas. Periksa status aplikasi sebelum mengulang deployment.

## Perbaikan pada titik terminasi TLS

1. Pastikan DNS kedua host mengarah ke server atau proxy yang dimaksud, termasuk dari mesin runner. Jika TLS berakhir pada proxy, lakukan konfigurasi sertifikat di proxy tersebut.
2. Sediakan sertifikat tepercaya dengan nama yang sesuai untuk masing-masing host atau satu sertifikat yang mencakup keduanya. Pasang rantai sertifikat perantara yang diperlukan.
3. Jika TLS berakhir pada IIS, buka Sites, pilih situs, lalu Bindings. Periksa binding HTTPS port 443 untuk setiap hostname. Jika IP dan port digunakan bersama, aktifkan Require Server Name Indication dan pilih sertifikat yang sesuai. Pertahankan binding situs ePAD. Lihat [panduan SNI Microsoft IIS](https://learn.microsoft.com/en-us/iis/get-started/whats-new-in-iis-8/iis-80-server-name-indication-sni-ssl-scalability).
4. Uji dari Windows runner dengan verifikasi sertifikat aktif. Periksa juga halaman login, karena status HTTP 200 dari health check hanya membuktikan aplikasi API dapat merespons.

```powershell
Invoke-WebRequest -Uri 'https://esamsatdemo.usadi.co.id/' -UseBasicParsing -MaximumRedirection 0
Invoke-RestMethod -Uri 'https://esamsatdemo-api.usadi.co.id/health' -MaximumRedirection 0
```

Endpoint health tersedia setelah versi ini dipasang. Respons yang diharapkan adalah HTTP 200 dengan JSON `{"service":"esamsat-api","status":"ok"}`. Jika TLS sudah berhasil tetapi health check gagal, periksa routing IIS, proses backend, dependensi requirements.txt dan konfigurasi server.

## Jika pemeriksaan HTTP mengalami timeout

Pada deploy 16 Desember 2026, langkah Robocopy dan restart pool berhasil pada kedua runner. Kedua wilayah memeriksa host yang sama. Pemeriksaan eksternal juga berhasil membuat koneksi TCP, tetapi tidak menerima respons HTTP selama 95 detik. Log tersebut belum menunjukkan penyebab di proses Python atau IIS.

### Sebelum sinkronisasi

Langkah **Check backend runtime before file sync** memeriksa keberadaan pool IIS dan menggunakan Python dari direktori .venv atau venv milik target. Untuk instalasi lain, tetapkan variabel GitHub Actions `BACKEND_PYTHON_MALUT` atau `BACKEND_PYTHON_MALUKU` ke path lengkap python.exe yang dipakai situs. `BACKEND_PYTHON` merupakan nilai umum untuk kedua wilayah. Jika lokasi tidak ditemukan otomatis, workflow memberi peringatan dan tetap mewajibkan pemeriksaan HTTP.

Jika Pillow atau pypdf belum ada, skrip memasang paket yang hilang sesuai requirements.txt di virtual environment. Lingkungan global tidak dimodifikasi. Tahap ini memerlukan akses ke sumber paket bila ada paket yang hilang. Kegagalan memasang dependensi menghentikan sinkronisasi. API mengembalikan 503 untuk unggahan yang memerlukan parser yang tidak dapat dimuat.

Jika DATABASE_URL tersedia untuk runner, skrip menguji SELECT 1 dan memuat kode aplikasi dari checkout tanpa menjalankan pembuatan tabel. Jika nilai hanya tersedia pada proses IIS, periksa environment milik proses tersebut. Pemeriksaan ini tidak menguji izin DDL, identitas pool, konfigurasi proxy maupun ketersediaan worker setelah restart.

### Setelah restart

Jika tiga percobaan gagal, workflow mencatat status pool dan mencoba URL yang sama melalui 127.0.0.1 dengan hostname asli. Pemeriksaan lokal hanya membantu diagnosis. URL publik tetap harus mengembalikan HTTP 200 dan JSON layanan yang benar.

| Hasil log | Pemeriksaan berikutnya |
|---|---|
| Local API responded OK | Bandingkan DNS, proxy, jalur dari runner ke alamat publik dan URL per wilayah. |
| IIS loopback returned HTTP 404 atau respons layanan lain | Cocokkan hostname, binding, jalur /health dan aturan rewrite dengan situs yang dituju. |
| HTTP 502/503 atau loopback timeout | Periksa status pool, log worker Python, upstream proxy, koneksi PostgreSQL dan proses pembuatan tabel saat startup. |
| curl gagal tersambung ke loopback | Pastikan IIS menerima binding di loopback. Jika layanan hanya terikat pada IP tertentu, uji melalui IP internal yang sesuai. |

Saat mengambil log IIS atau Python, samarkan token, kata sandi, connection string dan data pribadi.
