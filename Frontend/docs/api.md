# Dokumentasi API (Utama)

Dokumen ini menjadi referensi utama untuk daftar endpoint backend. Seluruh daftar
diturunkan dari `docs/todo-backend.md` dan diselaraskan dengan route frontend di
`docs/todo-frontend.md`.

## Ringkasan Endpoint

### Dashboard
- `GET /api/dashboard`

### Setup
- `GET /api/setup-skpd`
- `GET /api/setup-pegawai`
- `GET /api/setup-bendahara`
- `GET /api/setup-umum`
- `GET /api/setup-bank`
- `GET /api/setup-jenis-kendaraan`
- `GET /api/setup-merk`
- `GET /api/setup-model`
- `GET /api/setup-kiosk`
- `GET /api/setup-running-text`
- `GET /api/setup-hari-libur`
- `GET /api/setup-wilayah`
- `GET /api/setup-target-apbd`
- `GET /api/setup-jenis-tarif`
- `GET /api/setup-daftar-tarif`

### Kendaraan
- `GET /api/kendaraan-master`
- `GET /api/kendaraan-stnk`
- `GET /api/kendaraan-blokir`
- `GET /api/kendaraan-nopol`
- `GET /api/kendaraan-mutasi-masuk`
- `GET /api/kendaraan-mutasi-keluar`
- `GET /api/kendaraan-pengesahan`
- `GET /api/kendaraan-migrasi`

### Transaksi
- `GET /api/transaksi-pendataan`
- `GET /api/transaksi-penetapan`
- `GET /api/transaksi-ketetapan`
- `GET /api/transaksi-pembayaran`
- `GET /api/transaksi-penagihan`
- `GET /api/transaksi-hitung`
- `GET /api/transaksi-pengajuan`
- `GET /api/transaksi-surat-tagihan`
- `GET /api/transaksi-rekap`
- `GET /api/transaksi-hapus`

### Setoran
- `GET /api/setoran-pajak`
- `GET /api/setoran-rekap`
- `GET /api/setoran-bpp`
- `GET /api/setoran-realisasi`
- `GET /api/setoran-alat-berat`

### Laporan
- `GET /api/laporan-induk`
- `GET /api/laporan-buku-wp`
- `GET /api/laporan-skp`
- `GET /api/laporan-rekapitulasi`
- `GET /api/laporan-tunggakan`

## Referensi lanjutan
- Detail payload dan contoh response: `docs/todo-backend.md`.
- Mapping route UI ke endpoint: `docs/todo-frontend.md` dan `docs/api_2.md`.
