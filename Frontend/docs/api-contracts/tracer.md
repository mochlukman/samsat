# API Integration Tracer

Dokumen ini melacak status integrasi backend berdasarkan pemakaian frontend saat ini.

## Integrated With Backend

API berikut sudah dipakai oleh halaman atau service frontend melalui `src/Api` atau pemanggilan `apiFetchJson` langsung.

| API/Menu | Backend Endpoint Utama | Source |
| --- | --- | --- |
| `appuser` | `/api/v1/appuser` | `src/Api/appuser.ts` |
| `appgroupuser` | `/api/v1/appgroupuser` | `src/Api/appgroupuser.ts` |
| `approle` | `/api/v1/approle` | `src/Api/approle.ts` |
| `appotor` | `/api/v1/appotor` | `src/Api/appotor.ts` |
| `infopemda` / `setup-umum` | `/api/v1/infopemda/` | `src/Api/infopemda.ts`, `SetupUmumPage.tsx` |
| `setup-skpd` | `/api/v1/masterupt/` and related setup refs | `SetupSkpdPage.tsx` |
| `setup-pegawai` | `/api/v1/masterpegawai/` | `SetupPegawaiPage.tsx` |
| `setup-bendahara` | `/api/v1/masterbendahara/` | `SetupBendaharaPage.tsx` |
| `setup-bank` | `/api/v1/masterbank/` | `SetupBankPage.tsx` |
| `setup-jenis-kendaraan` | `/api/v1/jnskendaraan/` | `SetupJenisKendaraanPage.tsx` |
| `setup-merk` | `/api/v1/mastermerk/` | `SetupMerkPage.tsx` |
| `setup-model` | `/api/v1/jnsmodel/` | `SetupModelPage.tsx` |
| `setup-kiosk` | `/api/v1/masterkiosk/` | `SetupKioskPage.tsx` |
| `setup-running-text` | `/api/v1/masterteks/` | `SetupRunningTextPage.tsx` |
| `setup-hari-libur` | `/api/v1/masterlibur/` | `SetupHariLiburPage.tsx` |
| `setup-wilayah` | `/api/v1/masterkecamatan/`, `/masterkelurahan/`, `/masterrw/`, `/masterrt/` | `SetupWilayahPage.tsx` |
| `setup-target-apbd` | `/api/v1/targetpendapatan/` | `SetupTargetApbdPage.tsx` |
| `setup-jenis-tarif` | `/api/v1/jnstarif/` | `SetupJenisTarifPage.tsx` |
| `setup-daftar-tarif` | tariff reference endpoints | `SetupDaftarTarifPage.tsx` |
| `masterwp` / `kendaraan-master` | `/api/v1/masterwp/` | `src/Api/masterwp.ts`, `KendaraanMasterPage.tsx` |
| `kendaraan-history` | `/api/v1/masterhistory/` | `KendaraanHistoryPage.tsx` |
| `kendaraan-blokir` | `/api/v1/masterwp/` filters/actions | `KendaraanBlokirPage.tsx` |
| `kendaraan-hapus` | `/api/v1/masterwp/` filters/actions | `KendaraanHapusPage.tsx` |
| `kendaraan-nopol` | `/api/v1/masterwp/`, `/api/v1/simeri/pendaftaran` | `KendaraanNopolPage.tsx` |
| `kendaraan-mutasi-masuk` | `/api/v1/masterwp/mutasimasuk` | `src/Api/masterwp.ts` |
| `kendaraan-mutasi-keluar` | `/api/v1/masterwp/mutasikeluar` | `src/Api/masterwp.ts` |
| `pendataan` / `transaksi-pendataan` | `/api/v1/pendataan` | `src/Api/pendataan.ts` |
| `penetapan` / `transaksi-penetapan` | `/api/v1/penetapan` | `src/Api/penetapan.ts` |
| `ketetapan` / `transaksi-ketetapan` | `/api/v1/ketetapan` | `src/Api/ketetapan.ts` |
| `pembayaran` / `transaksi-pembayaran` | `/api/v1/pembayaran` | `src/Api/pembayaran.ts` |
| `setoran-pajak` | `/api/v1/setoran-pajak` | `src/Api/setoranpajak.ts` |
| `setoran-rekap` | `/api/v1/report/rekappenerimaan/` and refs | `SetoranRekapPage.tsx` |
| report drilldowns | `/api/v1/report/*` | `LaporanData*Page.tsx`, `LaporanKendaraanBaruPage.tsx`, `LaporanMutasi*Page.tsx` |

## Not Yet Integrated

API berikut belum memiliki backend integration khusus. Halaman terkait sekarang memakai `dummyData` dari `docs/api-contracts/responses/{api}.json`.

Resource non-report di bawah ini memiliki dummy contract untuk:

```json
[
  "list",
  "detail",
  "create",
  "update",
  "partialUpdate",
  "delete"
]
```

Report API bersifat read-only dan memiliki dummy contract untuk:

```json
[
  "list",
  "detail",
  "export"
]
```

| API/Menu | Dummy Request | Dummy Response |
| --- | --- | --- |
| `kendaraan-stnk` | `requests/kendaraan-stnk.json` | `responses/kendaraan-stnk.json` |
| `kendaraan-pengesahan` | `requests/kendaraan-pengesahan.json` | `responses/kendaraan-pengesahan.json` |
| `kendaraan-migrasi` | `requests/kendaraan-migrasi.json` | `responses/kendaraan-migrasi.json` |
| `transaksi-penagihan` | `requests/transaksi-penagihan.json` | `responses/transaksi-penagihan.json` |
| `transaksi-hitung` | `requests/transaksi-hitung.json` | `responses/transaksi-hitung.json` |
| `transaksi-pengajuan` | `requests/transaksi-pengajuan.json` | `responses/transaksi-pengajuan.json` |
| `transaksi-surat-tagihan` | `requests/transaksi-surat-tagihan.json` | `responses/transaksi-surat-tagihan.json` |
| `transaksi-rekap` | `requests/transaksi-rekap.json` | `responses/transaksi-rekap.json` |
| `transaksi-hapus` | `requests/transaksi-hapus.json` | `responses/transaksi-hapus.json` |
| `setoran-bpp` | `requests/setoran-bpp.json` | `responses/setoran-bpp.json` |
| `setoran-realisasi` | `requests/setoran-realisasi.json` | `responses/setoran-realisasi.json` |
| `setoran-alat-berat` | `requests/setoran-alat-berat.json` | `responses/setoran-alat-berat.json` |
| `laporan-induk` | `requests/laporan-induk.json` | `responses/laporan-induk.json` |
| `laporan-buku-wp` | `requests/laporan-buku-wp.json` | `responses/laporan-buku-wp.json` |
| `laporan-skp` | `requests/laporan-skp.json` | `responses/laporan-skp.json` |
| `laporan-rekapitulasi` | `requests/laporan-rekapitulasi.json` | `responses/laporan-rekapitulasi.json` |
| `laporan-tunggakan` | `requests/laporan-tunggakan.json` | `responses/laporan-tunggakan.json` |

## Frontend Dummy Loader

`src/data/services/index.ts` keeps a `notIntegratedMenuIds` list. When one of those menu IDs is requested through `fetchMenuData`, frontend returns the matching `dummyData` block from the response contract file instead of loading `/public/data/*.json` or calling the placeholder backend endpoint.
