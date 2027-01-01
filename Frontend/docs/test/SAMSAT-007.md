<!-- SAMSAT-007: Validasi User Tarik Data Kendaraan -->

Nama Developer: rafi
Tanggal Create/Upload: 2026-01-22


Nomor:
SAMSAT-007 - Validasi User Tarik Data Kendaraan

Deskripsi:
Validasi User Tarik data kendaraan

## Form (Request)
| Elemen | Keterangan |
| --- | --- |
| Identitas User | Informasi user yang melakukan tarik data. |
| Wilayah Kendaraan | Wilayah kendaraan yang akan ditarik datanya. |

## Tabel A/C
| No | Acceptance Criteria  | Status | Keterangan |
| --- | ---  | --- | --- |
| 1 | Memvalidasi user yang bisa menarik data kendaraan di database eksternal adalah user wilayah yang sama dengan wilayah kendaraan tersebut.  | PASSED |  |
| 2 | Memberikan informasi kepada user apabila tidak memiliki akses untuk menarik data tersebut.  | PASSED |  |
