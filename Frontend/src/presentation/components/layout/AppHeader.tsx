import { Bell, Menu, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { appUserMe, getStoredAuth } from '../../../Api/appuser'

export type AppHeaderProps = {
  sidebarOpen: boolean
  isDarkMode: boolean
  onToggleSidebar: () => void
  onToggleTheme: () => void
  organizationLabel?: string
}

export const AppHeader = ({
  sidebarOpen,
  isDarkMode,
  onToggleSidebar,
  onToggleTheme,
  organizationLabel = 'UPT -',
}: AppHeaderProps) => {
  const [resolvedOrganizationLabel, setResolvedOrganizationLabel] = useState(organizationLabel)

  useEffect(() => {
    setResolvedOrganizationLabel(organizationLabel)
  }, [organizationLabel])

  useEffect(() => {
    const auth = getStoredAuth()
    if (!auth) return

    const controller = new AbortController()
    const loadMe = async () => {
      try {
        const me = await appUserMe({
          token: auth.token,
          tokenType: auth.tokenType,
          signal: controller.signal,
        })
        if (typeof me.nmkabkota === 'string' && me.nmkabkota.trim() !== '') {
          setResolvedOrganizationLabel(me.nmkabkota)
        }
      } catch {
        // ignore
      }
    }

    void loadMe()
    return () => controller.abort()
  }, [])

  return (
    <header
      className={`h-16 border-b px-6 flex items-center justify-between z-10 ${
        isDarkMode
          ? 'bg-slate-800 border-slate-700'
          : 'bg-white border-gray-200 shadow-sm'
      }`}
    >
      <div className="flex items-center gap-4">
        <button
          id="sidebar-trigger"
          aria-controls="sidebar"
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? 'Tutup menu' : 'Buka menu'}
          onClick={onToggleSidebar}
          className="p-2 rounded hover:bg-gray-100 dark:hover:bg-slate-700"
        >
          <Menu size={20} />
        </button>
        {/* {showSearch ? (
          <div className="relative hidden lg:block">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              placeholder={searchPlaceholder}
              className={`pl-10 pr-4 py-1.5 w-64 rounded-full border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-600 text-white'
                  : 'bg-gray-100 border-gray-200'
              }`}
            />
          </div>
        ) : null} */}
      </div>
      <div className="flex items-center gap-3">
        <button
          aria-label={isDarkMode ? 'Gunakan tema terang' : 'Gunakan tema gelap'}
          onClick={onToggleTheme}
          className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-slate-700"
        >
          {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button aria-label="Notifikasi" className="relative p-2 rounded-full hover:bg-gray-100 dark:hover:bg-slate-700">
          <Bell size={18} />
          <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
        </button>
        <div
          className={`hidden sm:block pl-4 border-l ${
            isDarkMode ? 'border-slate-600' : 'border-gray-200'
          }`}
        >
          <div className="text-right">
            <p className="text-sm font-bold">{resolvedOrganizationLabel}</p>
          </div>
        </div>
      </div>
    </header>
  )
}
