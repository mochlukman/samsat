# TODO Backend - Mapping Endpoint (A5) 

Dokumen ini menyusun daftar endpoint backend yang harus disediakan, diselaraskan
sepenuhnya dengan mapping endpoint di A5 (`src/app/config/menuEndpoints.ts`).

## Ringkasan Endpoint

| Nama endpoint | Method | Route | Status |
| --- | --- | --- | --- |
| Dashboard | GET | `/api/dashboard` | [ ] |
| Data SKPD UPT | GET | `/api/setup-skpd` | [ ] |
| Data Pegawai | GET | `/api/setup-pegawai` | [ ] |
| Data Bendahara | GET | `/api/setup-bendahara` | [ ] |
| Data Umum | GET | `/api/setup-umum` | [ ] |
| Data Bank | GET | `/api/setup-bank` | [ ] |
| Jenis Kendaraan | GET | `/api/setup-jenis-kendaraan` | [ ] |
| Merk Kendaraan | GET | `/api/setup-merk` | [ ] |
| Model Kendaraan | GET | `/api/setup-model` | [ ] |
| Data KiosK | GET | `/api/setup-kiosk` | [ ] |
| Running Text | GET | `/api/setup-running-text` | [ ] |
| Data Hari Libur | GET | `/api/setup-hari-libur` | [ ] |
| Wilayah (Prov s.d RT) | GET | `/api/setup-wilayah` | [ ] |
| Target APBD | GET | `/api/setup-target-apbd` | [ ] |
| Jenis Tarif | GET | `/api/setup-jenis-tarif` | [ ] |
| Daftar Tarif | GET | `/api/setup-daftar-tarif` | [ ] |
| Master Kendaraan | GET | `/api/kendaraan-master` | [ ] |
| Cetak STNK | GET | `/api/kendaraan-stnk` | [ ] |
| Blokir Kendaraan | GET | `/api/kendaraan-blokir` | [ ] |
| Perubahan Nopol | GET | `/api/kendaraan-nopol` | [ ] |
| Mutasi Masuk | GET | `/api/kendaraan-mutasi-masuk` | [ ] |
| Mutasi Keluar | GET | `/api/kendaraan-mutasi-keluar` | [ ] |
| Pengesahan STNK | GET | `/api/kendaraan-pengesahan` | [ ] |
| Migrasi Data | GET | `/api/kendaraan-migrasi` | [ ] |
| Pendataan | GET | `/api/transaksi-pendataan` | [ ] |
| Penetapan | GET | `/api/transaksi-penetapan` | [ ] |
| Ketetapan | GET | `/api/transaksi-ketetapan` | [ ] |
| Pembayaran | GET | `/api/transaksi-pembayaran` | [ ] |
| Penagihan | GET | `/api/transaksi-penagihan` | [ ] |
| Hitung Tarif | GET | `/api/transaksi-hitung` | [ ] |
| Pengajuan | GET | `/api/transaksi-pengajuan` | [ ] |
| Surat Tagihan | GET | `/api/transaksi-surat-tagihan` | [ ] |
| Rekap Penerimaan | GET | `/api/transaksi-rekap` | [ ] |
| Hapus NTPD | GET | `/api/transaksi-hapus` | [ ] |
| Setoran Pajak | GET | `/api/setoran-pajak` | [ ] |
| Rekap Penerimaan (Setoran) | GET | `/api/setoran-rekap` | [ ] |
| BPP Bendahara | GET | `/api/setoran-bpp` | [ ] |
| Realisasi Pendapatan | GET | `/api/setoran-realisasi` | [ ] |
| Setoran Alat Berat | GET | `/api/setoran-alat-berat` | [ ] |
| Daftar Induk | GET | `/api/laporan-induk` | [ ] |
| Buku WP | GET | `/api/laporan-buku-wp` | [ ] |
| Daftar SKP | GET | `/api/laporan-skp` | [ ] |
| Rekapitulasi | GET | `/api/laporan-rekapitulasi` | [ ] |
| Tunggakan | GET | `/api/laporan-tunggakan` | [ ] |

## Detail Endpoint

### Dashboard
- **Method**: GET
- **Route**: `/api/dashboard`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "total_kendaraan": 12540,
      "pendapatan_bulan_ini": 482000000,
      "jumlah_transaksi": 1340
    }
  }
  ```

### Data SKPD UPT
- **Method**: GET
- **Route**: `/api/setup-skpd`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "SKPD-001",
        "nama": "UPT Kota A",
        "alamat": "Jl. Merdeka 1"
      }
    ]
  }
  ```

### Data Pegawai
- **Method**: GET
- **Route**: `/api/setup-pegawai`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "PEG-001",
        "nama": "Dewi Lestari",
        "jabatan": "Analis"
      }
    ]
  }
  ```

### Data Bendahara
- **Method**: GET
- **Route**: `/api/setup-bendahara`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "BND-001",
        "nama": "Ahmad Salim",
        "tipe": "Penerimaan"
      }
    ]
  }
  ```

### Data Umum
- **Method**: GET
- **Route**: `/api/setup-umum`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "tahun_aktif": 2024,
      "zona_waktu": "WIB"
    }
  }
  ```

### Data Bank
- **Method**: GET
- **Route**: `/api/setup-bank`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "BANK-01",
        "nama": "Bank A",
        "rekening": "1234567890"
      }
    ]
  }
  ```

### Jenis Kendaraan
- **Method**: GET
- **Route**: `/api/setup-jenis-kendaraan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "JK-01",
        "nama": "Mobil"
      }
    ]
  }
  ```

### Merk Kendaraan
- **Method**: GET
- **Route**: `/api/setup-merk`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "MRK-01",
        "nama": "Toyota"
      }
    ]
  }
  ```

### Model Kendaraan
- **Method**: GET
- **Route**: `/api/setup-model`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "MDL-01",
        "nama": "Avanza",
        "merk_id": "MRK-01"
      }
    ]
  }
  ```

### Data KiosK
- **Method**: GET
- **Route**: `/api/setup-kiosk`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "KSK-01",
        "nama": "Kios Utama",
        "status": "aktif"
      }
    ]
  }
  ```

### Running Text
- **Method**: GET
- **Route**: `/api/setup-running-text`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "pesan": "Selamat datang",
      "aktif": true
    }
  }
  ```

### Data Hari Libur
- **Method**: GET
- **Route**: `/api/setup-hari-libur`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "tanggal": "2024-08-17",
        "keterangan": "Hari Kemerdekaan"
      }
    ]
  }
  ```

### Wilayah (Prov s.d RT)
- **Method**: GET
- **Route**: `/api/setup-wilayah`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "WLY-01",
        "nama": "Provinsi A",
        "tipe": "provinsi"
      }
    ]
  }
  ```

### Target APBD
- **Method**: GET
- **Route**: `/api/setup-target-apbd`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "tahun": 2024,
      "target": 3500000000
    }
  }
  ```

### Jenis Tarif
- **Method**: GET
- **Route**: `/api/setup-jenis-tarif`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "TRF-01",
        "nama": "Pajak Tahunan"
      }
    ]
  }
  ```

### Daftar Tarif
- **Method**: GET
- **Route**: `/api/setup-daftar-tarif`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "DTF-01",
        "jenis_tarif_id": "TRF-01",
        "nilai": 150000
      }
    ]
  }
  ```

### Master Kendaraan
- **Method**: GET
- **Route**: `/api/kendaraan-master`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "KND-001",
        "nopol": "AB1234CD",
        "pemilik": "Budi"
      }
    ]
  }
  ```

### Cetak STNK
- **Method**: GET
- **Route**: `/api/kendaraan-stnk`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "STNK-001",
        "nopol": "AB1234CD",
        "status": "siap_cetak"
      }
    ]
  }
  ```

### Blokir Kendaraan
- **Method**: GET
- **Route**: `/api/kendaraan-blokir`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "BLK-001",
        "nopol": "AB1234CD",
        "alasan": "Tunggakan"
      }
    ]
  }
  ```

### Perubahan Nopol
- **Method**: GET
- **Route**: `/api/kendaraan-nopol`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "NOP-001",
        "nopol_lama": "AB1234CD",
        "nopol_baru": "AB5678EF"
      }
    ]
  }
  ```

### Mutasi Masuk
- **Method**: GET
- **Route**: `/api/kendaraan-mutasi-masuk`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "MM-001",
        "asal": "Kota B",
        "nopol": "AB1234CD"
      }
    ]
  }
  ```

### Mutasi Keluar
- **Method**: GET
- **Route**: `/api/kendaraan-mutasi-keluar`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "MK-001",
        "tujuan": "Kota C",
        "nopol": "AB1234CD"
      }
    ]
  }
  ```

### Pengesahan STNK
- **Method**: GET
- **Route**: `/api/kendaraan-pengesahan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "PGS-001",
        "nopol": "AB1234CD",
        "tanggal": "2024-05-01"
      }
    ]
  }
  ```

### Migrasi Data
- **Method**: GET
- **Route**: `/api/kendaraan-migrasi`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "batch_id": "MIG-2024-01",
      "status": "selesai"
    }
  }
  ```

### Pendataan
- **Method**: GET
- **Route**: `/api/transaksi-pendataan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "PND-001",
        "nopol": "AB1234CD",
        "tanggal": "2024-04-01"
      }
    ]
  }
  ```

### Penetapan
- **Method**: GET
- **Route**: `/api/transaksi-penetapan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "PNT-001",
        "nopol": "AB1234CD",
        "nilai": 250000
      }
    ]
  }
  ```

### Ketetapan
- **Method**: GET
- **Route**: `/api/transaksi-ketetapan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "KTT-001",
        "skp": "SKP-123",
        "total": 350000
      }
    ]
  }
  ```

### Pembayaran
- **Method**: GET
- **Route**: `/api/transaksi-pembayaran`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "BYR-001",
        "nopol": "AB1234CD",
        "status": "lunas"
      }
    ]
  }
  ```

### Penagihan
- **Method**: GET
- **Route**: `/api/transaksi-penagihan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "PNG-001",
        "nopol": "AB1234CD",
        "tunggakan": 120000
      }
    ]
  }
  ```

### Hitung Tarif
- **Method**: GET
- **Route**: `/api/transaksi-hitung`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "nopol": "AB1234CD",
      "total": 275000
    }
  }
  ```

### Pengajuan
- **Method**: GET
- **Route**: `/api/transaksi-pengajuan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "PGJ-001",
        "tipe": "perpanjangan",
        "status": "diproses"
      }
    ]
  }
  ```

### Surat Tagihan
- **Method**: GET
- **Route**: `/api/transaksi-surat-tagihan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "STG-001",
        "nopol": "AB1234CD",
        "nominal": 50000
      }
    ]
  }
  ```

### Rekap Penerimaan
- **Method**: GET
- **Route**: `/api/transaksi-rekap`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "periode": "2024-04",
      "total": 950000000
    }
  }
  ```

### Hapus NTPD
- **Method**: GET
- **Route**: `/api/transaksi-hapus`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "ntpd": "NTPD-001",
      "status": "dihapus"
    }
  }
  ```

### Setoran Pajak
- **Method**: GET
- **Route**: `/api/setoran-pajak`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "STP-001",
        "jumlah": 1500000,
        "tanggal": "2024-04-30"
      }
    ]
  }
  ```

### Rekap Penerimaan (Setoran)
- **Method**: GET
- **Route**: `/api/setoran-rekap`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "periode": "2024-04",
      "total": 820000000
    }
  }
  ```

### BPP Bendahara
- **Method**: GET
- **Route**: `/api/setoran-bpp`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "BPP-001",
        "bendahara": "Ahmad Salim",
        "jumlah": 3200000
      }
    ]
  }
  ```

### Realisasi Pendapatan
- **Method**: GET
- **Route**: `/api/setoran-realisasi`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "periode": "2024-01",
      "realisasi": 120000000
    }
  }
  ```

### Setoran Alat Berat
- **Method**: GET
- **Route**: `/api/setoran-alat-berat`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "SAB-001",
        "unit": "Excavator",
        "jumlah": 4500000
      }
    ]
  }
  ```

### Daftar Induk
- **Method**: GET
- **Route**: `/api/laporan-induk`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "IND-001",
        "nama_wp": "PT Maju",
        "nopol": "AB1234CD"
      }
    ]
  }
  ```

### Buku WP
- **Method**: GET
- **Route**: `/api/laporan-buku-wp`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "BWP-001",
        "nama_wp": "PT Maju",
        "jumlah_kendaraan": 12
      }
    ]
  }
  ```

### Daftar SKP
- **Method**: GET
- **Route**: `/api/laporan-skp`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "SKP-001",
        "nama_wp": "PT Maju",
        "nilai": 1250000
      }
    ]
  }
  ```

### Rekapitulasi
- **Method**: GET
- **Route**: `/api/laporan-rekapitulasi`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": {
      "periode": "2024-04",
      "total": 1100000000
    }
  }
  ```

### Tunggakan
- **Method**: GET
- **Route**: `/api/laporan-tunggakan`
- **Request payload (contoh)**:
  ```json
  {}
  ```
- **Response payload (contoh)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "TNG-001",
        "nama_wp": "PT Maju",
        "nominal": 750000
      }
    ]
  }
  ```
