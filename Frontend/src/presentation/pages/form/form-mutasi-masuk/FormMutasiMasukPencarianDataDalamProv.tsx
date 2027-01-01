import { useMemo, useState } from 'react'
import { ChevronLeft, Edit, Search } from 'lucide-react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'
import type { ApiError } from '../../../../Api/http'
import { masterWpApi, type MasterWp } from '../../../../Api/masterwp'
import { formatNopol } from '../../../../Api/masterwpDummy'
import { getErrorMessage } from '../../../../shared/helpers'
import { SectionCard } from '../../../../shared/ui'

const normalizeError = (error: unknown) => {
  if (typeof error === 'object' && error !== null) {
    const apiError = error as Partial<ApiError>
    if (typeof apiError.message === 'string' && apiError.message.trim() !== '') return apiError.message
    if (typeof apiError.status === 'number') return `Request gagal (${apiError.status})`
  }
  return getErrorMessage(error) || 'Terjadi kesalahan.'
}

export const FormMutasiMasukPencarianDataDalamProv = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()

  const [nopol, setNopol] = useState('')
  const [items, setItems] = useState<MasterWp[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const inputClass = isDarkMode
    ? 'w-full px-4 py-2 rounded-md text-sm border bg-slate-900 border-slate-700 text-white focus:ring-2 focus:ring-blue-500 outline-none'
    : 'w-full px-4 py-2 rounded-md text-sm border bg-white border-gray-300 focus:ring-2 focus:ring-blue-500 outline-none'

  const labelClass = `block text-xs font-bold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`

  const handleSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = nopol.trim().toUpperCase()
    if (!query) return

    setIsSearching(true)
    setErrorMessage(null)
    setItems([])
    try {
      const result = await masterWpApi.mutasiMasuk({ objekbadanno: query })
      const next = result.items ?? []
      if (next.length === 0) {
        setErrorMessage('Data kendaraan tidak ditemukan.')
        return
      }
      setItems(next)
    } catch (e) {
      setErrorMessage(normalizeError(e))
    } finally {
      setIsSearching(false)
    }
  }

  const columns = useMemo(
    () => [
      { key: 'nopol', label: 'No. Polisi' },
      { key: 'pemilik', label: 'Pemilik' },
      { key: 'alamat', label: 'Alamat' },
      { key: 'wilayah', label: 'Wilayah' },
      { key: 'jenis', label: 'Jenis Kendaraan' },
    ],
    [],
  )

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/kendaraan/kendaraan-mutasi-masuk')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold transition-colors ${
            isDarkMode ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <ChevronLeft size={18} />
          Kembali
        </button>
        <div className="text-right">
          <div className={`text-base font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
            Mutasi masuk dalam provinsi
          </div>
          <div className="text-sm text-slate-500">Cari kendaraan berdasarkan nomor polisi.</div>
        </div>
      </div>

      <SectionCard
        title="Pencarian Data"
        subtitle="Ketik nomor polisi lalu klik Cari"
        isDarkMode={isDarkMode}
      >
        <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
          <div>
            <label className={labelClass} htmlFor="mutasi-plate">Nomor polisi</label>
            <div className="relative">
              <Search
                size={18}
                className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}
              />
              <input
                id="mutasi-plate"
                value={nopol}
                onChange={(e) => setNopol(e.target.value)}
                className={`${inputClass} pl-10`}
                placeholder="Contoh: DG2324QX"
                autoComplete="off"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className={`px-5 py-2 rounded-md font-bold text-sm transition-colors ${
              isSearching
                ? 'bg-gray-200 text-gray-500'
                : isDarkMode
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isSearching ? 'Mencari...' : 'Cari'}
          </button>
        </form>

        {errorMessage ? (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
            <div className="text-sm font-bold text-rose-700">Gagal</div>
            <div className="mt-1 text-xs text-rose-600">{errorMessage}</div>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Hasil Pencarian"
        subtitle={items.length ? `Ditemukan ${items.length} data` : 'Belum ada data'}
        noPadding
        isDarkMode={isDarkMode}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={isDarkMode ? 'bg-slate-800' : 'bg-gray-50'}>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-6 py-4 text-left text-xs font-bold uppercase tracking-wider ${
                      isDarkMode ? 'text-slate-300' : 'text-gray-600'
                    }`}
                  >
                    {col.label}
                  </th>
                ))}
                <th
                  className={`px-6 py-4 text-right text-xs font-bold uppercase tracking-wider ${
                    isDarkMode ? 'text-slate-300' : 'text-gray-600'
                  }`}
                >
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className={isDarkMode ? 'divide-y divide-slate-700' : 'divide-y divide-gray-200'}>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-6 py-8 text-center text-sm text-gray-500">
                    {isSearching ? 'Memuat data...' : 'Belum ada hasil.'}
                  </td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr key={String(item.idwp ?? index)} className={isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-gray-50'}>
                    <td className={`px-6 py-4 font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                      {formatNopol(item)}
                    </td>
                    <td className={`px-6 py-4 ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                      {item.namapemilik || '-'}
                    </td>
                    <td className={`px-6 py-4 ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                      {item.alamat || '-'}
                    </td>
                    <td className={`px-6 py-4 ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                      {item.nmkabkota || '-'}
                    </td>
                    <td className={`px-6 py-4 ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                      {item.jnskendid || '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-bold transition-colors ${
                          isDarkMode ? 'bg-amber-500/10 text-amber-300 hover:bg-amber-500/20' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                        }`}
                        onClick={() =>
                          navigate('/kendaraan/kendaraan-mutasi-masuk/tambah-dalam-prov/edit', {
                            state: { masterWp: item },
                          })
                        }
                        title="Edit / Input nopol baru"
                      >
                        <Edit size={16} />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  )
}
