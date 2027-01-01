# Perbaikan Data Historis

- Tabel utama tetap satu baris terbaru per nopol. Untuk urutan terbaru, query menggunakan pemeriksaan riwayat yang lebih baru melalui indeks, tanpa membentuk seluruh daftar nopol terlebih dahulu.
- Total tanpa pencarian dihitung langsung sebagai jumlah nopol unik, tanpa join dan pengurutan snapshot terbaru.
- Detail diurutkan berdasarkan tanggal riwayat menurun, lalu `idhistory` menurun jika tanggal sama. Waktu fallback `updated_at` dikonversi konsisten ke Asia/Jakarta.
- Pemilik menggunakan nilai pertama yang tidak kosong dari `pemilik`, `nama_pemilik`, `namapemilik`, dan `namabadan`. String kosong/spasi tidak menutupi nama cadangan.
- Backend pendamping: `app/infrastructure/repositories/masterhistory_query.py`.
- Migrasi indeks: `../Backend/db/history_indexes.sql`. Jalankan di luar transaksi karena menggunakan `CREATE INDEX CONCURRENTLY`. Indeks diterapkan pada database lokal saat perbaikan ini.

Validasi otomatis dari direktori Frontend:

```powershell
../Backend/.venv/Scripts/python.exe -B tests/test_history_pagination.py
node --test tests/history-row.test.mjs
```

Hasil pengukuran pada database yang tersedia (559.546 riwayat, 92.909 nopol unik): query awal sekitar 7,9 detik, query baru sekitar 1,7 detik termasuk total; pengambilan lima baris sekitar 8 ms. Angka merupakan pengujian lokal dan dapat berbeda di lingkungan lain.

DG5896NU tidak ditemukan pada salinan database lokal saat diagnosis. Regresi string nama pemilik kosong diuji menggunakan nopol tersebut pada tes pemetaan frontend. Pemeriksaan detail riwayat langsung pada database menggunakan DG5896KC (18 riwayat).

## Pemisahan data dan total

Frontend sekarang mengambil baris dengan `include_total=false`, sedangkan total dihitung melalui permintaan `count_only=true` yang tidak memblokir tabel. Penggantian halaman/urutan/ukuran halaman tidak mengulang hitung total. Jika hitung total gagal, data dan tombol Next tetap dapat dipakai berdasarkan `has_more`, serta tersedia tombol hitung ulang.

Pengujian HTTP lokal setelah pemisahan: respons lima baris sekitar 0,158 detik, sedangkan hitung total berjalan terpisah sekitar 1,566 detik. Tes tambahan: `node --test tests/history-loading.test.mjs`. Panduan deployment dan salinan SQL indeks tersedia di `docs/deploy/history-performance.md` dan `docs/deploy/history_indexes.sql`.
