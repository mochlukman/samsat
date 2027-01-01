import { Moon, Sun } from 'lucide-react'
import esamsatLogo from '../../../assets/esamsat-logo.png'

type LandingNavProps = {
  isDarkMode: boolean
  onToggleTheme: () => void
  onLogin: () => void
}

export const LandingNav = ({
  isDarkMode,
  onToggleTheme,
  onLogin,
}: LandingNavProps) => {
  return (
    <nav
      className={`fixed top-0 w-full z-50 ${
        isDarkMode
          ? 'bg-slate-900/90 border-slate-800'
          : 'bg-white/90 border-slate-200'
      } border-b backdrop-blur-sm shadow-sm transition-all duration-300`}
    >
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-white p-1.5 rounded-lg">
            <img src={esamsatLogo} alt="e-SAMSAT Logo" className="w-6 h-6" />
          </div>
          <span className="font-bold text-lg tracking-tight">
            e-SAMSAT.35{' '}
            <span className="text-blue-600 font-extrabold text-xs ml-1">
              Maluku Utara
            </span>
          </span>
        </div>

        <div className="hidden md:flex items-center gap-8 text-xs font-bold uppercase tracking-wider text-gray-500">
          <a href="#hero" className="hover:text-blue-600 transition-colors">
            Layanan
          </a>
          <a href="#data" className="hover:text-blue-600 transition-colors">
            Data Publik
          </a>
          <a href="#footer" className="hover:text-blue-600 transition-colors">
            Panduan
          </a>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={onToggleTheme}
            className={`p-2 rounded-full border ${
              isDarkMode
                ? 'border-slate-700 text-yellow-400 hover:bg-slate-800'
                : 'border-gray-200 text-gray-600 hover:bg-gray-100'
            } transition-colors`}
          >
            {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            onClick={onLogin}
            className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2 rounded-md text-sm font-bold transition-colors shadow-sm cursor-pointer"
          >
            Masuk
          </button>
        </div>
      </div>
    </nav>
  )
}
