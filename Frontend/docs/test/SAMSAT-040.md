SAMSAT-040 [USER]:
1.  Penyesuaian pesan error ketika menu baru belum ada fungsinya
2.  Penyesuaian urutan menu di fitur daftar menu (tree view)

Format A.C :

Nomor:
SAMSAT-040

1. Penyesuaian pesan error ketika menu baru belum ada fungsinya
- Scenario 1: 
Penambahan Menu Baru ke Sistem

Given: 
Pengguna berada di halaman Manajemen User > Daftar Menu.

When: 
Pengguna mengisi formulir tambah menu (misal: "Laporan Tes") dan menekan tombol Simpan.

Then: 
* Sistem menampilkan notifikasi "Data Berhasil Disimpan".

Data baru muncul pada tabel daftar menu.

Menu baru otomatis muncul pada Sidebar sesuai dengan hierarki yang ditentukan.

- Scenario 2: 
Mengakses Menu Baru Tanpa Fungsi (Placeholder)

Given: 
Pengguna melihat menu baru di Sidebar yang belum dikembangkan fungsinya.

When: 
Pengguna mengklik menu tersebut contoh (Route: /laporan/tes).

Then: 
Sistem menampilkan halaman informasi dengan pesan:

"Fitur belum tersedia. Hubungi Developer untuk kelengkapan dan pengembangan fitur lebih lanjut. Halaman untuk menu ini belum dibuat."

Pass or Not Pass:

2. Penyesuaian urutan menu di fitur daftar menu (tree view)
Deskripsi: 
Menyesuaikan urutan tampilan menu pada fitur tree view agar lebih intuitif bagi pengguna.

Given: 
Pengguna membuka fitur Daftar Menu (Tree View).

When: 
Pengguna melakukan pengaturan urutan (sorting) atau melihat struktur menu.

Then: 
Tampilan menu tersusun secara hierarkis dan urutannya sesuai dengan urutan (order) yang telah diinputkan di database.

Pass or Not Pass: