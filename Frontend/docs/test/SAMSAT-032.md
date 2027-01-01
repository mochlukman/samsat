SAMSAT-032 [USER] Validasi User Berdasarkan Hak Akses (role)

Format A.C :

Nomor:
SAMSAT-032

Deskripsi:
Sistem harus memvalidasi setiap pengguna yang mencoba mengakses modul tertentu berdasarkan Role yang terdaftar (contoh: Super Administrator, Kepolisian Ditlantas, atau user Bapenda) untuk mencegah akses data yang tidak sah.

Given:
Pengguna telah berhasil login ke dalam aplikasi SAMSAT

When:
Pengguna mencoba mengakses menu atau fitur khusus (misalnya: "Master Kendaraan") yang memerlukan hak akses spesifik.

Then:
Jika Role pengguna sesuai dengan otorisasi fitur tersebut, sistem mengizinkan akses dan menampilkan halaman/data yang diminta.

Tombol atau menu yang tidak sesuai dengan Role pengguna disembunyikan secara otomatis dari antarmuka (UI).

Pass or Not Pass: