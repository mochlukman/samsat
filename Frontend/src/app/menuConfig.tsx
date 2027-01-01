import type { ReactNode } from 'react'
import {
  DollarSign,
  FileText,
  Home,
  PieChart,
  Settings,
  Truck,
  Users,
} from 'lucide-react'
import type { MenuConfig } from '../presentation/mappers/menuMapper'
import { getMenuEndpoint } from './config'

type MenuGroup = {
  title: string
  icon: ReactNode
  items: Array<{ id: string; label: string; route?: string; hidden?: boolean }>
}

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')

const MENU_STRUCTURE: MenuGroup[] = [
  {
    title: 'Modul Manajemen User',
    icon: <Users size={18} />,
    items: [
      {
        id: 'user-daftar-menu',
        label: 'Daftar Menu',
        route: '/manajemen-user/daftar-menu',
      },
      {
        id: 'user-group',
        label: 'Group User',
        route: '/manajemen-user/group-user',
      },
      {
        id: 'user-hak-akses',
        label: 'Hak Akses',
        route: '/manajemen-user/hak-akses',
      },
      {
        id: 'user-aplikasi',
        label: 'User Aplikasi',
        route: '/manajemen-user/daftar-user',
      },
    ],
  },
  {
    title: 'Modul Setup',
    icon: <Settings size={18} />,
    items: [
      { id: 'setup-skpd', label: 'Data SKPD UPT' },
      { id: 'setup-pegawai', label: 'Data Pegawai' },
      { id: 'setup-bendahara', label: 'Data Bendahara' },
      { id: 'setup-umum', label: 'Data Umum' },
      { id: 'setup-bank', label: 'Data Bank' },
      { id: 'setup-jenis-kendaraan', label: 'Jenis Kendaraan' },
      { id: 'setup-merk', label: 'Merk Kendaraan' },
      { id: 'setup-model', label: 'Model Kendaraan' },
      { id: 'setup-kiosk', label: 'Data KiosK' },
      { id: 'setup-running-text', label: 'Running Text' },
      { id: 'setup-hari-libur', label: 'Data Hari Libur' },
      { id: 'setup-wilayah', label: 'Wilayah (Prov s.d RT)' },
      { id: 'setup-target-apbd', label: 'Target APBD' },
      { id: 'setup-jenis-tarif', label: 'Jenis Tarif' },
      { id: 'setup-daftar-tarif', label: 'Daftar Tarif' },
      { id: 'setup-promo-pajak', label: 'Promo Pajak', route: '/setup/promo-pajak' },
    ],
  },
  {
    title: 'Modul Kendaraan',
    icon: <Truck size={18} />,
    items: [
      { id: 'kendaraan-master', label: 'Master Kendaraan' },
      {
        id: 'kendaraan-master-tambah',
        label: 'Form Master Kendaraan',
        route: '/kendaraan/kendaraan-master/tambah',
        hidden: true,
      },
      {
        id: 'kendaraan-master-detail',
        label: 'Detail Master Kendaraan',
        route: '/kendaraan/kendaraan-master/detail/:idwp',
        hidden: true,
      },
      {
        id: 'kendaraan-master-edit',
        label: 'Edit Master Kendaraan',
        route: '/kendaraan/kendaraan-master/edit/:idwp',
        hidden: true,
      },
      { id: 'kendaraan-history', label: 'Data History' },
      { id: 'kendaraan-blokir', label: 'Blokir Kendaraan' },
      {
        id: 'kendaraan-blokir-edit',
        label: 'Edit Blokir Kendaraan',
        route: '/kendaraan/kendaraan-blokir/edit/:idwp',
        hidden: true,
      },
      { id: 'kendaraan-hapus', label: 'Hapus Data', route: '/kendaraan/hapus-data' },
      {
        id: 'kendaraan-hapus-edit',
        label: 'Hapus Data Kendaraan',
        route: '/kendaraan/hapus-data/edit/:idwp',
        hidden: true,
      },
      { id: 'kendaraan-nopol', label: 'Perubahan Nopol' },
      {
        id: 'kendaraan-nopol-edit',
        label: 'Edit Perubahan Nopol',
        route: '/kendaraan/kendaraan-nopol/edit/:idwp',
        hidden: true,
      },
      { id: 'kendaraan-mutasi-masuk', label: 'Mutasi Masuk' },
      { id: 'kendaraan-mutasi-keluar', label: 'Mutasi Keluar' },
      { id: 'kendaraan-stnk', label: 'Cetak STNK' },
      { id: 'kendaraan-pengesahan', label: 'Pengesahan STNK' },
      { id: 'kendaraan-migrasi', label: 'Migrasi Data' },
    ],
  },
  {
    title: 'Modul Transaksi',
    icon: <DollarSign size={18} />,
    items: [
      { id: 'transaksi-pendataan', label: 'Pendataan' },
      { id: 'transaksi-penetapan', label: 'Penetapan' },
      { id: 'transaksi-ketetapan', label: 'Ketetapan' },
      {
        id: 'transaksi-ketetapan-edit',
        label: 'Edit Ketetapan',
        route: '/transaksi/transaksi-ketetapan/edit/:idpenetapan',
        hidden: true,
      },
      { id: 'transaksi-pembayaran', label: 'Pembayaran' },
      { id: 'transaksi-penagihan', label: 'Penagihan' },
      { id: 'transaksi-hitung', label: 'Hitung Tarif' },
      { id: 'transaksi-pengajuan', label: 'Pengajuan' },
      { id: 'transaksi-surat-tagihan', label: 'Surat Tagihan' },
      { id: 'transaksi-rekap', label: 'Rekap Penerimaan' },
      { id: 'transaksi-hapus', label: 'Hapus NTPD' },
    ],
  },
  {
    title: 'Modul Setoran',
    icon: <PieChart size={18} />,
    items: [
      { id: 'setoran-pajak', label: 'Setoran Pajak' },
      { id: 'setoran-rekap', label: 'Rekap Penerimaan' },
      { id: 'setoran-bpp', label: 'BPP Bendahara' },
      { id: 'setoran-realisasi', label: 'Realisasi Pendapatan' },
      { id: 'setoran-alat-berat', label: 'Setoran Alat Berat' },
    ],
  },
  {
    title: 'Modul Laporan',
    icon: <FileText size={18} />,
    items: [
      { id: 'laporan-induk', label: 'Daftar Induk' },
      { id: 'laporan-buku-wp', label: 'Buku WP' },
      { id: 'jasa-raharja', label: 'Jasa Raharja' },
      { id: 'laporan-skp', label: 'Daftar SKP' },
      { id: 'laporan-rekapitulasi', label: 'Rekapitulasi' },
      { id: 'laporan-tunggakan', label: 'Tunggakan' },
      { id: 'laporan-data-piutang', label: 'Data Piutang' },
      {
        id: 'laporan-data-kepemilikan',
        label: 'Data Kepemilikan',
        route: '/laporan/laporan-induk/data-kepemilikan',
        hidden: true,
      },
      {
        id: 'laporan-kendaraan-baru',
        label: 'Kendaraan Baru',
        route: '/laporan/laporan-induk/kendaraan-baru',
        hidden: true,
      },
      {
        id: 'laporan-mutasi-keluar',
        label: 'Mutasi Keluar',
        route: '/laporan/laporan-induk/mutasi-keluar',
        hidden: true,
      },
      {
        id: 'laporan-data-tunggakan',
        label: 'Data Tunggakan',
        route: '/laporan/laporan-induk/data-tunggakan',
        hidden: true,
      },
      {
        id: 'laporan-data-surat-teguran',
        label: 'Data Surat Teguran',
        route: '/laporan/laporan-induk/surat-teguran',
        hidden: true,
      },
      {
        id: 'laporan-semua-tunggakan',
        label: 'Semua Tunggakan',
        route: '/laporan/laporan-induk/semua-tunggakan',
      },
      { id: 'sample-laporan', label: 'Sample Laporan' },
    ],
  },
]

export const menuConfig: MenuConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: <Home size={18} />,
    route: '/homepage/dashboard',
    apiEndpoint: getMenuEndpoint('dashboard')?.path,
  },
  ...MENU_STRUCTURE.map((group) => {
    const moduleSlug = toSlug(group.title.replace(/^modul\s+/i, ''))
    return {
      label: group.title,
      icon: group.icon,
      route: `/${moduleSlug}`,
      children: group.items.map((item) => ({
        id: item.id,
        label: item.label,
        route: item.route ?? `/${moduleSlug}/${item.id}`,
        apiEndpoint: getMenuEndpoint(item.id)?.path,
        hidden: item.hidden,
      })),
    }
  }),
]

