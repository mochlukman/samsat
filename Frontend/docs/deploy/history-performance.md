# Deployment optimasi Data Historis

Push frontend tidak otomatis memasang perubahan backend atau indeks database. Terapkan ketiga bagian berikut pada lingkungan server yang sama.

## 1. Backend

Deploy berkas backend pendamping:

- `app/infrastructure/repositories/masterhistory_query.py`
- `app/interfaces/api/masterhistory_paged.py`

Endpoint `/api/v1/masterhistory/data/page` mendukung:

- `include_total=false`: ambil baris saja, tanpa `COUNT`; `total=null` dan `has_more` menentukan ketersediaan halaman berikutnya.
- `count_only=true`: hitung total saja, tanpa mengambil baris kendaraan.
- Tanpa parameter baru: perilaku lama tetap didukung.

Restart proses backend setelah deployment. Respons versi baru memiliki header `X-History-Pagination: split-count-v1`. Header `Server-Timing` menunjukkan durasi proses query dan pembentukan respons pada backend; waktu jaringan belum termasuk.

## 2. Indeks pada database server

Jalankan [history_indexes.sql](history_indexes.sql) pada database **yang dipakai API server**, di luar transaksi. File menggunakan `CREATE INDEX CONCURRENTLY IF NOT EXISTS` dan `ANALYZE`.

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f history_indexes.sql
```

Pastikan kedua indeks tersedia dan valid:

```sql
SELECT c.relname, i.indisvalid, i.indisready
FROM pg_index i
JOIN pg_class c ON c.oid = i.indexrelid
WHERE c.relname IN ('ix_masterhistory_nopol_recent', 'ix_masterhistory_event_recent');
```

Keduanya harus menghasilkan `indisvalid=true` dan `indisready=true`. Nama indeks yang ada tetapi tidak valid perlu diperiksa sebelum menjalankan ulang migrasi; `IF NOT EXISTS` tidak memperbaiki indeks invalid.

## 3. Frontend

Deploy build frontend setelah backend siap. Halaman mengirim permintaan baris tanpa total dan permintaan total terpisah. Tabel sudah dapat digunakan saat total masih dihitung. Total tidak dihitung ulang hanya karena pengguna mengganti halaman, ukuran halaman, atau urutan.

Di Network browser, pastikan permintaan baris mengandung `include_total=false`, respons memiliki header versi di atas, dan ukuran `items` sesuai jumlah baris per halaman. Jika header tidak ada, backend lama masih melayani permintaan. Jika hanya total yang lama, tabel seharusnya tetap tampil terlebih dahulu.

Sebelum menyimpulkan bottleneck server, bandingkan `Server-Timing` dengan waktu total request. Selisih besar dapat berasal dari jaringan, proxy, atau antrean server. Pengukuran lokal tidak menjamin durasi yang sama di server.
