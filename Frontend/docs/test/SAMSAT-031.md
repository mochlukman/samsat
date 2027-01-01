SAMSAT-031 [USER] Mengaktifkan struktur menu dari database

Format A.C :

Nomor:
SAMSAT-031

Deskripsi:
Mengimplementasikan struktur menu navigasi dinamis yang datanya diambil dari API database, sehingga menu yang muncul pada sidebar menyesuaikan dengan hak akses dan konfigurasi yang tersimpan di server.

Given:
Pengguna telah terautentikasi dan aplikasi memiliki endpoint API menu (misal: /api/v1/approle/menu) yang aktif.

When:
Pengguna mencoba mengakses menu atau fitur khusus (misalnya: "Master Kendaraan") yang memerlukan hak akses spesifik.

Then:
Sistem melakukan request ke API untuk mengambil daftar menu berdasarkan Role pengguna.

Menu ditampilkan secara dinamis sesuai dengan struktur parent dan child (sub-menu) yang dikirim oleh API.

Pass or Not Pass: