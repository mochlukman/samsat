import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Truck } from 'lucide-react'
import { useThemeMode } from '../../shared/hooks/useThemeMode'
import { useInfoPemdaValue } from '../../shared/hooks/useInfoPemdaValue'
import { REGION_NAME } from '../../shared/config/env'
import { appUserLogin, appUserMe, getAppUserLoginBlockMessage, storeAuthFromLogin } from '../../Api/appuser'
import { appGroupUserApi } from '../../Api/appgroupuser'
import { appOtorApi } from '../../Api/appotor'
import { appRoleApi } from '../../Api/approle'
import { isAdminGroup, normalizeGroupCode, normalizeMenuPath, storeAccess } from '../../shared/auth/access'
import { LoginBrandPanel, LoginFormPanel } from '../components'

const USER_STORAGE_KEY = 'samsat-user'

export const LoginPage = () => {
  const navigate = useNavigate()
  const { isDarkMode } = useThemeMode()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const pemdaName = useInfoPemdaValue('nama_pemda', `Provinsi ${REGION_NAME}`)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const flag = window.sessionStorage.getItem('samsat-session-expired')
    if (!flag) return
    window.sessionStorage.removeItem('samsat-session-expired')
    setError('Sesi sudah berakhir. Silakan login kembali.')
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!username || !password) {
      setError('Mohon lengkapi NIP dan Kata Sandi.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const login = await appUserLogin({ userid: username, pwd: password })

      const auth = { token: login.access_token, tokenType: login.token_type }
      const me = await appUserMe(auth)

      const blockMessage = getAppUserLoginBlockMessage(me)
      if (blockMessage) {
        setError(blockMessage)
        return
      }

      storeAuthFromLogin(login)
      window.sessionStorage.setItem(USER_STORAGE_KEY, login.userid)

      const kdgroupRaw = typeof me.kdgroup === 'string' ? me.kdgroup.trim() : ''
      const kdgroup = kdgroupRaw ? kdgroupRaw : null
      const kdgroupCode = normalizeGroupCode(kdgroupRaw) || null

      if (kdgroup && kdgroupCode) {
        const mappings = await appOtorApi.bulkByKdgroup(auth, kdgroup)

        const toNonEmptyString = (value: unknown) => {
          if (typeof value === 'string') return value.trim()
          if (typeof value === 'number') return String(value).trim()
          return ''
        }

        const roleIds = mappings.map((m) => toNonEmptyString(m.roleid)).filter(Boolean)
        const allowedRoleIds = Array.from(new Set(roleIds))
        const allowedRoleIdSet = new Set(allowedRoleIds.map((v) => v.toUpperCase()))

        const allowedPathsRaw: string[] = []
        mappings.forEach((m) => {
          const p = normalizeMenuPath(m.role?.link)
          if (p) allowedPathsRaw.push(p)
        })

        try {
          const roles = await appRoleApi.list(auth)
          roles.forEach((r) => {
            const rid = toNonEmptyString(r.roleid).toUpperCase()
            if (!rid || !allowedRoleIdSet.has(rid)) return
            const p = normalizeMenuPath(r.link)
            if (p) allowedPathsRaw.push(p)
          })
        } catch {
          // ignore (fallback: keep allowed paths from mappings.role?.link)
        }

        const allowedPaths = Array.from(new Set(allowedPathsRaw))
        if (!allowedPaths.includes('/homepage/dashboard')) allowedPaths.push('/homepage/dashboard')

        let groupName: string | null = null
        try {
          const group = await appGroupUserApi.getById(auth, kdgroup)
          groupName = typeof group.nmgroup === 'string' ? group.nmgroup : null
        } catch {
          // ignore
        }
        const isAdmin = isAdminGroup(kdgroupCode, groupName)

        storeAccess({
          kdgroup: kdgroupCode,
          isAdmin,
          allowedRoleIds,
          allowedPaths,
          fetchedAt: new Date().toISOString(),
        })
      }

      navigate('/homepage/dashboard')
    } catch (e) {
      setError(
        e instanceof Error && e.name === 'TimeoutError'
          ? 'Server tidak merespons dalam 15 detik. Silakan coba lagi atau hubungi administrator.'
          : e instanceof Error ? e.message : 'Login gagal. Silakan coba lagi.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className={`min-h-dvh flex flex-col md:flex-row ${isDarkMode ? 'bg-slate-900' : 'bg-white'}`}>
      <LoginBrandPanel
        onBack={() => navigate('/')}
        brandTitle="e-SAMSAT.35"
        brandIcon={<Truck size={28} />}
        headline={
          <>
            Sistem Manajemen <br />
            Pendapatan Daerah
          </>
        }
        subheadline={pemdaName}
        footerText={`© 2025 Bapenda ${REGION_NAME}. Hak Cipta Dilindungi.`}
      />

      <LoginFormPanel
        isDarkMode={isDarkMode}
        username={username}
        password={password}
        showPassword={showPassword}
        error={error}
        loading={loading}
        onSubmit={handleSubmit}
        onUsernameChange={setUsername}
        onPasswordChange={setPassword}
        onTogglePassword={() => setShowPassword((prev) => !prev)}
      />
    </main>
  )
}
