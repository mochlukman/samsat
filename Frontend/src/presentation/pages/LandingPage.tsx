import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ServiceDialog } from '../../shared/ui/ServiceDialog'
import { masterWpApi, type PublicVehicle } from '../../Api/masterwp'
import { useThemeMode } from '../../shared/hooks/useThemeMode'
import {
  LandingDataSection,
  LandingPanduan,
  LandingFeatureSection,
  LandingFooter,
  LandingHero,
  LandingNav,
  VehicleInfoModal,
} from '../components'

type InfoItem = {
  label: string
  value: string
  valueClass?: string
}

const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 2,
})
const rupiah = (value?: number | null) => value == null ? '–' : currency.format(value)
const dateLabel = (value?: string | null) => value
  ? new Date(value.slice(0, 10) + 'T00:00:00').toLocaleDateString('id-ID', {
      day: 'numeric', month: 'long', year: 'numeric',
    })
  : '–'

export const LandingPage = () => {
  const navigate = useNavigate()
  const { isDarkMode, toggleTheme } = useThemeMode()
  const [nopol, setNopol] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const [showNotFound, setShowNotFound] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [infoTimestamp, setInfoTimestamp] = useState<Date | null>(null)
  const [vehicleData, setVehicleData] = useState<PublicVehicle | null>(null)

  const handleSearch = async () => {
    const trimmed = nopol.trim()
    if (!trimmed) {
      setSearchError('Nomor polisi wajib diisi.')
      return
    }

    if (!/^[a-z]{1,2}[0-9]{1,4}[a-z]{0,3}$/i.test(trimmed.replace(/ /g, '')) || trimmed.length > 16) {
      setSearchError('Masukkan nomor polisi lengkap, misalnya DG 1234 AB.')
      return
    }
    setSearchError('')
    setShowInfo(false)
    setShowNotFound(false)
    setIsSearching(true)

    try {
      const queryNopol = trimmed.toUpperCase()
      const fetched = await masterWpApi.getByObjekbadannoPublic(queryNopol)
      if (!fetched) {
        setVehicleData(null)
        setShowNotFound(true)
        return
      }

      setVehicleData(fetched)
      setNopol(queryNopol)
      setInfoTimestamp(new Date())
      setShowInfo(true)
    } catch {
      setVehicleData(null)
      setSearchError('Gagal mengambil data. Silakan coba lagi.')
    } finally {
      setIsSearching(false)
    }
  }

  const handleCloseInfo = () => setShowInfo(false)
  const handleCloseNotFound = () => setShowNotFound(false)

  const bill = vehicleData?.tagihan
  const infoLeft: InfoItem[] = useMemo(() => {
    const toText = (value: string | number | null | undefined, fallback = '-') => {
      if (typeof value === 'number' && Number.isFinite(value)) return String(value)
      if (typeof value === 'string' && value.trim()) return value
      return fallback
    }

    const merekTipe = [vehicleData?.merk, vehicleData?.tipe]
      .filter((value) => typeof value === 'string' && value.trim())
      .join(' / ')
    const bbmCylinder = [
      toText(vehicleData?.bbm, ''),
      vehicleData?.cylinder ? `${toText(vehicleData?.cylinder)} CC` : '',
    ]
      .filter(Boolean)
      .join(' / ')

    return [
      { label: 'Nopol', value: toText(vehicleData?.objekbadanno) },
      { label: 'Merek / Type', value: merekTipe || '-' },
      { label: 'Warna Kendaraan', value: toText(vehicleData?.warna) },
      { label: 'Bhn Bakar / Cylinder', value: bbmCylinder || '-' },
      { label: 'Nilai jual', value: rupiah(bill?.nilai_jual) },
      { label: 'Pokok PKB', value: rupiah(bill?.pokok_pkb) },
      { label: 'Denda PKB', value: rupiah(bill?.denda_pkb) },
      ...(bill && (bill.pokok_bbnkb || bill.denda_bbnkb) ? [
        { label: 'Pokok BBNKB', value: rupiah(bill.pokok_bbnkb) },
        { label: 'Denda BBNKB', value: rupiah(bill.denda_bbnkb) },
      ] : []),
      { label: 'PNBP cetak STNK', value: rupiah(bill?.pnbp_stnk) },
      { label: 'PNBP plat (TNKB)', value: rupiah(bill?.pnbp_tnkb) },
      ...(bill?.pnbp_lain ? [{ label: 'PNBP lainnya', value: rupiah(bill.pnbp_lain) }] : []),
    ]
  }, [bill, vehicleData])

  const infoRight: InfoItem[] = useMemo(() => {
    const toText = (value: string | number | null | undefined, fallback = '-') => {
      if (typeof value === 'number' && Number.isFinite(value)) return String(value)
      if (typeof value === 'string' && value.trim()) return value
      return fallback
    }

    const modelPembuatan = [
      toText(vehicleData?.jnskendid, ''),
      vehicleData?.tahunbuat ? `Tahun: ${toText(vehicleData?.tahunbuat)}` : '',
    ]
      .filter(Boolean)
      .join(' ')

    return [
      { label: 'Model / Pembuatan', value: modelPembuatan || '-' },
      { label: 'Warna TNKB', value: toText(vehicleData?.kdplat) },
      { label: 'Masa berlaku STNK', value: dateLabel(vehicleData?.sdstnk) },
      { label: 'Jatuh tempo pajak', value: dateLabel(bill?.jatuh_tempo) },
      { label: 'SWDKLLJ', value: rupiah(bill?.pokok_swdkllj) },
      { label: 'Denda SWDKLLJ', value: rupiah(bill?.denda_swdkllj) },
      ...(bill?.lainnya ? [{ label: 'Komponen lain', value: rupiah(bill.lainnya) }] : []),
      {
        label: 'Status pembayaran',
        value: bill?.status ?? 'Belum ada data tagihan',
        valueClass: bill?.status === 'Lunas' ? 'font-bold !text-emerald-600' : 'font-bold',
      },
      {
        label: bill?.status === 'Lunas' ? 'Total penetapan terakhir' : 'Total tagihan',
        value: rupiah(bill?.total),
      },
      {
        label: 'Sisa yang harus dibayar',
        value: rupiah(bill?.sisa_tagihan),
        valueClass: 'font-bold',
      },
    ]
  }, [bill, vehicleData])

  return (
    <div
      className={`min-h-screen font-sans ${
        isDarkMode ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-900'
      } font-sans transition-colors duration-300`}
    >
      <LandingNav
        isDarkMode={isDarkMode}
        onToggleTheme={toggleTheme}
        onLogin={() => navigate('/login')}
      />
      <main>
      <LandingHero
        nopol={nopol}
        searchError={searchError}
        isSearching={isSearching}
        onSearch={handleSearch}
        onNopolChange={setNopol}
      />
      <LandingFeatureSection isDarkMode={isDarkMode} />
      <LandingDataSection isDarkMode={isDarkMode} />
      <LandingPanduan isDarkMode={isDarkMode} />
      </main>
      <LandingFooter isDarkMode={isDarkMode} />

      {showInfo ? (
        <VehicleInfoModal
          isDarkMode={isDarkMode}
          infoTimestamp={infoTimestamp}
          infoLeft={infoLeft}
          infoRight={infoRight}
          onClose={handleCloseInfo}
        />
      ) : null}

      {showNotFound ? (
        <ServiceDialog title="Data kendaraan tidak ditemukan" onClose={handleCloseNotFound}>
          <div
            className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-6 ${
              isDarkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
            }`}
          >
            <button
              onClick={handleCloseNotFound}
              className={`absolute right-4 top-4 p-2 rounded-full border ${
                isDarkMode
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-gray-200 text-gray-500 hover:bg-gray-100'
              }`}
              aria-label="Tutup notifikasi"
            >
              ✕
            </button>
            <div className="pt-12 text-center">
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                Data Kendaraan Tidak Ditemukan
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Pastikan nomor polisi sudah benar dan coba lagi.
              </p>
              <button
                onClick={handleCloseNotFound}
                className="mt-6 px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </ServiceDialog>
      ) : null}
    </div>
  )
}
