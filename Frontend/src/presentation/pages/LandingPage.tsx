import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { masterWpApi, type MasterWp } from '../../Api/masterwp'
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

const maskNIK = (nik: string | null | undefined, visibleDigits = 4): string => {
  if (!nik || typeof nik !== 'string') return '-'
  if (nik.length <= visibleDigits) return nik
  const masked = '*'.repeat(nik.length - visibleDigits) + nik.slice(-visibleDigits)
  return masked
}

export const LandingPage = () => {
  const navigate = useNavigate()
  const { isDarkMode, toggleTheme } = useThemeMode()
  const [showSearch, setShowSearch] = useState(false)
  const [nopol, setNopol] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const [showNotFound, setShowNotFound] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [infoTimestamp, setInfoTimestamp] = useState<Date | null>(null)
  const [vehicleData, setVehicleData] = useState<MasterWp | null>(null)

  const handleSearch = async () => {
    const trimmed = nopol.trim()
    if (!trimmed) {
      setSearchError('Nomor polisi wajib diisi.')
      return
    }

    setSearchError('')
    setShowInfo(false)
    setShowNotFound(false)
    setIsSearching(true)

    try {
      const queryNopol = trimmed.toUpperCase()
      const fetched = await masterWpApi.getByObjekbadannoPublic(queryNopol, { is_match: true })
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

  const infoLeft: InfoItem[] = useMemo(() => {
    const toText = (value: string | number | null | undefined, fallback = '-') => {
      if (typeof value === 'number' && Number.isFinite(value)) return String(value)
      if (typeof value === 'string' && value.trim()) return value
      return fallback
    }

    const noRangkaMesin = [vehicleData?.norangka, vehicleData?.nomesin]
      .filter((value) => typeof value === 'string' && value.trim())
      .join(' / ')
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
      { label: 'Nama', value: toText(vehicleData?.namabadan) },
      { label: 'Alamat', value: toText(vehicleData?.alamat) },
      { label: 'No. Rangka / Mesin', value: noRangkaMesin || '-' },
      { label: 'Merek / Type', value: merekTipe || '-' },
      { label: 'Warna Kendaraan', value: toText(vehicleData?.warna) },
      { label: 'Bhn Bakar / Cylinder', value: bbmCylinder || '-' },
      { label: 'Nilai Jual', value: '-' },
      { label: 'PKB Pokok(*)', value: '-' },
      { label: 'PKB Denda*)', value: '-', valueClass: 'text-red-500' },
      { label: 'PNBP Cetak STNK', value: '-' },
      { label: 'PNBP NRKB pilihan', value: '-' },
      {
        label: 'STATUS',
        value: toText(vehicleData?.status),
        valueClass: 'text-red-500 font-bold',
      },
    ]
  }, [nopol, vehicleData])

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
      { label: 'Kendaraan ke', value: toText(vehicleData?.kendke) },
      { label: 'NIK', value: maskNIK(vehicleData?.nik) },
      { label: 'No BPKB', value: toText(vehicleData?.nobpkb) },
      { label: 'Model / Pembuatan', value: modelPembuatan || '-' },
      { label: 'Warna TNKB', value: toText(vehicleData?.kdplat) },
      { label: 'Masa Berlaku STNK', value: toText(vehicleData?.sdstnk || vehicleData?.tglstnk) },
      {
        label: 'Jatuh Tempo Pajak',
        value: toText(vehicleData?.tglsah),
        valueClass: 'text-red-500',
      },
      { label: 'SWDKLLJ*)', value: '-' },
      { label: 'SWDKLLJ Denda*)', value: '-' },
      { label: 'PNBP Plat(TNKB)', value: '-' },
      { label: 'TOTAL', value: '-', valueClass: 'font-bold' },
    ]
  }, [vehicleData])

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
      <LandingHero
        isDarkMode={isDarkMode}
        showSearch={showSearch}
        nopol={nopol}
        searchError={searchError}
        isSearching={isSearching}
        onShowSearch={() => setShowSearch(true)}
        onHideSearch={() => setShowSearch(false)}
        onSearch={handleSearch}
        onNopolChange={(value) => setNopol(value.toUpperCase())}
      />
      <LandingFeatureSection isDarkMode={isDarkMode} />
      <LandingDataSection isDarkMode={isDarkMode} />
      <LandingPanduan isDarkMode={isDarkMode} />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-10 bg-black/40 backdrop-blur-sm">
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
            <div className="text-center">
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
        </div>
      ) : null}
    </div>
  )
}
