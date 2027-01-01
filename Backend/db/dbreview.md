# Tinjauan skema V@LIDSAMSAT

Pemeriksaan berkas PostgreSQL `db/V@LIDSAMSAT.sql` pada 16 Desember 2026 menemukan 69 pernyataan `CREATE TABLE`, 137 deklarasi `PRIMARY KEY` dan 152 deklarasi `FOREIGN KEY`. Ada 69 baris deklarasi PK yang unik setelah baris identik digabungkan. Hitungan teks ini tidak menunjukkan jumlah constraint aktif pada server.

Dump mendefinisikan PK untuk `appuser.userid` dan `appgroupuser.kdgroup`. Tabel `ref_flag` dan komentar kolom menjelaskan beberapa penanda status. Sebelum memulihkan dump, periksa deklarasi yang berulang di database uji. Gunakan katalog PostgreSQL pada database tujuan untuk memeriksa constraint yang benar-benar terpasang.

```sql
SELECT contype, count(*)
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace
GROUP BY contype;
```

Untuk penerapan perbaikan audit, lihat [ringkasan keamanan](../docs/perbaikan-audit-2026-12-16.md) dan [migrasi sesi serta tagihan](audit_security.sql). Tabel `masterktp`, `masterwp` dan `masterhistory` mengandung data pribadi. Batasi akses ke data dan salinan cadangan.
