# Inventaris Fitur Aplikasi

Dokumen ini diturunkan dari `docs/userstories.md`, `docs/todo-frontend.md`, dan
`docs/todo-backend.md`. Status implementasi ada di `docs/tasks.md`.

## Area: Publik (Landing)

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| PUB-01 | Landing Page | Halaman utama dengan informasi layanan, panduan, dan data publik. | Route `/` | `LandingPage` |
| PUB-02 | Hero + pencarian pajak | Tombol “Cek Pajak” menampilkan form pencarian nomor polisi. | Section hero di landing page | `Hero` |
| PUB-03 | Service Highlights (Layanan) | Kartu layanan unggulan (E-Samsat, Samsat Keliling, Drive Thru, Pemutihan). | Section `#layanan` | `LandingPage` |
| PUB-04 | Panduan 3 langkah | Alur input-verifikasi-bayar untuk layanan pajak. | Section `#panduan` | `LandingPage` |
| PUB-05 | Data publik & grafik | Statistik dan grafik penerimaan pajak per wilayah. | Section `#data-publik` | `LandingPage` |
| PUB-06 | Header navigasi publik | Navigasi anchor ke section landing + tombol Masuk/Daftar. | Header landing | `Header` |
| PUB-07 | Footer informasi | Informasi layanan, kontak, dan kebijakan. | Footer landing | `Footer` |

## Area: Autentikasi

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| AUTH-01 | Halaman Login | Form login dengan email dan kata sandi. | Route `/login` | `LoginPage` |

## Area: Shell Aplikasi & Navigasi

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| SHELL-01 | Main Layout | Layout utama dengan header, sidebar, dan konten. | Root app shell | `MainLayout` |
| SHELL-02 | Sidebar menu | Rendering menu bertingkat dari konfigurasi. | Sidebar | `Sidebar` |
| SHELL-03 | Router utama | Definisi route landing, login, dan modul A5. | Root router | `RouterProvider` |

## Area: Dashboard

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| DASH-01 | Ringkasan Dashboard | Ringkasan metrik utama. | Route `/homepage/dashboard` | `DashboardPage` |

## Area: Setup (Master Data)

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| SETUP-01 | Data SKPD UPT | Kelola data SKPD/UPT. | Route `/setup/setup-skpd` | `SetupSkpdPage` |
| SETUP-02 | Data Pegawai | Kelola data pegawai. | Route `/setup/setup-pegawai` | `SetupPegawaiPage` |
| SETUP-03 | Data Bendahara | Kelola data bendahara. | Route `/setup/setup-bendahara` | `SetupBendaharaPage` |
| SETUP-04 | Data Umum | Kelola konfigurasi umum. | Route `/setup/setup-umum` | `SetupUmumPage` |
| SETUP-05 | Data Bank | Kelola data bank. | Route `/setup/setup-bank` | `SetupBankPage` |
| SETUP-06 | Jenis Kendaraan | Kelola jenis kendaraan. | Route `/setup/setup-jenis-kendaraan` | `SetupJenisKendaraanPage` |
| SETUP-07 | Merk Kendaraan | Kelola merk kendaraan. | Route `/setup/setup-merk` | `SetupMerkPage` |
| SETUP-08 | Model Kendaraan | Kelola model kendaraan. | Route `/setup/setup-model` | `SetupModelPage` |
| SETUP-09 | Data KiosK | Kelola data kios. | Route `/setup/setup-kiosk` | `SetupKioskPage` |
| SETUP-10 | Running Text | Kelola running text. | Route `/setup/setup-running-text` | `SetupRunningTextPage` |
| SETUP-11 | Data Hari Libur | Kelola hari libur. | Route `/setup/setup-hari-libur` | `SetupHariLiburPage` |
| SETUP-12 | Wilayah | Kelola wilayah (prov s.d RT). | Route `/setup/setup-wilayah` | `SetupWilayahPage` |
| SETUP-13 | Target APBD | Kelola target APBD. | Route `/setup/setup-target-apbd` | `SetupTargetApbdPage` |
| SETUP-14 | Jenis Tarif | Kelola jenis tarif. | Route `/setup/setup-jenis-tarif` | `SetupJenisTarifPage` |
| SETUP-15 | Daftar Tarif | Kelola daftar tarif. | Route `/setup/setup-daftar-tarif` | `SetupDaftarTarifPage` |

## Area: Kendaraan

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| KENDARAAN-01 | Master Kendaraan | Kelola data master kendaraan. | Route `/kendaraan/kendaraan-master` | `KendaraanMasterPage` |
| KENDARAAN-02 | Cetak STNK | Proses cetak STNK. | Route `/kendaraan/kendaraan-stnk` | `KendaraanStnkPage` |
| KENDARAAN-03 | Blokir Kendaraan | Kelola blokir kendaraan. | Route `/kendaraan/kendaraan-blokir` | `KendaraanBlokirPage` |
| KENDARAAN-04 | Perubahan Nopol | Kelola perubahan nomor polisi. | Route `/kendaraan/kendaraan-nopol` | `KendaraanNopolPage` |
| KENDARAAN-05 | Mutasi Masuk | Kelola mutasi masuk. | Route `/kendaraan/kendaraan-mutasi-masuk` | `KendaraanMutasiMasukPage` |
| KENDARAAN-06 | Mutasi Keluar | Kelola mutasi keluar. | Route `/kendaraan/kendaraan-mutasi-keluar` | `KendaraanMutasiKeluarPage` |
| KENDARAAN-07 | Pengesahan STNK | Kelola pengesahan STNK. | Route `/kendaraan/kendaraan-pengesahan` | `KendaraanPengesahanPage` |
| KENDARAAN-08 | Migrasi Data | Kelola migrasi data kendaraan. | Route `/kendaraan/kendaraan-migrasi` | `KendaraanMigrasiPage` |

## Area: Transaksi

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| TRANSAKSI-01 | Pendataan | Proses pendataan kendaraan. | Route `/transaksi/transaksi-pendataan` | `TransaksiPendataanPage` |
| TRANSAKSI-02 | Penetapan | Proses penetapan. | Route `/transaksi/transaksi-penetapan` | `TransaksiPenetapanPage` |
| TRANSAKSI-03 | Ketetapan | Proses ketetapan. | Route `/transaksi/transaksi-ketetapan` | `TransaksiKetetapanPage` |
| TRANSAKSI-04 | Pembayaran | Proses pembayaran. | Route `/transaksi/transaksi-pembayaran` | `TransaksiPembayaranPage` |
| TRANSAKSI-05 | Penagihan | Proses penagihan. | Route `/transaksi/transaksi-penagihan` | `TransaksiPenagihanPage` |
| TRANSAKSI-06 | Hitung Tarif | Proses hitung tarif. | Route `/transaksi/transaksi-hitung` | `TransaksiHitungPage` |
| TRANSAKSI-07 | Pengajuan | Proses pengajuan. | Route `/transaksi/transaksi-pengajuan` | `TransaksiPengajuanPage` |
| TRANSAKSI-08 | Surat Tagihan | Proses surat tagihan. | Route `/transaksi/transaksi-surat-tagihan` | `TransaksiSuratTagihanPage` |
| TRANSAKSI-09 | Rekap Penerimaan | Rekap penerimaan transaksi. | Route `/transaksi/transaksi-rekap` | `TransaksiRekapPage` |
| TRANSAKSI-10 | Hapus NTPD | Penghapusan NTPD. | Route `/transaksi/transaksi-hapus` | `TransaksiHapusPage` |

## Area: Setoran

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| SETORAN-01 | Setoran Pajak | Kelola setoran pajak. | Route `/setoran/setoran-pajak` | `SetoranPajakPage` |
| SETORAN-02 | Rekap Penerimaan | Rekap setoran. | Route `/setoran/setoran-rekap` | `SetoranRekapPage` |
| SETORAN-03 | BPP Bendahara | Kelola BPP bendahara. | Route `/setoran/setoran-bpp` | `SetoranBppPage` |
| SETORAN-04 | Realisasi Pendapatan | Kelola realisasi pendapatan. | Route `/setoran/setoran-realisasi` | `SetoranRealisasiPage` |
| SETORAN-05 | Setoran Alat Berat | Kelola setoran alat berat. | Route `/setoran/setoran-alat-berat` | `SetoranAlatBeratPage` |

## Area: Laporan

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| LAPORAN-01 | Daftar Induk | Laporan daftar induk. | Route `/laporan/laporan-induk` | `LaporanIndukPage` |
| LAPORAN-02 | Buku WP | Laporan buku WP. | Route `/laporan/laporan-buku-wp` | `LaporanBukuWpPage` |
| LAPORAN-03 | Daftar SKP | Laporan daftar SKP. | Route `/laporan/laporan-skp` | `LaporanSkpPage` |
| LAPORAN-04 | Rekapitulasi | Laporan rekapitulasi. | Route `/laporan/laporan-rekapitulasi` | `LaporanRekapitulasiPage` |
| LAPORAN-05 | Tunggakan | Laporan tunggakan. | Route `/laporan/laporan-tunggakan` | `LaporanTunggakanPage` |

## Area: Data & API

| ID | Nama Fitur | Deskripsi Singkat | Lokasi di UI | Komponen Utama |
| --- | --- | --- | --- | --- |
| API-01 | Konfigurasi menu + endpoint | Menyimpan label menu, route, dan endpoint. | Konfigurasi aplikasi | `menuEndpoints` |
| API-02 | Layanan fetch data | Wrapper fetch untuk mengambil data. | Data layer | `data/services` |
| API-03 | Penentu sumber data | Menentukan sumber data dummy vs API. | Data layer | `data/repositories` |
