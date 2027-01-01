# Optimasi daftar Perubahan Nopol

Frontend meminta jumlah baris sesuai ukuran halaman (misalnya 5), memakai total dari server, mengirim pengurutan ke backend, dan membatalkan request pencarian lama. Pencarian tetap mencakup seluruh data aktif, bukan hanya halaman yang sudah diambil.

Backend mengambil `idjnsd` langsung dari `masterwp`, sehingga daftar dan detail tidak lagi menjalankan window function atas seluruh `masterwpdata`. Penghitungan total tidak melakukan join referensi kecuali dibutuhkan filter. Pengurutan memakai daftar kolom yang diizinkan dan ID sebagai urutan tambahan yang stabil.

Deploy frontend dan berkas backend pendamping berikut:

- `app/interfaces/api/masterwp.py`
- `app/usecases/masterwp_usecase.py`
- `app/domain/repositories/masterwp_repository.py`
- `app/infrastructure/repositories/masterwp_repository_impl.py`

Jalankan [nopol_indexes.sql](nopol_indexes.sql) pada database yang digunakan API server, di luar transaksi. Indeks mendukung daftar kendaraan aktif berdasarkan nopol. Pemasangan pada database lokal telah dilakukan; pemasangan pada server tidak otomatis terjadi saat push frontend.

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f nopol_indexes.sql
```

Restart proses backend setelah deployment. Di Network browser, periksa bahwa request `/api/v1/masterwp/` mengirim `page`, `limit` sesuai pilihan, dan `ordering` (default `objekbadanno`). Respons harus memiliki total seluruh hasil dan data hanya sejumlah baris halaman.

Pengujian lokal: respons API lima baris dengan total 113.375 kendaraan aktif sekitar 0,16 detik setelah indeks terpasang. Waktu jaringan dan beban server dapat menghasilkan durasi berbeda.

Tes regresi dari direktori Frontend:

```powershell
../Backend/.venv/Scripts/python.exe -B tests/test_nopol_list_performance.py
node --test tests/nopol-loading.test.mjs
```

Tes mencakup pagination/pengurutan global, count tanpa join yang tidak diperlukan, jenis pajak tidak berubah akibat pembacaan, pencarian tepat, daftar kolom sort yang aman, parameter paging frontend, total dari server, dan pembatalan request.
