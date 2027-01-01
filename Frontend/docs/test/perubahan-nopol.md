# Perubahan nopol melalui SIM-ERI

- Jika nopol baru ditemukan di SIM-ERI, hasil pencarian dipakai untuk mengisi form. Jika layanan menyatakan `DATA TIDAK DITEMUKAN DALAM DATABASE ...!` atau mengembalikan daftar kosong, form tetap dibuka dengan data nopol lama untuk dilengkapi manual.
- Respons SIM-ERI berupa objek maupun array didukung. Hasil pencarian mengisi form; ID lokal dan data pajak lama dipertahankan jika tidak tersedia pada sumber.
- Kolom wajib diberi bintang merah. Penyimpanan mengarahkan pengguna ke tab pertama yang belum lengkap.
- Jika data kendaraan kosong, ID tidak tersedia, atau kolom wajib belum lengkap, frontend menampilkan notifikasi dan tidak mengirim penyimpanan. Backend juga menolak payload kosong/tidak lengkap sebelum memanggil SIM-ERI.
- `POST /api/v1/masterwp/perubahan-nopol/{idwp}` memeriksa sesi, wilayah melalui API SIM-ERI yang sudah ada, kesesuaian nopol, dan nomor rangka.
- Izin pengisian manual ditentukan dari respons SIM-ERI di backend, bukan dari flag frontend. Gangguan koneksi, kegagalan layanan, dan penolakan akses tetap menghentikan penyimpanan. Validasi kolom wajib, nopol duplikat, dan status kendaraan lama tetap berlaku.
- Dalam satu transaksi, backend membuat kendaraan bernopol baru, memblokir dan menonaktifkan nopol lama, serta membuat snapshot `masterhistory` dengan kode `pn1` dan `pn2`.
- Data lama tidak dihapus secara fisik. Kegagalan penyimpanan membatalkan seluruh perubahan kendaraan dan history.
- Tes menyimulasikan kegagalan insert `masterhistory` dan memastikan kendaraan lama tetap aktif tanpa kendaraan baru tersimpan.

Backend pendamping berada di `../Backend`:

- `app/interfaces/api/masterwp.py`: memasang router perubahan nopol.
- `app/interfaces/api/masterwp_nopol.py`: endpoint dan pemeriksaan ulang SIM-ERI.
- `app/usecases/perubahan_nopol.py`: validasi dan transaksi perubahan nopol.

Jalankan dari direktori Frontend:

```powershell
../Backend/.venv/Scripts/python.exe -B tests/test_nopol_change.py
node --test tests/nopol-change.test.mjs
```

Tes backend memakai SQLite terisolasi; tes frontend memakai transport SIM-ERI simulasi. Tes tidak mengganti nopol pada database operasional. Pengujian langsung SIM-ERI membutuhkan sesi pengguna dan nopol uji yang terdaftar pada wilayahnya. Restart backend jika auto-reload tidak aktif.
