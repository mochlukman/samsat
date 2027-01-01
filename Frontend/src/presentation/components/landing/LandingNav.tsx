import { Moon, Sun } from 'lucide-react'
import { APP_LOGO, REGION_NAME } from '../../../shared/config/env'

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
    <nav aria-label="Layanan publik" className="public-nav sticky top-0 w-full z-30 border-b border-slate-200 dark:border-slate-700">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-white p-1.5 rounded-lg">
            <img src={APP_LOGO} alt="e-SAMSAT Logo" className="w-6 h-6" />
          </div>
          <span className="font-bold text-sm sm:text-lg tracking-tight">
            e-SAMSAT.35{' '}
            <span className="block lg:inline text-blue-600 font-semibold text-xs lg:ml-1">
              {REGION_NAME}
            </span>
          </span>
        </div>

        <div className="hidden md:flex items-center gap-7 text-sm font-semibold text-gray-500">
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

        <div className="flex items-center gap-2 sm:gap-4">
          <button
            onClick={onToggleTheme}
            aria-label={isDarkMode ? 'Gunakan tema terang' : 'Gunakan tema gelap'}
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
            className="bg-blue-700 hover:bg-blue-800 text-white px-3 sm:px-5 py-2 rounded-xl text-sm font-bold"
          >
            Masuk
          </button>
        </div>
      </div>
    </nav>
  )
}
