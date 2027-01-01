import { LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  appUserLogout,
  appUserMe,
  clearStoredAuth,
  getStoredAuth,
} from '../../../Api/appuser'

const useDummy = false

type MeResponse = {
  userid: string
}

export type SidebarUserSectionProps = {
  currentUser: string | null
  isOpen: boolean
  onLogout: () => void
}

export const SidebarUserSection = ({
  currentUser,
  isOpen,
  onLogout,
}: SidebarUserSectionProps) => {
  const [apiUserId, setApiUserId] = useState<string | null>(null)

  useEffect(() => {
    if (useDummy) return
    if (typeof window === 'undefined') return

    const auth = getStoredAuth()
    if (!auth) return
    const controller = new AbortController()

    const loadMe = async () => {
      try {
        const data = (await appUserMe({
          token: auth.token,
          tokenType: auth.tokenType,
          signal: controller.signal,
        })) as MeResponse
        setApiUserId(data.userid)
      } catch {
        // ignore network errors
      }
    }

    void loadMe()
    return () => controller.abort()
  }, [])

  const handleLogout = async () => {
    if (useDummy) {
      onLogout()
      return
    }

    const auth = getStoredAuth()

    try {
      if (auth) await appUserLogout({ token: auth.token, tokenType: auth.tokenType })
    } catch {
      // ignore network errors (still proceed with local logout)
    } finally {
      clearStoredAuth()
      onLogout()
    }
  }

  const displayUser = useDummy ? currentUser : apiUserId ?? currentUser

  return (
    <div className="p-4 border-t border-slate-800 bg-slate-900 shrink-0">
      <div className={`flex items-center gap-3 ${!isOpen ? 'justify-center' : ''}`}>
        <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-xs">
          {displayUser?.substring(0, 2).toUpperCase() || 'AP'}
        </div>
        {isOpen ? (
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate">
              {displayUser || 'Admin'}
            </p>
            <p className="text-[10px] text-slate-400">Online</p>
          </div>
        ) : null}
        {isOpen ? (
          <button onClick={handleLogout} className="text-slate-400 hover:text-red-400">
            <LogOut size={16} />
          </button>
        ) : null}
      </div>
    </div>
  )
}
