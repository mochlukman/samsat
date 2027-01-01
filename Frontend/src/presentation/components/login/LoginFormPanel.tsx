import type { FormEvent } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Info, Lock, User } from 'lucide-react'
import { appUserLogin, storeAuthFromLogin } from '../../../Api/appuser'
import { getErrorMessage } from '../../../shared/helpers'

const useDummy = true

export type LoginFormPanelProps = {
  isDarkMode: boolean
  username: string
  password: string
  showPassword: boolean
  error: string
  loading: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onUsernameChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onTogglePassword: () => void
}

export const LoginFormPanel = ({
  isDarkMode,
  username,
  password,
  showPassword,
  error,
  loading,
  onSubmit,
  onUsernameChange,
  onPasswordChange,
  onTogglePassword,
}: LoginFormPanelProps) => {
  const navigate = useNavigate()
  const [apiError, setApiError] = useState('')
  const [apiLoading, setApiLoading] = useState(false)

  const [submitted, setSubmitted] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<'username' | 'password', boolean>>>({})

  const effectiveError = useDummy ? (error || apiError) : apiError
  const effectiveLoading = useDummy ? loading : apiLoading

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)

    const usernameTrimmed = username.trim()
    const passwordTrimmed = password.trim()
    if (!usernameTrimmed || !passwordTrimmed) {
      setApiError('')
      return
    }

    if (useDummy) {
      setApiError('')
      onSubmit(event)
      return
    }

    setApiError('')
    setApiLoading(true)
    try {
      const data = await appUserLogin({
        userid: usernameTrimmed,
        pwd: passwordTrimmed,
      })
      storeAuthFromLogin(data)

      navigate('/homepage/dashboard')
    } catch (err) {
      setApiError(getErrorMessage(err, 'Login gagal.'))
    } finally {
      setApiLoading(false)
    }
  }

  const usernameError = !username.trim() ? 'Nama pengguna wajib diisi.' : ''
  const passwordError = !password.trim() ? 'Kata sandi wajib diisi.' : ''
  const showUsernameError = (submitted || touched.username) && usernameError
  const showPasswordError = (submitted || touched.password) && passwordError

  return (
    <div
      className={`w-full md:w-1/2 flex items-center justify-center px-5 py-10 sm:p-10 ${
        isDarkMode ? 'bg-slate-900' : 'bg-white'
      }`}
    >
      <div className="w-full max-w-md">
        <div className="mb-8">
          <h1
            className={`text-3xl font-bold tracking-tight mb-2 ${
              isDarkMode ? 'text-white' : 'text-gray-800'
            }`}
          >
            Masuk pegawai
          </h1>
          <p className="text-gray-500 text-sm">Masuk untuk mengelola data SAMSAT.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="username"
              className={`block text-xs font-bold uppercase tracking-wider mb-2 ${
                isDarkMode ? 'text-gray-400' : 'text-gray-500'
              }`}
            >
              Nama pengguna
            </label>
            <div className="relative">
              <User
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type="text"
                id="username" autoComplete="username"
                aria-invalid={Boolean(showUsernameError)}
                aria-describedby={showUsernameError ? 'username-error' : undefined}
                value={username}
                onChange={(event) => {
                  setApiError('')
                  onUsernameChange(event.target.value)
                }}
                onBlur={() => setTouched((p) => ({ ...p, username: true }))}
                className={`w-full pl-10 pr-4 py-3 rounded-lg border focus:ring-2 focus:ring-blue-500 outline-none transition-all ${
                  isDarkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-gray-50 border-gray-300 text-gray-900'
                }`}
                placeholder="Nama pengguna"
              />
            </div>
            {showUsernameError ? (
              <div id="username-error" role="alert" className={`mt-1 text-sm ${isDarkMode ? 'text-rose-300' : 'text-rose-700'}`}>
                {usernameError}
              </div>
            ) : null}
          </div>
          <div>
            <label htmlFor="password"
              className={`block text-xs font-bold uppercase tracking-wider mb-2 ${
                isDarkMode ? 'text-gray-400' : 'text-gray-500'
              }`}
            >
              Kata sandi
            </label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type={showPassword ? 'text' : 'password'}
                id="password" autoComplete="current-password"
                aria-invalid={Boolean(showPasswordError)}
                aria-describedby={showPasswordError ? 'password-error' : undefined}
                value={password}
                onChange={(event) => {
                  setApiError('')
                  onPasswordChange(event.target.value)
                }}
                onBlur={() => setTouched((p) => ({ ...p, password: true }))}
                className={`w-full pl-10 pr-10 py-3 rounded-lg border focus:ring-2 focus:ring-blue-500 outline-none transition-all ${
                  isDarkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-gray-50 border-gray-300 text-gray-900'
                }`}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={onTogglePassword}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {showPasswordError ? (
              <div id="password-error" role="alert" className={`mt-1 text-sm ${isDarkMode ? 'text-rose-300' : 'text-rose-700'}`}>
                {passwordError}
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between mb-6">
            {/* <div className="flex items-center">
              <input
                id="remember-me"
                type="checkbox"
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
              />
              <label
                htmlFor="remember-me"
                className={`ml-2 block text-xs font-bold uppercase tracking-wider cursor-pointer ${
                  isDarkMode ? 'text-gray-400' : 'text-gray-500'
                }`}
              >
                Simpan Password
              </label>
            </div> */}
            <div className="text-sm">
              <a
                href="#"
                className="inline-flex min-h-11 items-center font-semibold text-blue-700 hover:underline text-sm"
              >
                Lupa kata sandi?
              </a>
            </div>
          </div>

          {effectiveError ? (
            <div className="p-3 bg-red-50 text-red-600 text-xs rounded border border-red-100 flex items-center gap-2">
              <Info size={14} /> {effectiveError}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={effectiveLoading}
            className="w-full bg-blue-700 hover:bg-[#000080] text-white py-3 rounded-lg font-bold transition-colors shadow-sm flex justify-center items-center gap-2 cursor-pointer"
          >
            {effectiveLoading ? (
              'Memproses...'
            ) : (
              <>
                Masuk Aplikasi <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
