import { Search, Truck, X } from 'lucide-react'
import { useInfoPemdaValue } from '../../../shared/hooks/useInfoPemdaValue'

type LandingHeroProps = {
  isDarkMode: boolean
  showSearch: boolean
  nopol: string
  searchError: string
  isSearching: boolean
  onShowSearch: () => void
  onHideSearch: () => void
  onSearch: () => void
  onNopolChange: (value: string) => void
}

export const LandingHero = ({
  isDarkMode,
  showSearch,
  nopol,
  searchError,
  isSearching,
  onShowSearch,
  onHideSearch,
  onSearch,
  onNopolChange,
}: LandingHeroProps) => {
  const pemdaName = useInfoPemdaValue('nama_pemda', 'Provinsi Maluku Utara')

  return (
    <header
      id="hero"
      className={`pt-40 pb-28 px-6 text-center ${
        isDarkMode ? 'bg-slate-900' : 'bg-white'
      } transition-colors duration-300`}
    >
      <div className="max-w-4xl mx-auto relative z-10">
        <span className="inline-block py-1.5 px-4 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black uppercase tracking-widest mb-8 border border-blue-100">
          SISTEM ADMINISTRASI MANUNGGAL SATU ATAP
        </span>
        <h1 className={`text-4xl md:text-6xl font-extrabold mb-8 leading-tight text-slate-800 tracking-tight ${isDarkMode ? 'text-white' : ''}`}>
          Digitalisasi Layanan Pajak <br />
          <span className="text-blue-600">{pemdaName}</span>
        </h1>
        <p
          className={`text-lg mb-12 max-w-2xl mx-auto leading-relaxed ${
            isDarkMode ? 'text-slate-300' : 'text-gray-500'
          }`}
        >
          Portal terintegrasi pengelolaan data kendaraan bermotor, penetapan
          pajak, dan pelaporan realisasi pendapatan daerah secara real-time.
        </p>

        <div className="flex justify-center min-h-[64px]">
          {!showSearch ? (
            <button
              onClick={onShowSearch}
              className="group px-12 py-5 bg-blue-600 text-white rounded-2xl font-black text-lg shadow-2xl shadow-blue-600/30 hover:bg-blue-700 hover:-translate-y-1 transition-all duration-300 active:scale-95 flex items-center gap-4 mx-auto"
            >
              <Search size={24} className="group-hover:scale-110 transition-transform" />
              Cek Pajak Kendaraan
            </button>
          ) : (
            <div className="relative flex flex-col sm:flex-row items-center gap-2 animate-in fade-in zoom-in duration-300">
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Truck className="text-gray-400" size={18} />
                </div>
                <input
                  type="text"
                  value={nopol}
                  onChange={(event) => onNopolChange(event.target.value)}
                  placeholder="NOMOR POLISI (Ex: L 1234 AB)"
                  className={`pl-11 pr-4 py-3 w-64 sm:w-80 rounded-xl border-2 outline-none font-bold uppercase tracking-wider transition-all text-sm ${
                    isDarkMode
                      ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-500'
                  }`}
                  autoFocus
                />
              </div>
              <button
                onClick={onSearch}
                className={`px-6 py-3 rounded-xl font-bold text-sm transition-colors shadow-md w-full sm:w-auto ${
                  isSearching
                    ? 'bg-blue-400 text-white cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
                disabled={isSearching}
              >
                {isSearching ? 'Mencari...' : 'Cari'}
              </button>
              <button
                onClick={onHideSearch}
                className={`p-3 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-500 transition-colors border ${
                  isDarkMode ? 'border-slate-700' : 'border-gray-200'
                }`}
              >
                <X size={18} />
              </button>
              {searchError ? (
                <div className="text-xs font-semibold text-red-500 sm:absolute sm:translate-y-10">
                  {searchError}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-3xl"></div>
      </div>
    </header>
  )
}
