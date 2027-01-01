import { clearStoredAccess, getStoredAccess, isAppUserSuperadmin } from '../../../../shared/auth/access'
import { Eye, EyeOff, Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import type { AppGroupUserRead } from '../../../../Api/appgroupuser'
import { appGroupUserApi } from '../../../../Api/appgroupuser'
import type { AppUserRead, AppUserUpdateRequest } from '../../../../Api/appuser'
import { appUserApi, clearStoredAuth, getStoredAuth, getStoredUserId } from '../../../../Api/appuser'
import { getErrorMessage } from '../../../../shared/helpers'
import { AppDialog, SavingOverlay, SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'
import { UptSelect } from './UptSelect'
import { PegawaiSelect } from './PegawaiSelect'

const toString = (value: unknown) => String(value ?? '').trim()

type DialogState = {
  title: string
  message: string
  variant: 'info' | 'success' | 'warning' | 'error'
  showCancel?: boolean
  confirmText?: string
  cancelText?: string
  onConfirm?: (() => void) | null
}

type FormState = {
  userid: string
  kdgroup: string
  nama: string
  idpeg: string
  idupt: string
  masaaktif: string
  pwd: string
  pwdConfirm: string
  statusActive: boolean
  updated_by: string
}

const toNullableNumber = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : null
}

const toStatusActive = (user: Record<string, unknown>) => {
  const direct = user.status ?? user.aktif ?? user.is_active ?? user.active
  if (typeof direct === 'boolean') return direct
  if (typeof direct === 'number') return direct === 1
  if (typeof direct === 'string') {
    const s = direct.toLowerCase()
    if (s.trim() === '1') return true
    if (s.trim() === '0') return false
    if (s.includes('non')) return false
    if (s.includes('aktif')) return true
  }
  const kdtahap = user.kdtahap
  if (typeof kdtahap === 'string') {
    const v = kdtahap.trim().toLowerCase()
    if (v === '1') return true
    if (v === '0') return false
    if (v === 'n' || v.includes('non')) return false
    if (v === 'a' || v.includes('aktif')) return true
  }
  return true
}

const toMasaAktifValue = (user: Record<string, unknown>) => {
  const value = user.masaaktif ?? user.expired ?? user.expired_at ?? ''
  return toString(value)
}

const toDateInputValue = (iso: string) => {
  const trimmed = iso.trim()
  if (!trimmed) return ''
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toISOString().slice(0, 10)
}

const toIsoDateTimeOrNull = (dateValue: string) => {
  const trimmed = dateValue.trim()
  if (!trimmed) return null
  const parsed = new Date(`${trimmed}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null
}

const buildFormState = (user?: AppUserRead | null): FormState => ({
  userid: toString(user?.userid),
  kdgroup: toString(user?.kdgroup),
  nama: toString(user?.nama ?? user?.['nama_user'] ?? user?.['nama_user_aplikasi'] ?? ''),
  idpeg: user?.idpeg != null ? String(user.idpeg) : '',
  idupt: user?.idupt != null ? String(user.idupt) : '',
  masaaktif: user ? toDateInputValue(toMasaAktifValue(user as unknown as Record<string, unknown>)) : '',
  pwd: '',
  pwdConfirm: '',
  statusActive: user ? toStatusActive(user as unknown as Record<string, unknown>) : true,
  updated_by: '',
})

export const FormUserAplikasiEdit = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()
  const superadmin = isAppUserSuperadmin(getStoredAccess()?.kdgroup)
  const params = useParams()
  const userid = toString(params.userid)

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<'kdgroup' | 'nama' | 'pwdConfirm', boolean>>>({})
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [groups, setGroups] = useState<AppGroupUserRead[]>([])
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [showPwd, setShowPwd] = useState(false)
  const [showPwdConfirm, setShowPwdConfirm] = useState(false)

  const headerClass = useMemo(
    () => `block text-xs font-bold mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`,
    [isDarkMode],
  )

  const inputClass = useMemo(
    () =>
      `w-full px-3 py-2 rounded-md border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
        isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300'
      }`,
    [isDarkMode],
  )

  useEffect(() => {
    const auth = getStoredAuth()
    if (!auth || !superadmin) return
    const loadGroups = async () => {
      try {
        const data = await appGroupUserApi.list(auth)
        setGroups(data)
      } catch {
        setGroups([])
      }
    }
    void loadGroups()
  }, [superadmin])

  useEffect(() => {
    const auth = getStoredAuth()
    if (!auth) return
    if (!userid) return

    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const user = await appUserApi.getById(auth, userid)
        setFormState(buildFormState(user))
      } catch (e) {
        setError(getErrorMessage(e, 'Gagal memuat detail user.'))
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [userid])

  const closeDialog = () => setDialog(null)

  const showError = (title: string, message: string) => setDialog({ title, message, variant: 'error', onConfirm: null })

  const showSuccess = (title: string, message: string, onConfirm?: () => void) =>
    setDialog({ title, message, variant: 'success', onConfirm: onConfirm ?? null })

  const showWarningConfirm = (title: string, message: string, onConfirm: () => void) =>
    setDialog({
      title,
      message,
      variant: 'warning',
      showCancel: true,
      confirmText: 'Ya',
      cancelText: 'Batal',
      onConfirm,
    })

  const validationErrors = useMemo(() => {
    const next: Partial<Record<'kdgroup' | 'nama' | 'pwdConfirm', string>> = {}
    if (!formState.kdgroup.trim()) next.kdgroup = 'Group User wajib dipilih.'
    if (!formState.nama.trim()) next.nama = 'Nama User Aplikasi wajib diisi.'
    const password = formState.pwd.trim()
    if (password && Array.from(password).length < 12) {
      next.pwdConfirm = 'Gunakan minimal 12 karakter untuk password.'
    } else if (formState.pwd.trim() !== formState.pwdConfirm.trim()) {
      next.pwdConfirm = 'Password dan Konfirmasi Password tidak sama.'
    }
    return next
  }, [formState.kdgroup, formState.nama, formState.pwd, formState.pwdConfirm])

  const showFieldError = (key: 'kdgroup' | 'nama' | 'pwdConfirm') =>
    (submitted || touched[key]) ? validationErrors[key] ?? null : null

  const doSubmit = async () => {
    setSubmitted(true)
    const auth = getStoredAuth()
    if (!auth) {
      setError('Belum login (token tidak ditemukan).')
      showError('Belum login', 'Token tidak ditemukan, silakan login ulang.')
      return
    }
    if (!userid) {
      showError('Gagal', 'User ID tidak valid.')
      return
    }

    const firstValidationError =
      validationErrors.kdgroup ?? validationErrors.nama ?? validationErrors.pwdConfirm ?? null
    if (firstValidationError) {
      setError(firstValidationError)
      showError('Validasi gagal', firstValidationError)
      return
    }

    const audit = getStoredUserId() ?? null
    const status = formState.statusActive ? '1' : '0'
    const payload: AppUserUpdateRequest = {
      ...(superadmin && {
        kdtahap: status,
        kdgroup: formState.kdgroup.trim(),
        idupt: toNullableNumber(formState.idupt),
        masaaktif: toIsoDateTimeOrNull(formState.masaaktif),
        status,
        idpeg: toNullableNumber(formState.idpeg),
      }),
      pwd: formState.pwd.trim() || null,
      nama: formState.nama.trim() || null,
      updated_by: formState.updated_by.trim() || audit,
    }

    setSaving(true)
    setError(null)
    try {
      await appUserApi.update(auth, userid, payload)
      if (userid === audit) {
        showSuccess('Berhasil', 'Perubahan disimpan. Silakan login kembali.', () => {
          clearStoredAuth()
          clearStoredAccess()
          navigate('/login', { replace: true })
        })
        return
      }
      showSuccess('Berhasil', 'Perubahan user berhasil disimpan.', () => {
        closeDialog()
        navigate('/manajemen-user/daftar-user', { replace: true })
      })
    } catch (e) {
      const message = getErrorMessage(e, 'Gagal menyimpan data.')
      setError(message)
      showError('Gagal', message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <AppDialog
        open={dialog !== null}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        variant={dialog?.variant ?? 'info'}
        showCancel={dialog?.showCancel ?? false}
        confirmText={dialog?.confirmText}
        cancelText={dialog?.cancelText}
        onClose={closeDialog}
        onConfirm={() => {
          const action = dialog?.onConfirm
          if (action) action()
          else closeDialog()
        }}
      />
      <SavingOverlay open={saving} isDarkMode={isDarkMode} label="Menyimpan perubahan..." />

      <SectionCard
        title="Edit User Aplikasi"
        subtitle={
          <>
            User ID: <span className="font-mono">{userid || '-'}</span>
          </>
        }
        isDarkMode={isDarkMode}
      >
        {error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="account-userid" className={headerClass}>User ID</label>
            <input id="account-userid" value={formState.userid} disabled className={`${inputClass} disabled:opacity-60`} />
          </div>

          {superadmin && (
            <div>
              <label htmlFor="account-kdgroup" className={headerClass}>Group User</label>
              <select
                id="account-kdgroup"
                value={formState.kdgroup}
                onChange={(e) => {
                  const value = e.target.value
                  setFormState((p) => ({ ...p, kdgroup: value }))
                  if (error) setError(null)
                }}
                onBlur={() => setTouched((p) => ({ ...p, kdgroup: true }))}
                className={inputClass}
                disabled={loading}
              >
                <option value="">Pilih Group</option>
                {groups.map((g) => (
                  <option key={toString(g.kdgroup)} value={toString(g.kdgroup)}>
                    {toString(g.kdgroup)} - {toString(g.nmgroup)}
                  </option>
                ))}
              </select>
              {showFieldError('kdgroup') ? (
                <div className={`mt-1 text-xs ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                  {showFieldError('kdgroup')}
                </div>
              ) : null}
            </div>
          )}

          <div className="md:col-span-2">
            <label htmlFor="account-nama" className={headerClass}>Nama User Aplikasi</label>
            <input
              id="account-nama"
              value={formState.nama}
              onChange={(e) => {
                const value = e.target.value
                setFormState((p) => ({ ...p, nama: value }))
                if (error) setError(null)
              }}
              onBlur={() => setTouched((p) => ({ ...p, nama: true }))}
              className={inputClass}
              disabled={loading}
            />
            {showFieldError('nama') ? (
              <div className={`mt-1 text-xs ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                {showFieldError('nama')}
              </div>
            ) : null}
          </div>

          {superadmin && (
            <>
              <div>
                <label className={headerClass}>Pegawai</label>
                <PegawaiSelect
                  value={formState.idpeg}
                  onSelect={(next) => setFormState((p) => ({ ...p, idpeg: next }))}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  disabled={loading}
                />
              </div>

              <div>
                <label className={headerClass}>SKPD/UPT (ID)</label>
                <UptSelect
                  value={formState.idupt}
                  onSelect={(next) => setFormState((p) => ({ ...p, idupt: next }))}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="account-masaaktif" className={headerClass}>Berlaku s.d tanggal</label>
                <input
                  type="date"
                  id="account-masaaktif"
                  value={formState.masaaktif}
                  onChange={(e) => setFormState((p) => ({ ...p, masaaktif: e.target.value }))}
                  className={inputClass}
                  style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                  disabled={loading}
                />
              </div>

              <div>
                <label className={headerClass}>Status</label>
                <div className="flex gap-4 items-center">
                  <label className={`text-xs font-bold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    <input
                      type="radio"
                      name="statusActiveEdit"
                      checked={formState.statusActive}
                      onChange={() => setFormState((p) => ({ ...p, statusActive: true }))}
                      className="mr-2"
                      disabled={loading}
                    />
                    Aktif
                  </label>
                  <label className={`text-xs font-bold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    <input
                      type="radio"
                      name="statusActiveEdit"
                      checked={!formState.statusActive}
                      onChange={() => setFormState((p) => ({ ...p, statusActive: false }))}
                      className="mr-2"
                      disabled={loading}
                    />
                    Tidak Aktif
                  </label>
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="account-pwd" className={headerClass}>Password (opsional, minimal 12 karakter)</label>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                minLength={12}
                maxLength={256}
                value={formState.pwd}
                onChange={(e) => {
                  const value = e.target.value
                  setFormState((p) => ({ ...p, pwd: value }))
                  if (error) setError(null)
                }}
                className={`${inputClass} pr-10`}
                autoComplete="new-password"
                name="appuser_pwd_edit"
                disabled={loading}
              />
              <button
                type="button"
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded ${
                  isDarkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-gray-100'
                }`}
                onClick={() => setShowPwd((p) => !p)}
                aria-label={showPwd ? 'Sembunyikan password' : 'Lihat password'}
                disabled={loading || saving}
              >
                {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="account-pwdConfirm" className={headerClass}>Konfirmasi Password</label>
            <div className="relative">
              <input
                type={showPwdConfirm ? 'text' : 'password'}
                minLength={12}
                maxLength={256}
                value={formState.pwdConfirm}
                onChange={(e) => {
                  const value = e.target.value
                  setFormState((p) => ({ ...p, pwdConfirm: value }))
                  if (error) setError(null)
                }}
                onBlur={() => setTouched((p) => ({ ...p, pwdConfirm: true }))}
                className={`${inputClass} pr-10`}
                autoComplete="new-password"
                name="appuser_pwd_confirm_edit"
                disabled={loading}
              />
              <button
                type="button"
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded ${
                  isDarkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-gray-100'
                }`}
                onClick={() => setShowPwdConfirm((p) => !p)}
                aria-label={showPwdConfirm ? 'Sembunyikan konfirmasi password' : 'Lihat konfirmasi password'}
                disabled={loading || saving}
              >
                {showPwdConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {showFieldError('pwdConfirm') ? (
              <div className={`mt-1 text-xs ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                {showFieldError('pwdConfirm')}
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate('/manajemen-user/daftar-user')}
            className={`px-4 py-2 rounded-md border text-xs font-bold ${
              isDarkMode ? 'border-slate-600 text-gray-300 hover:bg-slate-800' : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
            disabled={loading || saving}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() =>
              showWarningConfirm('Konfirmasi Simpan', 'Yakin ingin simpan perubahan user?', () => {
                closeDialog()
                void doSubmit()
              })
            }
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60"
            disabled={loading || saving}
          >
            <Save size={16} /> Simpan
          </button>
        </div>
      </SectionCard>
    </div>
  )
}
