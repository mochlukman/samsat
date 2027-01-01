import { apiV1Url } from '../../Api/api'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type MenuEndpointConfig = {
  id: string
  label: string
  method: HttpMethod
  path: string
  description: string
}

const buildPlaceholderPath = (id: string) => `/api/${id}`

export const MENU_ENDPOINTS: MenuEndpointConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    method: 'GET',
    path: buildPlaceholderPath('dashboard'),
    description: 'Ringkasan data utama untuk halaman dashboard.',
  },
  {
    id: 'setup-skpd',
    label: 'Data SKPD UPT',
    method: 'GET',
    path: buildPlaceholderPath('setup-skpd'),
    description: 'Daftar dan detail SKPD/UPT.',
  },
  {
    id: 'setup-pegawai',
    label: 'Data Pegawai',
    method: 'GET',
    path: buildPlaceholderPath('setup-pegawai'),
    description: 'Daftar pegawai aktif beserta informasi jabatan.',
  },
  {
    id: 'setup-bendahara',
    label: 'Data Bendahara',
    method: 'GET',
    path: buildPlaceholderPath('setup-bendahara'),
    description: 'Data bendahara penerimaan/pengeluaran.',
  },
  {
    id: 'setup-umum',
    label: 'Data Umum',
    method: 'GET',
    path: `${apiV1Url('infopemda')}/`,
    description: 'Referensi data umum untuk modul setup.',
  },
  {
    id: 'setup-bank',
    label: 'Data Bank',
    method: 'GET',
    path: buildPlaceholderPath('setup-bank'),
    description: 'Daftar bank mitra dan rekening.',
  },
  {
    id: 'setup-jenis-kendaraan',
    label: 'Jenis Kendaraan',
    method: 'GET',
    path: `${apiV1Url('jnskendaraan')}/`,
    description: 'Referensi jenis kendaraan.',
  },
  {
    id: 'setup-merk',
    label: 'Merk Kendaraan',
    method: 'GET',
    path: `${apiV1Url('mastermerk')}/`,
    description: 'Daftar merk kendaraan.',
  },
  {
    id: 'setup-model',
    label: 'Model Kendaraan',
    method: 'GET',
    path: `${apiV1Url('jnsmodel')}/`,
    description: 'Daftar model kendaraan per merk.',
  },
  {
    id: 'setup-kiosk',
    label: 'Data KiosK',
    method: 'GET',
    path: `${apiV1Url('masterkiosk')}/`,
    description: 'Data kios layanan dan status operasional.',
  },
  {
    id: 'setup-running-text',
    label: 'Running Text',
    method: 'GET',
    path: buildPlaceholderPath('setup-running-text'),
    description: 'Konfigurasi teks berjalan untuk display.',
  },
  {
    id: 'setup-hari-libur',
    label: 'Data Hari Libur',
    method: 'GET',
    path: buildPlaceholderPath('setup-hari-libur'),
    description: 'Daftar hari libur nasional/daerah.',
  },
  {
    id: 'setup-wilayah',
    label: 'Wilayah (Prov s.d RT)',
    method: 'GET',
    path: buildPlaceholderPath('setup-wilayah'),
    description: 'Referensi wilayah administratif lengkap.',
  },
  {
    id: 'setup-target-apbd',
    label: 'Target APBD',
    method: 'GET',
    path: buildPlaceholderPath('setup-target-apbd'),
    description: 'Target penerimaan APBD per periode.',
  },
  {
    id: 'setup-jenis-tarif',
    label: 'Jenis Tarif',
    method: 'GET',
    path: `${apiV1Url('jnstarif')}/`,
    description: 'Referensi kategori tarif pajak.',
  },
  {
    id: 'setup-daftar-tarif',
    label: 'Daftar Tarif',
    method: 'GET',
    path: buildPlaceholderPath('setup-daftar-tarif'),
    description: 'Daftar tarif berlaku per kategori.',
  },
  {
    id: 'setup-promo-pajak',
    label: 'Promo Pajak',
    method: 'GET',
    path: `${apiV1Url('tax-relief')}/programs`,
    description: 'Program promo dan relief pajak kendaraan.',
  },
  {
    id: 'kendaraan-master',
    label: 'Master Kendaraan',
    method: 'GET',
    path: buildPlaceholderPath('kendaraan-master'),
    description: 'Data master kendaraan terdaftar.',
  },
  {
    id: 'kendaraan-stnk',
    label: 'Cetak STNK',
    method: 'GET',
    path: buildPlaceholderPath('kendaraan-stnk'),
    description: 'Data cetak dan status STNK.',
  },
  {
    id: 'kendaraan-blokir',
    label: 'Blokir Kendaraan',
    method: 'GET',
    path: buildPlaceholderPath('kendaraan-blokir'),
    description: 'Daftar kendaraan yang diblokir.',
  },
  {
    id: 'kendaraan-nopol',
    label: 'Perubahan Nopol',
    method: 'GET',
    path: buildPlaceholderPath('kendaraan-nopol'),
    description: 'Pengajuan perubahan nomor polisi.',
  },
  {
    id: 'kendaraan-mutasi-masuk',
    label: 'Mutasi Masuk',
    method: 'GET',
    path: buildPlaceholderPath('kendaraan-mutasi-masuk'),
    description: 'Registrasi kendaraan mutasi masuk.',
  },
  {
    id: 'kendaraan-mutasi-keluar',
    label: 'Mutasi Keluar',
    method: 'GET',
    path: buildPlaceholderPath('kendaraan-mutasi-keluar'),
    description: 'Registrasi kendaraan mutasi keluar.',
  },
  {
    id: 'kendaraan-pengesahan',
    label: 'Pengesahan STNK',
    method: 'GET',
    path: buildPlaceholderPath('kendaraan-pengesahan'),
    description: 'Data pengesahan STNK.',
  },
  {
    id: 'kendaraan-migrasi',
    label: 'Migrasi Data',
    method: 'GET',
    path: buildPlaceholderPath('kendaraan-migrasi'),
    description: 'Proses migrasi data kendaraan.',
  },
  {
    id: 'transaksi-pendataan',
    label: 'Pendataan',
    method: 'GET',
    path: buildPlaceholderPath('transaksi-pendataan'),
    description: 'Pendataan objek pajak kendaraan.',
  },
  {
    id: 'transaksi-penetapan',
    label: 'Penetapan',
    method: 'GET',
    path: buildPlaceholderPath('transaksi-penetapan'),
    description: 'Penetapan pajak dan SKP.',
  },
  {
    id: 'transaksi-ketetapan',
    label: 'Ketetapan',
    method: 'GET',
    path: buildPlaceholderPath('transaksi-ketetapan'),
    description: 'Data ketetapan pajak.',
  },
  {
    id: 'transaksi-pembayaran',
    label: 'Pembayaran',
    method: 'GET',
    path: buildPlaceholderPath('transaksi-pembayaran'),
    description: 'Status pembayaran pajak kendaraan.',
  },
  {
    id: 'transaksi-penagihan',
    label: 'Penagihan',
    method: 'GET',
    path: apiV1Url('transaksi-penagihan/'),
    description: 'Penagihan tunggakan pajak.',
  },
  {
    id: 'transaksi-hitung',
    label: 'Hitung Tarif',
    method: 'GET',
    path: buildPlaceholderPath('transaksi-hitung'),
    description: 'Perhitungan tarif pajak kendaraan.',
  },
  {
    id: 'transaksi-pengajuan',
    label: 'Pengajuan',
    method: 'GET',
    path: apiV1Url('pengajuan/'),
    description: 'Pengajuan kendaraan luar wilayah ke Pendataan.',
  },
  {
    id: 'transaksi-surat-tagihan',
    label: 'Surat Tagihan',
    method: 'GET',
    path: buildPlaceholderPath('transaksi-surat-tagihan'),
    description: 'Surat tagihan pajak kendaraan.',
  },
  {
    id: 'transaksi-rekap',
    label: 'Rekap Penerimaan',
    method: 'GET',
    path: buildPlaceholderPath('transaksi-rekap'),
    description: 'Rekapitulasi penerimaan transaksi.',
  },
  {
    id: 'transaksi-hapus',
    label: 'Hapus NTPD',
    method: 'GET',
    path: buildPlaceholderPath('transaksi-hapus'),
    description: 'Penghapusan data NTPD.',
  },
  {
    id: 'setoran-pajak',
    label: 'Setoran Pajak',
    method: 'GET',
    path: buildPlaceholderPath('setoran-pajak'),
    description: 'Data setoran pajak kendaraan.',
  },
  {
    id: 'setoran-rekap',
    label: 'Rekap Penerimaan',
    method: 'GET',
    path: buildPlaceholderPath('setoran-rekap'),
    description: 'Rekap penerimaan setoran.',
  },
  {
    id: 'setoran-bpp',
    label: 'BPP Bendahara',
    method: 'GET',
    path: buildPlaceholderPath('setoran-bpp'),
    description: 'Data setoran BPP bendahara.',
  },
  {
    id: 'setoran-realisasi',
    label: 'Realisasi Pendapatan',
    method: 'GET',
    path: buildPlaceholderPath('setoran-realisasi'),
    description: 'Realisasi pendapatan per periode.',
  },
  {
    id: 'setoran-alat-berat',
    label: 'Setoran Alat Berat',
    method: 'GET',
    path: buildPlaceholderPath('setoran-alat-berat'),
    description: 'Setoran pajak alat berat.',
  },
  {
    id: 'laporan-induk',
    label: 'Daftar Induk',
    method: 'GET',
    path: buildPlaceholderPath('laporan-induk'),
    description: 'Laporan daftar induk wajib pajak.',
  },
  {
    id: 'laporan-buku-wp',
    label: 'Buku WP',
    method: 'GET',
    path: buildPlaceholderPath('laporan-buku-wp'),
    description: 'Laporan buku wajib pajak.',
  },
  {
    id: 'jasa-raharja',
    label: 'Jasa Raharja',
    method: 'GET',
    path: apiV1Url('report/jasa-raharja/preview'),
    description: 'Laporan pembayaran dan konversi Jasa Raharja.',
  },
  {
    id: 'laporan-skp',
    label: 'Daftar SKP',
    method: 'GET',
    path: buildPlaceholderPath('laporan-skp'),
    description: 'Laporan daftar SKP.',
  },
  {
    id: 'laporan-rekapitulasi',
    label: 'Rekapitulasi',
    method: 'GET',
    path: buildPlaceholderPath('laporan-rekapitulasi'),
    description: 'Laporan rekapitulasi penerimaan.',
  },
  {
    id: 'laporan-tunggakan',
    label: 'Tunggakan',
    method: 'GET',
    path: buildPlaceholderPath('laporan-tunggakan'),
    description: 'Laporan tunggakan pajak kendaraan.',
  },
  {
    id: 'laporan-data-piutang',
    label: 'Data Piutang',
    method: 'GET',
    path: '/api/v1/report/piutang/',
    description: 'Laporan piutang dan penyisihan piutang.',
  },
  {
    id: 'laporan-data-tunggakan',
    label: 'Data Tunggakan',
    method: 'GET',
    path: '/api/v1/report/datatunggakan/',
    description: 'Laporan data tunggakan kendaraan.',
  },
  {
    id: 'laporan-semua-tunggakan',
    label: 'Semua Tunggakan',
    method: 'GET',
    path: '/api/v1/report/datatunggakan/',
    description: 'Laporan seluruh tunggakan kendaraan dengan filter dan ekspor.',
  },
]

export const menuEndpointMap = MENU_ENDPOINTS.reduce(
  (acc, endpoint) => {
    acc[endpoint.id] = endpoint
    return acc
  },
  {} as Record<string, MenuEndpointConfig>,
)

export const getMenuEndpoint = (menuId: string) => menuEndpointMap[menuId]
