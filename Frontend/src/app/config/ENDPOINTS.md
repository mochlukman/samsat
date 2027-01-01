# Endpoint Backend untuk Menu

Dokumentasi ini mendefinisikan placeholder endpoint untuk setiap menu/page. Gunakan
informasi ini sebagai kontrak awal antara frontend dan backend.

## Konvensi

- Prefix utama: `/api`
- Semua endpoint di bawah ini menggunakan method `GET` sebagai placeholder.
- Struktur respons dapat disesuaikan oleh backend, namun tetap menjaga konsistensi nama endpoint.

## Daftar Endpoint

| Menu ID | Label Menu | Method | Endpoint | Keterangan |
| --- | --- | --- | --- | --- |
| `dashboard` | Dashboard | GET | `/api/dashboard` | Ringkasan data utama untuk halaman dashboard. |
| `setup-skpd` | Data SKPD UPT | GET | `/api/setup/skpd` | Daftar dan detail SKPD/UPT. |
| `setup-pegawai` | Data Pegawai | GET | `/api/setup/pegawai` | Daftar pegawai aktif beserta informasi jabatan. |
| `setup-bendahara` | Data Bendahara | GET | `/api/setup/bendahara` | Data bendahara penerimaan/pengeluaran. |
| `setup-umum` | Data Umum | GET | `/api/setup/umum` | Referensi data umum untuk modul setup. |
| `setup-bank` | Data Bank | GET | `/api/setup/bank` | Daftar bank mitra dan rekening. |
| `setup-jenis-kendaraan` | Jenis Kendaraan | GET | `/api/setup/jenis-kendaraan` | Referensi jenis kendaraan. |
| `setup-merk` | Merk Kendaraan | GET | `/api/setup/merk` | Daftar merk kendaraan. |
| `setup-model` | Model Kendaraan | GET | `/api/setup/model` | Daftar model kendaraan per merk. |
| `setup-kiosk` | Data KiosK | GET | `/api/setup/kiosk` | Data kios layanan dan status operasional. |
| `setup-running-text` | Running Text | GET | `/api/setup/running-text` | Konfigurasi teks berjalan untuk display. |
| `setup-hari-libur` | Data Hari Libur | GET | `/api/setup/hari-libur` | Daftar hari libur nasional/daerah. |
| `setup-wilayah` | Wilayah (Prov s.d RT) | GET | `/api/setup/wilayah` | Referensi wilayah administratif lengkap. |
| `setup-target-apbd` | Target APBD | GET | `/api/setup/target-apbd` | Target penerimaan APBD per periode. |
| `setup-jenis-tarif` | Jenis Tarif | GET | `/api/setup/jenis-tarif` | Referensi kategori tarif pajak. |
| `setup-daftar-tarif` | Daftar Tarif | GET | `/api/setup/daftar-tarif` | Daftar tarif berlaku per kategori. |
| `kendaraan-master` | Master Kendaraan | GET | `/api/kendaraan/master` | Data master kendaraan terdaftar. |
| `kendaraan-stnk` | Cetak STNK | GET | `/api/kendaraan/stnk` | Data cetak dan status STNK. |
| `kendaraan-blokir` | Blokir Kendaraan | GET | `/api/kendaraan/blokir` | Daftar kendaraan yang diblokir. |
| `kendaraan-nopol` | Perubahan Nopol | GET | `/api/kendaraan/nopol` | Pengajuan perubahan nomor polisi. |
| `kendaraan-mutasi-masuk` | Mutasi Masuk | GET | `/api/kendaraan/mutasi-masuk` | Registrasi kendaraan mutasi masuk. |
| `kendaraan-mutasi-keluar` | Mutasi Keluar | GET | `/api/kendaraan/mutasi-keluar` | Registrasi kendaraan mutasi keluar. |
| `kendaraan-pengesahan` | Pengesahan STNK | GET | `/api/kendaraan/pengesahan` | Data pengesahan STNK. |
| `kendaraan-migrasi` | Migrasi Data | GET | `/api/kendaraan/migrasi` | Proses migrasi data kendaraan. |
| `transaksi-pendataan` | Pendataan | GET | `/api/transaksi/pendataan` | Pendataan objek pajak kendaraan. |
| `transaksi-penetapan` | Penetapan | GET | `/api/transaksi/penetapan` | Penetapan pajak dan SKP. |
| `transaksi-ketetapan` | Ketetapan | GET | `/api/transaksi/ketetapan` | Data ketetapan pajak. |
| `transaksi-pembayaran` | Pembayaran | GET | `/api/transaksi/pembayaran` | Status pembayaran pajak kendaraan. |
| `transaksi-penagihan` | Penagihan | GET | `/api/v1/transaksi-penagihan/` | Penagihan tunggakan pajak. |
| `transaksi-hitung` | Hitung Tarif | GET | `/api/transaksi/hitung` | Perhitungan tarif pajak kendaraan. |
| `transaksi-pengajuan` | Pengajuan | GET | `/api/v1/pengajuan/` | Pengajuan kendaraan luar wilayah ke Pendataan. |
| `transaksi-surat-tagihan` | Surat Tagihan | GET | `/api/transaksi/surat-tagihan` | Surat tagihan pajak kendaraan. |
| `transaksi-rekap` | Rekap Penerimaan | GET | `/api/transaksi/rekap` | Rekapitulasi penerimaan transaksi. |
| `transaksi-hapus` | Hapus NTPD | GET | `/api/transaksi/hapus` | Penghapusan data NTPD. |
| `setoran-pajak` | Setoran Pajak | GET | `/api/setoran/pajak` | Data setoran pajak kendaraan. |
| `setoran-rekap` | Rekap Penerimaan | GET | `/api/setoran/rekap` | Rekap penerimaan setoran. |
| `setoran-bpp` | BPP Bendahara | GET | `/api/setoran/bpp` | Data setoran BPP bendahara. |
| `setoran-realisasi` | Realisasi Pendapatan | GET | `/api/setoran/realisasi` | Realisasi pendapatan per periode. |
| `setoran-alat-berat` | Setoran Alat Berat | GET | `/api/setoran/alat-berat` | Setoran pajak alat berat. |
| `laporan-induk` | Daftar Induk | GET | `/api/laporan/induk` | Laporan daftar induk wajib pajak. |
| `laporan-buku-wp` | Buku WP | GET | `/api/laporan/buku-wp` | Laporan buku wajib pajak. |
| `laporan-skp` | Daftar SKP | GET | `/api/laporan/skp` | Laporan daftar SKP. |
| `laporan-rekapitulasi` | Rekapitulasi | GET | `/api/laporan/rekapitulasi` | Laporan rekapitulasi penerimaan. |
| `laporan-tunggakan` | Tunggakan | GET | `/api/laporan/tunggakan` | Laporan tunggakan pajak kendaraan. |
