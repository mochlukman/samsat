<!-- SAMSAT-015: PAGE LOGIN -->

Nama Developer: Ikhlas890
Tanggal Create/Upload: 2026-01-22


Nomor:
SAMSAT-015 - PAGE LOGIN

Deskripsi:
Memastikan pengguna dapat masuk ke aplikasi NewSAMSAT, melihat informasi profil yang sesuai, dan mendapatkan fitur penyimpanan kredensial dari browser.

## Form
| Elemen | Keterangan |
| --- | --- |
| Input Username | Wajib diisi sebelum login. |
| Input Password | Wajib diisi sebelum login, tampil masked. |
| Tombol Login | Submit form login dan memicu validasi. |
| Indikator Simpan Password | Popup/ikon kunci pada browser untuk menyimpan kredensial. |

## Tabel A/C
| No | Skenario | Given | When | Then  | Status | Keterangan |
| --- | --- | --- | --- | ---  | --- | --- |
| 1 | Navigasi ke Halaman Login | Pengguna berada di Landing Page aplikasi NewSAMSAT. | Pengguna melakukan klik pada tombol "Masuk". | Sistem mengarahkan pengguna ke halaman Login. Pengguna melihat tampilan form login yang sesuai dengan standar UI. Validasi: Muncul pesan error jika pengguna menekan tombol login dengan kondisi username atau password kosong.  | PASSED |  |
| 2 | Login dan Verifikasi Identitas User | Pengguna berada di halaman Login. Pengguna memasukkan username dan password yang valid. | Pengguna menekan tombol "Login". | Sistem memverifikasi kredensial dan mengarahkan pengguna ke menu Dashboard. Profile Sidebar: Menampilkan username user yang sedang aktif. Top Header (Pojok Kanan Atas): Menampilkan nama Wilayah yang sesuai dengan data user tersebut. Keamanan: Input password tetap dalam format masked (karakter tersembunyi/bintang) selama proses pengetikan.  | PASSED |  |
| 3 | Fitur Simpan Kredensial (Browser Save Password) | Pengguna berhasil memasukkan kredensial yang valid. Browser (Chrome/Edge/Firefox) memiliki fitur Autofill aktif. | Pengguna menekan tombol "Login" dan berhasil masuk ke Dashboard. | Browser memicu popup otomatis untuk "Simpan Password" (Save Password). Jika popup tidak muncul secara otomatis, ikon kunci (key icon) tersedia di bagian kanan Address Bar untuk memicu dialog simpan password secara manual.  | PASSED |  |

Keterangan:
1. Kesesuaian UI: Pastikan form login memiliki validasi jika username atau password kosong (Error handling).
2. Mekanisme Browser: Munculnya popup "Simpan Password" bergantung pada interaksi tombol submit di dalam tag <form> pada kode HTML.

<!-- SAMSAT-015: API login, logout dan get username -->

Format A.C :

Nomor:
SAMSAT-015 - API login, logout dan get username

Deskripsi:
Sistem harus mampu menangani autentikasi pengguna, mengakhiri sesi, dan mengambil informasi profil pengguna yang sedang aktif melalui endpoint API.

## Form (Request)
| Elemen | Keterangan |
| --- | --- |
| Endpoint Login | POST /api/login dengan payload username dan password. |
| Endpoint Logout | POST /api/logout untuk menghapus token/session. |
| Endpoint Get Username | GET /appuser/me dengan token yang valid. |

## Tabel A/C
| No | Skenario | Given | When | Then  | Status | Keterangan |
| --- | --- | --- | --- | ---  | --- | --- |
| 1 | Backend Berhasil Login | User memiliki akun yang terdaftar di database. Endpoint login (/api/login) tersedia. | User mengirimkan request POST dengan payload username dan password yang valid. | Sistem mengembalikan status code 200 OK. Sistem menyertakan Access Token dalam response.  | PASSED |  |
| 2 | Backend Berhasil Logout | User sedang dalam keadaan login (memiliki token/session yang valid). Endpoint logout (/api/logout) tersedia. | User mengirimkan request POST ke endpoint logout. | Sistem mengembalikan status code 200 OK. Token/session dihapus atau di-invalidate di sisi server.  | PASSED |  |
| 3 | Backend Berhasil Ambil Data User (Get Username) | User telah berhasil login dan memiliki token yang valid. Endpoint (/appuser/me) tersedia. | User mengirimkan request GET dengan menyertakan token yang valid. | Sistem mengembalikan status code 200 OK. Response body menampilkan data user yang relevan (minimal: username).  | PASSED |  |

Keterangan:
1. Gunakan standar format JSON untuk semua response body.
2. Pastikan password tidak dikembalikan dalam response "Get Username".
