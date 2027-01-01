import { createBrowserRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { LandingLayout, MainLayout } from '../../presentation/layouts'
import { menuConfig } from '../menuConfig'
import { RedirectIfAuthenticated, RequireAuth } from './guards'
import {
  DashboardPage,
  DynamicModulePage,
  KendaraanBlokirPage,
  KendaraanHapusPage,
  KendaraanMasterPage,
  KendaraanMigrasiPage,
  KendaraanMutasiKeluarPage,
  KendaraanMutasiMasukPage,
  KendaraanNopolPage,
  KendaraanPengesahanPage,
  KendaraanHistoryPage,
  LaporanBukuWpPage,
  LaporanIndukPage,
  LaporanRekapitulasiPage,
  LaporanSkpPage,
  LaporanTunggakanPage,
  LandingPage,
  LoginPage,
  SetoranAlatBeratPage,
  SetoranBppPage,
  SetoranPajakPage,
  SetoranRealisasiPage,
  SetoranRekapPage,
  SetupBankPage,
  SetupBendaharaPage,
  SetupDaftarTarifPage,
  SetupHariLiburPage,
  SetupJenisKendaraanPage,
  SetupJenisTarifPage,
  SetupKioskPage,
  SetupMerkPage,
  SetupModelPage,
  SetupPegawaiPage,
  SetupSkpdPage,
  SetupRunningTextPage,
  SetupTargetApbdPage,
  SetupUmumPage,
  SetupWilayahPage,
  TransaksiHapusPage,
  TransaksiHitungPage,
  TransaksiKetetapanPage,
  TransaksiPembayaranPage,
  TransaksiPendataanPage,
  TransaksiPengajuanPage,
  TransaksiPenagihanPage,
  TransaksiPenetapanPage,
  TransaksiRekapPage,
  TransaksiSuratTagihanPage,
} from '../../presentation/pages'
import { FormMasterKendaraan } from '../../presentation/pages/form/form-master-kendaraan/FormMasterKendaraan'
import { FormMasterKendaraanEdit } from '../../presentation/pages/form/form-master-kendaraan/FormMasterKendaraanEdit'
import { FormMasterKendaraanNopol } from '../../presentation/pages/form/form-master-kendaraan/FormMasterKendaraanNopol'
import { FormHapusKendaraanEdit } from '../../presentation/pages/form/form-master-kendaraan/FormHapusKendaraanEdit'
import { FormMutasiKeluarEdit } from '../../presentation/pages/form/form-mutasi-keluar/FormMutasiKeluarEdit'
import { FormMutasiKeluarKepolisian } from '../../presentation/pages/form/form-mutasi-keluar/FormMutasiKeluarKepolisian'
import { FormMutasiMasukDalamProv } from '../../presentation/pages/form/form-mutasi-masuk/FormMutasiMasukDalamProv'
import { FormMutasiMasukPencarianDataDalamProv } from '../../presentation/pages/form/form-mutasi-masuk/FormMutasiMasukPencarianDataDalamProv'
import { FormMutasiMasukLuarProv } from '../../presentation/pages/form/form-mutasi-masuk/FormMutasiMasukLuarProv'
import { FormMutasiMasukEntryManual } from '../../presentation/pages/form/form-mutasi-masuk/FormMutasiMasukEntryManual'
import { FormBlokirKendaraanEdit } from '../../presentation/pages/form/form-master-kendaraan/FormBlokirKendaraanEdit'
import { mapMenuToRoutes } from '../../presentation/mappers/menuMapper'
import type { MenuConfig } from '../../presentation/mappers/menuMapper'
import { RequireMenuAccess } from './menuAccessGuard'
import { UserAplikasi } from '../../presentation/pages/menus/UserAplikasi'
import { UserDaftarMenu } from '../../presentation/pages/menus/UserDaftarMenu'
import { UserGroup } from '../../presentation/pages/menus/UserGroup'
import { UserHakAkses } from '../../presentation/pages/menus/UserHakAkses'
import { FormUserDaftarMenu } from '../../presentation/pages/form/form-user-daftar-menu/FormUserDaftarMenu'
import { FormUserDaftarMenuEdit } from '../../presentation/pages/form/form-user-daftar-menu/FormUserDaftarMenuEdit'
import { MenuPlaceholderPage } from '../../presentation/pages/menus/MenuPlaceholderPage'
import { FeatureNotReadyPage } from '../../presentation/pages/menus/FeatureNotReadyPage'
import { FormUserAplikasi } from '../../presentation/pages/form/form-user-aplikasi/FormUserAplikasi'
import { FormUserAplikasiEdit } from '../../presentation/pages/form/form-user-aplikasi/FormUserAplikasiEdit'
import { FormUserGroup } from '../../presentation/pages/form/form-user-group/FormUserGroup'
import { FormUserGroupEdit } from '../../presentation/pages/form/form-user-group/FormUserGroupEdit'
import { FormMutasiMasukEdit } from '../../presentation/pages/form/form-mutasi-masuk/FormMutasiMasukEdit'
import { LaporanAkhirPajakPage } from '../../presentation/pages/menus/LaporanAkhirPajakPage'
import { LaporanDataKepemilikanPage } from '../../presentation/pages/menus/LaporanDataKepemilikanPage'
import { LaporanDataTunggakanPage } from '../../presentation/pages/menus/LaporanDataTunggakanPage'
import { LaporanKendaraanBaruPage } from '../../presentation/pages/menus/LaporanKendaraanBaruPage'
import { LaporanMutasiKeluarPage } from '../../presentation/pages/menus/LaporanMutasiKeluarPage'
import { LaporanBlokirKendaraanPage } from '../../presentation/pages/menus/LaporanBlokirKendaraanPage'
import { LaporanMutasiMasukPage } from '../../presentation/pages/menus/LaporanMutasiMasukPage'
import { FormPendataan } from '../../presentation/pages/form/form-pendataan/FormPendataan'
import { FormPenetapan } from '../../presentation/pages/form/form-penetapan/FormPenetapan'
import { FormKetetapanEdit } from '../../presentation/pages/form/form-ketetapan/FormKetetapanEdit'
import { FormPembayaran } from '../../presentation/pages/form/form-pembayaran/FormPembayaran'
import { FormCetakBukti } from '../../presentation/pages/form/form-pembayaran/formCetakBuktiBayar'
import { FormSetoranPajakTambah } from '../../presentation/pages/form/form-setoran-pajak/FormSetoranPajakTambah'
import { DetailSetoranPajak } from '../../presentation/pages/form/form-setoran-pajak/DetailSetoranPajak'
import { FormSetoranPajakTambahDetail } from '../../presentation/pages/form/form-setoran-pajak/FormSetoranPajakTambahDetail'
import { FormSetoranPajakEdit } from '../../presentation/pages/form/form-setoran-pajak/FormSetoranPajakEdit'
import { FormCetakSetoranPajak } from '../../presentation/pages/form/form-setoran-pajak/FormCetakSetoranPajak'

const resolveMenuElement = (menu: MenuConfig): ReactNode => {
  const guarded = (element: ReactNode) => (
    <RequireMenuAccess>{element}</RequireMenuAccess>
  )

  switch (menu.id) {
    case 'dashboard':
      return guarded(<DashboardPage />)
    case 'setup-bendahara':
      return guarded(<SetupBendaharaPage />)
    case 'setup-umum':
      return guarded(<SetupUmumPage />)
    case 'setup-bank':
      return guarded(<SetupBankPage />)
    case 'setup-jenis-kendaraan':
      return guarded(<SetupJenisKendaraanPage />)
    case 'setup-merk':
      return guarded(<SetupMerkPage />)
    case 'setup-model':
      return guarded(<SetupModelPage />)
    case 'setup-kiosk':
      return guarded(<SetupKioskPage />)
    case 'setup-running-text':
      return guarded(<SetupRunningTextPage />)
    case 'setup-hari-libur':
      return guarded(<SetupHariLiburPage />)
    case 'setup-wilayah':
      return guarded(<SetupWilayahPage />)
    case 'setup-target-apbd':
      return guarded(<SetupTargetApbdPage />)
    case 'setup-jenis-tarif':
      return guarded(<SetupJenisTarifPage />)
    case 'setup-daftar-tarif':
      return guarded(<SetupDaftarTarifPage />)
    case 'user-daftar-menu':
      return guarded(<UserDaftarMenu />)
    case 'user-group':
      return guarded(<UserGroup />)
    case 'user-hak-akses':
      return guarded(<UserHakAkses />)
    case 'user-aplikasi':
      return guarded(<UserAplikasi />)
    case 'kendaraan-master':
      return guarded(<KendaraanMasterPage />)
    case 'kendaraan-master-tambah':
      return <FormMasterKendaraan />
    case 'kendaraan-master-edit':
      return <FormMasterKendaraanEdit />
    case 'kendaraan-history':
      return guarded(<KendaraanHistoryPage />)
    case 'kendaraan-blokir':
      return guarded(<KendaraanBlokirPage />)
    case 'kendaraan-blokir-edit':
      return <FormBlokirKendaraanEdit />
    case 'kendaraan-hapus':
      return guarded(<KendaraanHapusPage />)
    case 'kendaraan-hapus-edit':
      return <FormHapusKendaraanEdit />
    case 'kendaraan-nopol':
      return guarded(<KendaraanNopolPage />)
    case 'kendaraan-nopol-edit':
      return <FormMasterKendaraanNopol />
    case 'kendaraan-mutasi-masuk':
      return guarded(<KendaraanMutasiMasukPage />)
    case 'kendaraan-mutasi-keluar':
      return guarded(<KendaraanMutasiKeluarPage />)
    case 'kendaraan-pengesahan':
      return guarded(<KendaraanPengesahanPage />)
    case 'kendaraan-migrasi':
      return guarded(<KendaraanMigrasiPage />)
    case 'transaksi-pendataan':
      return guarded(<TransaksiPendataanPage />)
    case 'transaksi-penetapan':
      return guarded(<TransaksiPenetapanPage />)
    case 'transaksi-ketetapan':
      return guarded(<TransaksiKetetapanPage />)
    case 'transaksi-ketetapan-edit':
      return guarded(<FormKetetapanEdit />)
    case 'transaksi-pembayaran':
      return guarded(<TransaksiPembayaranPage />)
    case 'transaksi-penagihan':
      return guarded(<TransaksiPenagihanPage />)
    case 'transaksi-hitung':
      return guarded(<TransaksiHitungPage />)
    case 'transaksi-pengajuan':
      return guarded(<TransaksiPengajuanPage />)
    case 'transaksi-surat-tagihan':
      return guarded(<TransaksiSuratTagihanPage />)
    case 'transaksi-rekap':
      return guarded(<TransaksiRekapPage />)
    case 'transaksi-hapus':
      return guarded(<TransaksiHapusPage />)
    case 'setoran-pajak':
      return guarded(<SetoranPajakPage />)
    case 'setoran-rekap':
      return guarded(<SetoranRekapPage />)
    case 'setoran-bpp':
      return guarded(<SetoranBppPage />)
    case 'setoran-realisasi':
      return guarded(<SetoranRealisasiPage />)
    case 'setoran-alat-berat':
      return guarded(<SetoranAlatBeratPage />)
    case 'laporan-induk':
      return guarded(<LaporanIndukPage />)
    case 'laporan-buku-wp':
      return guarded(<LaporanBukuWpPage />)
    case 'laporan-skp':
      return guarded(<LaporanSkpPage />)
    case 'laporan-rekapitulasi':
      return guarded(<LaporanRekapitulasiPage />)
    case 'laporan-tunggakan':
      return guarded(<LaporanTunggakanPage />)
    case 'laporan-data-kepemilikan':
      return guarded(<LaporanDataKepemilikanPage />)
    case 'laporan-kendaraan-baru':
      return guarded(<LaporanKendaraanBaruPage />)
    case 'laporan-mutasi-keluar':
      return guarded(<LaporanMutasiKeluarPage />)
    case 'laporan-data-tunggakan':
      return guarded(<LaporanDataTunggakanPage />)
    case 'sample-laporan':
      return guarded(<LaporanAkhirPajakPage />)
    case 'laporan-mutasi-masuk':
      return guarded(<LaporanMutasiMasukPage />)
    case 'laporan-data-mutasi-masuk':
      return guarded(<LaporanMutasiMasukPage />)
    case 'laporan-blokir-kendaraan':
      return guarded(<LaporanBlokirKendaraanPage />)
    case 'laporan-data-blokir-kendaraan':
      return guarded(<LaporanBlokirKendaraanPage />)
    case 'setup-skpd':
      return guarded(<SetupSkpdPage />)
    case 'setup-pegawai':
      return guarded(<SetupPegawaiPage />)
    default:
      return (
        guarded(<DynamicModulePage title={menu.label} moduleId={menu.id ?? menu.label} />)
      )
  }
}

const buildMenuRouteElements = (menus: MenuConfig[]) => {
  const elements: Record<string, ReactNode> = {}
  const walk = (menu: MenuConfig) => {
    if (!menu.children || menu.children.length === 0) {
      elements[menu.route] = resolveMenuElement(menu)
      return
    }
    menu.children.forEach(walk)
  }

  menus.forEach(walk)
  return elements
}

const menuRouteElements = buildMenuRouteElements(menuConfig)

export const appRouter = createBrowserRouter([
  {
    path: '/',
    hydrateFallbackElement: <div />,
    element: (
      <RedirectIfAuthenticated>
        <LandingLayout />
      </RedirectIfAuthenticated>
    ),
    children: [
      { index: true, element: <LandingPage /> },
      { path: 'login', element: <LoginPage /> },
    ],
  },
  {
    path: '/',
    hydrateFallbackElement: <div />,
    element: (
      <RequireAuth>
        <MainLayout />
      </RequireAuth>
    ),
    children: [
      ...mapMenuToRoutes(menuConfig, menuRouteElements),
      {
        path: 'manajemen-user/daftar-menu/tambah',
        element: (
          <RequireMenuAccess>
            <FormUserDaftarMenu />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'manajemen-user/daftar-menu/edit/:roleid',
        element: (
          <RequireMenuAccess>
            <FormUserDaftarMenuEdit />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'manajemen-user/daftar-user/tambah',
        element: (
          <RequireMenuAccess>
            <FormUserAplikasi />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'manajemen-user/daftar-user/edit/:userid',
        element: (
          <RequireMenuAccess>
            <FormUserAplikasiEdit />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'manajemen-user/group-user/tambah',
        element: (
          <RequireMenuAccess>
            <FormUserGroup />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'manajemen-user/group-user/edit/:kdgroup',
        element: (
          <RequireMenuAccess>
            <FormUserGroupEdit />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'kendaraan/kendaraan-mutasi-keluar/:idwp',
        element: (
          <RequireMenuAccess>
            <FormMutasiKeluarEdit />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'kendaraan/kendaraan-mutasi-keluar-kepolisian/:idwp',
        element: (
          <RequireMenuAccess>
            <FormMutasiKeluarKepolisian />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'kendaraan/kendaraan-mutasi-masuk/tambah',
        element: (
          <RequireMenuAccess>
            <FormMutasiMasukLuarProv />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'kendaraan/kendaraan-mutasi-masuk/tambah-entry-manual',
        element: (
          <RequireMenuAccess>
            <FormMutasiMasukEntryManual />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'kendaraan/kendaraan-mutasi-masuk/tambah-dalam-prov',
        element: (
          <RequireMenuAccess>
            <FormMutasiMasukPencarianDataDalamProv />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'kendaraan/kendaraan-mutasi-masuk/tambah-dalam-prov/edit',
        element: (
          <RequireMenuAccess>
            <FormMutasiMasukDalamProv />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'kendaraan/kendaraan-mutasi-masuk/edit/:idwp',
        element: (
          <RequireMenuAccess>
            <FormMutasiMasukEdit />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'transaksi/transaksi-pendataan/proses/:idwp',
        element: (
          <RequireMenuAccess>
            <FormPendataan />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'transaksi/transaksi-penetapan/proses',
        element: (
          <RequireMenuAccess>
            <FormPenetapan />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'transaksi/transaksi-pembayaran/proses/:idpenetapan',
        element: (
          <RequireMenuAccess>
            <FormPembayaran />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'transaksi/transaksi-pembayaran/cetak-bukti-bayar/:idpenetapan',
        element: (
          <RequireMenuAccess>
            <FormCetakBukti />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/akhir-pajak',
        element: (
          <RequireMenuAccess>
            <LaporanAkhirPajakPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/data-kepemilikan',
        element: (
          <RequireMenuAccess>
            <LaporanDataKepemilikanPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/kendaraan-baru',
        element: (
          <RequireMenuAccess>
            <LaporanKendaraanBaruPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/mutasi-keluar',
        element: (
          <RequireMenuAccess>
            <LaporanMutasiKeluarPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/data-tunggakan',
        element: (
          <RequireMenuAccess>
            <LaporanDataTunggakanPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/data-mutasi-masuk',
        element: (
          <RequireMenuAccess>
            <LaporanMutasiMasukPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/mutasi-masuk',
        element: (
          <RequireMenuAccess>
            <LaporanMutasiMasukPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/blokir-kendaraan',
        element: (
          <RequireMenuAccess>
            <LaporanBlokirKendaraanPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/data-blokir-kendaraan',
        element: (
          <RequireMenuAccess>
            <LaporanBlokirKendaraanPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'laporan/laporan-induk/data-blokir',
        element: (
          <RequireMenuAccess>
            <LaporanBlokirKendaraanPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'menu/placeholder/:key',
        element: (
          <RequireMenuAccess>
            <MenuPlaceholderPage />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'form-setoran-pajak-tambah',
        element: (
          <RequireMenuAccess>
            <FormSetoranPajakTambah />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'detail-setoran-pajak/:idsts',
        element: (
          <RequireMenuAccess>
            <DetailSetoranPajak />
          </RequireMenuAccess>
        ),
      },
      {
        path: 'form-setoran-pajak-tambah-detail/:idsts',
        element: (
          <RequireMenuAccess>
            <FormSetoranPajakTambahDetail />
          </RequireMenuAccess>
        )
      },
      {
        path: 'form-setoran-pajak-edit/:idsts',
        element: (
          <RequireMenuAccess>
            <FormSetoranPajakEdit />
          </RequireMenuAccess>
        )
      },
      {
        path: 'form-cetak-setoran-pajak/:idsts',
        element: (
          <RequireMenuAccess>
            <FormCetakSetoranPajak />
          </RequireMenuAccess>
        )
      },
      {
        path: '*',
        element: <FeatureNotReadyPage />,
      },
    ],
  },
])

