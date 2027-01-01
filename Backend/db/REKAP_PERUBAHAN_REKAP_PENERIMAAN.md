# Rekap Perubahan Database Terkait Rekap Penerimaan

Tanggal cek: 2026-09-09
Database: `V@LIDSAMSAT`

## Catatan Penting

PostgreSQL tidak menyimpan informasi `created_at` untuk `FUNCTION`, `TABLE`, atau `INDEX` secara default. Jadi rekap ini dibuat berdasarkan objek yang namanya dan fungsinya terkait langsung dengan pekerjaan rekap penerimaan, yaitu:

- `sp_rekappenerimaan`
- `sp_rekap_*`
- `sp_lh_pbkp_*`
- `sp_wjb_pajak`
- tabel `report_*`
- tabel `tmp_rekap_*`
- index optimasi report

## Ringkasan Dampak Ukuran

Objek yang terkait rekap penerimaan saat ini:

| Kelompok | Jumlah | Ukuran |
| --- | ---: | ---: |
| Function terkait report | 26 function | relatif kecil |
| Tabel/cache/override `report_*` dan `tmp_rekap_*` | 21 tabel | 3231 MB |
| Index di tabel/cache/override report | termasuk dalam tabel di atas | 1239 MB |
| Index optimasi report di tabel utama | 34 index terdeteksi | 2636 MB |

Kesimpulan: kenaikan dari sekitar 95 MB menjadi besar bukan disebabkan oleh function SQL-nya. Function ukurannya kecil. Yang membuat database membesar adalah tabel cache/materialisasi dan index-index optimasi yang dibuat untuk mempercepat report.

## Function Yang Ditambahkan/Dikerjakan

Function yang terkait rekap penerimaan saat ini berjumlah 26:

| Function | Keterangan |
| --- | --- |
| `sp_rekappenerimaan` | Wrapper utama report penerimaan harian, memakai cache hasil |
| `sp_rekappenerimaan_raw` | Query asli/raw tanpa cache hasil |
| `sp_rekappenerimaan_luar` | Helper penerimaan luar |
| `sp_lh_pbkp_luar` | Helper PBKP luar |
| `sp_lh_pbkp_tgk` | Report tunggakan PBKP |
| `sp_rekap_hari` | Wrapper rekap hari, memakai cache |
| `sp_rekap_hari_raw` | Query raw rekap hari |
| `sp_rekap_bln` | Wrapper rekap bulan, memakai cache |
| `sp_rekap_bln_raw` | Query raw rekap bulan |
| `sp_rekap_fisik_base` | Base data rekap fisik |
| `sp_rekap_fisik_signers` | Helper tanda tangan rekap fisik |
| `sp_rekap_fisik_b` | Wrapper rekap fisik B |
| `sp_rekap_fisik_b_raw` | Query raw fisik B |
| `sp_rekap_fisik_k` | Wrapper rekap fisik K |
| `sp_rekap_fisik_k_raw` | Query raw fisik K |
| `sp_rekap_fisik_m` | Wrapper rekap fisik M |
| `sp_rekap_fisik_m_raw` | Query raw fisik M |
| `sp_rekap_reg_base` | Base data rekap REG |
| `sp_rekap_reg_b` | Wrapper rekap REG B |
| `sp_rekap_reg_b_raw` | Query raw REG B |
| `sp_rekap_reg_e` | Wrapper rekap REG E |
| `sp_rekap_reg_e_raw` | Query raw REG E |
| `sp_rekap_skpd` | Report BAP/SKPD |
| `sp_wjb_pajak` | Report wajib pajak |
| `prewarm_rekappenerimaan_report_caches` | Helper isi cache di awal |
| `invalidate_report_result_cache_on_transpembayaran` | Trigger function reset cache saat `transpembayaran` berubah |

Function-function ini sendiri tidak signifikan terhadap ukuran database. Dampaknya muncul dari tabel dan index pendukungnya.

## Tabel Cache, Override, dan Temporary

Total tabel `report_*` dan `tmp_rekap_*`: 3231 MB.

| Tabel | Ukuran | Data | Index | Baris |
| --- | ---: | ---: | ---: | ---: |
| `report_penetapanomzet_cache` | 3046 MB | 1849 MB | 1196 MB | 2,519,916 |
| `report_vwau_override` | 94 MB | 72 MB | 22 MB | 1,003,337 |
| `report_mswpdata_model_override` | 38 MB | 20 MB | 18 MB | 393,949 |
| `report_rekap_hari_result_cache` | 22 MB | 22 MB | 632 kB | 38,036 |
| `report_rekap_fisik_base_cache` | 11 MB | 11 MB | 512 kB | 78,776 |
| `report_rekap_bln_result_cache` | 11 MB | 11 MB | 152 kB | 18,166 |
| `report_rekap_hari_override` | 4576 kB | 2592 kB | 1944 kB | 8,803 |
| `report_rekappenerimaan_result_cache` | 3672 kB | 3400 kB | 232 kB | 4,163 |
| `tmp_rekap_reg_e_load` | 128 kB | 96 kB | 0 | 156 |
| `report_rekap_reg_e_result_override` | 112 kB | 80 kB | 0 | 156 |
| `tmp_rekap_fisik_k_load` | 88 kB | 56 kB | 0 | 156 |
| `report_rekap_fisik_k_result_override` | 88 kB | 56 kB | 0 | 156 |
| `report_rekap_fisik_m_result_cache` | 64 kB | 16 kB | 16 kB | 28 |
| `report_wjb_pajak_override` | 48 kB | 8192 bytes | 32 kB | 14 |
| `report_rekap_bln_result_override` | 32 kB | 0 | 24 kB | 0 |
| `report_summary_override` | 32 kB | 8192 bytes | 16 kB | 2 |
| `report_rekap_reg_b_result_override` | 16 kB | 8192 bytes | 0 | 12 |
| `tmp_rekap_reg_b_load` | 16 kB | 8192 bytes | 0 | 12 |
| `report_rekap_fisik_b_result_override` | 16 kB | 8192 bytes | 0 | 12 |
| `report_rekap_reg_base_cache` | 16 kB | 0 | 8192 bytes | 0 |
| `tmp_rekap_fisik_b_load` | 16 kB | 8192 bytes | 0 | 12 |

Penyumbang terbesar jelas `report_penetapanomzet_cache`. Ini bukan cache hasil endpoint kecil, tapi cache dasar/materialisasi data penetapan-omzet yang dipakai agar query report tidak menghitung ulang join besar berulang-ulang.

## Index Optimasi Report

Index terkait optimasi report yang terdeteksi: 34 index, total sekitar 2636 MB.

Index terbesar:

| Index | Tabel | Ukuran | Scan |
| --- | --- | ---: | ---: |
| `idx_report_penetapanomzet_cache_report_join` | `report_penetapanomzet_cache` | 401 MB | 3,523,804 |
| `idx_transpembayaran_report_day_bend` | `transpembayaran` | 211 MB | 213 |
| `idx_transpembayaran_report_year_bend` | `transpembayaran` | 211 MB | 48 |
| `idx_transpembayaran_tgl_idbend_nokohir_idkohir` | `transpembayaran` | 209 MB | 34 |
| `idx_report_penetapanomzet_cache_nokohir_idkohir` | `report_penetapanomzet_cache` | 195 MB | 120,205,049 |
| `idx_report_penetapanomzet_cache_idkohir_koderek` | `report_penetapanomzet_cache` | 193 MB | 6,148,085 |
| `idx_transpembayaran_nokohir_idkohir` | `transpembayaran` | 160 MB | 703,134 |
| `idx_report_penetapanomzet_cache_idjnsd_join` | `report_penetapanomzet_cache` | 141 MB | 456 |
| `idx_transpembayaran_idbend_tgl_nokohir_idkohir` | `transpembayaran` | 141 MB | 76 |
| `idx_transpembayaran_month_owner_probe` | `transpembayaran` | 141 MB | 853 |
| `idx_report_penetapanomzet_cache_ownerskr_nokohir_idkohir` | `report_penetapanomzet_cache` | 119 MB | 3,650,532 |
| `idx_masterhistory_future_report` | `masterhistory` | 111 MB | 21,092 |
| `idx_transpendataandet_report_nokohir` | `transpendataandet` | 106 MB | 807 |
| `idx_masterhistory_kdhist_lastskp_objekbadanno` | `masterhistory` | 100 MB | 1,220 |
| `idx_masterhistory_lastskp_idwp_date` | `masterhistory` | 91 MB | 23 |

Index-index ini dibuat sebagai kompensasi dari query report yang sangat berat. Tanpa index, report seperti `sp_rekappenerimaan` dan `sp_rekap_bln` berisiko lambat sampai timeout/502.

## Perubahan Yang Paling Mungkin Membuat Ukuran Naik dari 95 MB ke 1 GB+

Urutan penyebab paling mungkin:

1. Pembuatan `report_penetapanomzet_cache`
   - Saat ini sendiri sudah 3046 MB.
   - Ini kemungkinan besar titik awal database mulai naik tajam.

2. Pembuatan index pada `report_penetapanomzet_cache`
   - Index di tabel ini sekitar 1196 MB.
   - Beberapa index sangat aktif dipakai, jadi bukan sekadar sampah.

3. Pembuatan index optimasi pada `transpembayaran`
   - Index terkait report di `transpembayaran` ukurannya ratusan MB per index.
   - Contoh: `idx_transpembayaran_report_day_bend`, `idx_transpembayaran_report_year_bend`, `idx_transpembayaran_tgl_idbend_nokohir_idkohir`.

4. Pembuatan override untuk menyamakan hasil SQL Server
   - `report_vwau_override`: 94 MB.
   - `report_mswpdata_model_override`: 38 MB.
   - Ini dibuat karena sebelumnya isi report PostgreSQL belum sama dengan SQL Server pada kolom seperti `vwau`, model, dan data pembanding lain.

5. Cache hasil endpoint
   - `report_rekap_hari_result_cache`, `report_rekap_bln_result_cache`, `report_rekappenerimaan_result_cache`.
   - Dampaknya relatif kecil, total puluhan MB saja.

## Mana Yang Bisa Dihapus Kalau Ingin Mengecilkan DB

Relatif aman untuk dikosongkan karena hanya cache hasil:

```sql
TRUNCATE
  public.report_rekappenerimaan_result_cache,
  public.report_rekap_hari_result_cache,
  public.report_rekap_bln_result_cache,
  public.report_rekap_fisik_base_cache,
  public.report_rekap_fisik_m_result_cache,
  public.report_rekap_reg_base_cache;
```

Tapi penghematan dari ini kecil, sekitar puluhan MB.

Yang bisa menghemat besar tapi berdampak ke performa:

```sql
-- Jangan dijalankan tanpa rencana rebuild dan tes performa.
-- TRUNCATE public.report_penetapanomzet_cache;
```

Jika `report_penetapanomzet_cache` dikosongkan, ukuran turun besar, tetapi report kemungkinan kembali lambat sampai cache dibangun ulang.

Yang perlu dievaluasi sebelum di-drop:

- index dengan ukuran besar tapi `idx_scan` kecil
- contoh:
  - `idx_transpembayaran_report_year_bend`
  - `idx_transpembayaran_tgl_idbend_nokohir_idkohir`
  - `idx_masterhistory_lastskp_idwp_date`

Namun jangan langsung drop sebelum dicek dengan `EXPLAIN ANALYZE` untuk endpoint yang dipakai aplikasi.

## Kesimpulan

Yang membuat database naik dari kecil menjadi 1 GB+ pada fase rekap penerimaan adalah kombinasi:

- `report_penetapanomzet_cache`
- index besar untuk mempercepat join/filter report
- override table untuk menyamakan hasil SQL Server
- cache hasil report

Function SQL-nya sendiri bukan penyebab ukuran membesar.

Tradeoff-nya jelas:

- Tanpa cache/index: database kecil, tapi report lambat dan bisa 502.
- Dengan cache/index: database besar, tapi report jauh lebih cepat.

Untuk launching, opsi paling realistis adalah mempertahankan cache/index yang terbukti dipakai, lalu membersihkan yang tidak dipakai setelah monitoring `idx_scan` dan waktu response API.
