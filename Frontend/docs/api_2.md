# Mapping Route ↔ Endpoint

Dokumen ringkas ini diturunkan dari `docs/todo-frontend.md` dan
`docs/todo-backend.md` untuk memudahkan pencocokan route UI dengan endpoint API.

| Route UI | Endpoint API | Method |
| --- | --- | --- |
| `/homepage/dashboard` | `/api/dashboard` | GET |
| `/setup/setup-skpd` | `/api/setup-skpd` | GET |
| `/setup/setup-pegawai` | `/api/setup-pegawai` | GET |
| `/setup/setup-bendahara` | `/api/setup-bendahara` | GET |
| `/setup/setup-umum` | `/api/setup-umum` | GET |
| `/setup/setup-bank` | `/api/setup-bank` | GET |
| `/setup/setup-jenis-kendaraan` | `/api/setup-jenis-kendaraan` | GET |
| `/setup/setup-merk` | `/api/setup-merk` | GET |
| `/setup/setup-model` | `/api/setup-model` | GET |
| `/setup/setup-kiosk` | `/api/setup-kiosk` | GET |
| `/setup/setup-running-text` | `/api/setup-running-text` | GET |
| `/setup/setup-hari-libur` | `/api/setup-hari-libur` | GET |
| `/setup/setup-wilayah` | `/api/setup-wilayah` | GET |
| `/setup/setup-target-apbd` | `/api/setup-target-apbd` | GET |
| `/setup/setup-jenis-tarif` | `/api/setup-jenis-tarif` | GET |
| `/setup/setup-daftar-tarif` | `/api/setup-daftar-tarif` | GET |
| `/kendaraan/kendaraan-master` | `/api/kendaraan-master` | GET |
| `/kendaraan/kendaraan-stnk` | `/api/kendaraan-stnk` | GET |
| `/kendaraan/kendaraan-blokir` | `/api/kendaraan-blokir` | GET |
| `/kendaraan/kendaraan-nopol` | `/api/kendaraan-nopol` | GET |
| `/kendaraan/kendaraan-mutasi-masuk` | `/api/kendaraan-mutasi-masuk` | GET |
| `/kendaraan/kendaraan-mutasi-keluar` | `/api/kendaraan-mutasi-keluar` | GET |
| `/kendaraan/kendaraan-pengesahan` | `/api/kendaraan-pengesahan` | GET |
| `/kendaraan/kendaraan-migrasi` | `/api/kendaraan-migrasi` | GET |
| `/transaksi/transaksi-pendataan` | `/api/transaksi-pendataan` | GET |
| `/transaksi/transaksi-penetapan` | `/api/transaksi-penetapan` | GET |
| `/transaksi/transaksi-ketetapan` | `/api/transaksi-ketetapan` | GET |
| `/transaksi/transaksi-pembayaran` | `/api/transaksi-pembayaran` | GET |
| `/transaksi/transaksi-penagihan` | `/api/transaksi-penagihan` | GET |
| `/transaksi/transaksi-hitung` | `/api/transaksi-hitung` | GET |
| `/transaksi/transaksi-pengajuan` | `/api/transaksi-pengajuan` | GET |
| `/transaksi/transaksi-surat-tagihan` | `/api/transaksi-surat-tagihan` | GET |
| `/transaksi/transaksi-rekap` | `/api/transaksi-rekap` | GET |
| `/transaksi/transaksi-hapus` | `/api/transaksi-hapus` | GET |
| `/setoran/setoran-pajak` | `/api/setoran-pajak` | GET |
| `/setoran/setoran-rekap` | `/api/setoran-rekap` | GET |
| `/setoran/setoran-bpp` | `/api/setoran-bpp` | GET |
| `/setoran/setoran-realisasi` | `/api/setoran-realisasi` | GET |
| `/setoran/setoran-alat-berat` | `/api/setoran-alat-berat` | GET |
| `/laporan/laporan-induk` | `/api/laporan-induk` | GET |
| `/laporan/laporan-buku-wp` | `/api/laporan-buku-wp` | GET |
| `/laporan/laporan-skp` | `/api/laporan-skp` | GET |
| `/laporan/laporan-rekapitulasi` | `/api/laporan-rekapitulasi` | GET |
| `/laporan/laporan-tunggakan` | `/api/laporan-tunggakan` | GET |
