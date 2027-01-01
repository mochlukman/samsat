# Function database laporan

Jalankan file SQL sebelum memuat endpoint backend yang baru. Function memakai
`SECURITY INVOKER`: izin baca mengikuti role koneksi backend.

| Endpoint | Function | File SQL |
| --- | --- | --- |
| `/api/v1/report/setoranbpp/` | `sp_setoranbpp`, `sp_setoranbpp_rincian` | `db/functions/sp_setoranbpp.sql` |
| `/api/v1/report/daftarskp/` dan `/db` | `sp_daftarskp_penetapan`, `sp_daftarskp_pembayaran`, `sp_daftarskp_tunggakan`, `sp_daftarskp_blanko` | `db/functions/sp_daftarskp.sql` |
| `/api/v1/report/rekapitulasi/` | `sp_rekapitulasi` | `db/functions/sp_rekapitulasi.sql` |
| `/api/v1/report/piutang/` | `sp_piutang_rekapitulasi`, `sp_piutang_rincian` | `db/functions/sp_piutang.sql` |

Parameter dan bentuk hasil BPP, Buku SKP, serta Rekapitulasi tetap mengikuti
endpoint sebelumnya. Normalisasi alias dan validasi input dilakukan di API;
query, pengelompokan, dan agregasi dilakukan di database. Parameter penandatangan
tetap dipakai oleh pembuat laporan, bukan sebagai filter data.

## Data Piutang

Contoh request:

```text
GET /api/v1/report/piutang/?tanggal=2026-09-16&jenis=rekapitulasi&kendaraan=semua
GET /api/v1/report/piutang/?tanggal=2026-09-16&jenis=rincian&kendaraan=sepeda_motor&idkabkota=1
```

Pemetaan dari SP lama ke database sekarang:

| Data | Sumber/aturan |
| --- | --- |
| ID piutang | `transpenagihan.idpenagihan` |
| Pokok | `transpenagihan.pokokpkb`, hanya nilai positif; tidak termasuk denda/BBN/SWD |
| Akhir SKP | `transpenagihan.masaakhir` |
| Awal umur | `masaakhir - interval '1 year'`, sesuai SP acuan |
| Umur | Selisih hari terhadap tanggal laporan / 365, dibulatkan satu desimal sesuai SP |
| Wilayah | Kabupaten kecamatan WP, fallback ke `masterwp.idkabkokta` |
| Jenis kendaraan | `masterwp.jnskendid` ke `jnskendaraan` |
| Kategori filter | `jnskendaraan.katid`: A=Umum/Pribadi, B=Bus, C=Beban, D=Sepeda Motor, E=Alat Berat |
| Lunas | Status `06` dikecualikan jika `tglstatus` sampai tanggal laporan; pembayaran setelah tanggal laporan masih masuk |

`tglpaid` pada tabel penagihan adalah pembayaran reward penagih, sehingga tidak
dipakai untuk menghapus piutang pajak. Status lunas tanpa `tglstatus` dikecualikan
karena tanggal pelunasannya tidak dapat ditentukan.

Bucket mengikuti SP: `<1`, `1..2`, `>2..5`, `>5` tahun, setelah pembulatan umur.
Rekap menjumlahkan setiap bucket dari rincian per wilayah dan jenis kendaraan;
tidak menjumlahkan ulang subtotal yang sama. Penyisihan 5%, 10%, 50%, 100%
ditampilkan pada PDF/XLSX oleh frontend.

Laporan ini menggambarkan data penagihan yang tersimpan. Tabel tersebut tidak
menyediakan riwayat pembayaran sebagian per piutang, sehingga function tidak
merekonstruksi saldo historis dari ledger pembayaran. Pembaruan status dan
pokok pada sumber penagihan menentukan hasil laporan.

## Validasi

- 114 perbandingan hasil endpoint lama vs function, termasuk validasi input.
- 18 perbandingan BPP tambahan menggunakan data fixture; hasil BPP pada data
  yang tersedia saat pengujian kosong.
- Piutang: rekonsiliasi semua bucket rincian/rekap, seluruh kategori kendaraan,
  filter wilayah, serta fixture batas umur, pembulatan, lunas, dan reward.
- Tes regresi tersimpan pada `tests/test_piutang_report.py`. Jalankan dengan
  `TEST_DATABASE_URL` menuju database pengujian yang memiliki skema aplikasi.
