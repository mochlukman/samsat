import { Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import type { AppRoleCreateRequest } from '../../../../Api/approle'
import { appRoleApi } from '../../../../Api/approle'
import { appUserMe, getStoredAuth, getStoredUserId } from '../../../../Api/appuser'
import { getErrorMessage } from '../../../../shared/helpers'
import { emitMenusChanged } from '../../../../shared/events/menuEvents'
import { AppDialog, LucideIconPicker, SavingOverlay, SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'

const DEFAULT_IDAPP = '2'

const toString = (value: unknown) => String(value ?? '').trim()

const safeDecodeURIComponent = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const toNumberOrNull = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : null
}

// const isHeaderRole = (role: AppRoleRead) => toString(role.role_type).toUpperCase().startsWith('H')

type FormState = {
  roleid: string
  idapp: string
  role: string
  role_type: string
  menuid: string
  parentid: string
  bantuan: string
  link: string
  icon: string
  kdlevel: string
  is_show: string
}

const buildInitialState = (): FormState => ({
  roleid: '',
  idapp: DEFAULT_IDAPP,
  role: '',
  role_type: 'D',
  menuid: '',
  parentid: 'NULL',
  bantuan: '',
  link: '',
  icon: '',
  kdlevel: '',
  is_show: '1',
})

type DialogState = {
  title: string
  message: string
  variant: 'info' | 'success' | 'warning' | 'error'
  showCancel?: boolean
  confirmText?: string
  cancelText?: string
  onConfirm?: (() => void) | null
}

export const FormUserDaftarMenu = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<'roleid' | 'role', boolean>>>({})
  const [formState, setFormState] = useState<FormState>(() => buildInitialState())
  const [parentOptions, setParentOptions] = useState<Array<{ value: string; label: string }>>([])
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => getStoredUserId())

  const headerClass = useMemo(
    () =>
      `block text-xs font-bold mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`,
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
    if (!auth) return

    const loadParents = async () => {
      try {
        const roles = await appRoleApi.list(auth)
        const headers = roles
          .filter((r) => toString(r.menuid) !== '')
          // .filter((r) => isHeaderRole(r) && toString(r.menuid) !== '')
          .map((r) => ({
            value: toString(r.menuid),
            label: `${toString(r.menuid)} - ${toString(r.role)}`,
          }))
          .sort((a, b) => a.value.localeCompare(b.value, 'id-ID', { numeric: true }))
        setParentOptions(headers)
      } catch {
        setParentOptions([])
      }
    }

    void loadParents()
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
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
        const userid = typeof me.userid === 'string' ? me.userid.trim() : ''
        if (userid) setCurrentUserId(userid)
      } catch {
        // ignore network errors (fallback: local storage)
      }
    }

    void loadMe()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (toString(formState.role_type).toUpperCase().startsWith('H') && toString(formState.parentid).toUpperCase() !== 'NULL') {
      setFormState((p) => ({ ...p, parentid: 'NULL' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formState.role_type])

  const closeDialog = () => setDialog(null)

  const showError = (title: string, message: string) => {
    setDialog({ title, message, variant: 'error', onConfirm: null })
  }

  const showSuccess = (title: string, message: string, onConfirm?: () => void) => {
    setDialog({ title, message, variant: 'success', onConfirm: onConfirm ?? null })
  }

  const showWarningConfirm = (title: string, message: string, onConfirm: () => void) => {
    setDialog({
      title,
      message,
      variant: 'warning',
      showCancel: true,
      confirmText: 'Ya',
      cancelText: 'Batal',
      onConfirm,
    })
  }

  const validationErrors = useMemo(() => {
    const next: Partial<Record<'roleid' | 'role', string>> = {}
    if (!formState.roleid.trim()) next.roleid = 'Role ID wajib diisi.'
    if (!formState.role.trim()) next.role = 'Nama Menu (role) wajib diisi.'
    return next
  }, [formState.roleid, formState.role])

  const showFieldError = (key: 'roleid' | 'role') =>
    (submitted || touched[key]) ? validationErrors[key] ?? null : null

  const doSubmit = async () => {
    setSubmitted(true)
    const auth = getStoredAuth()
    if (!auth) {
      setError('Belum login (token tidak ditemukan).')
      showError('Belum login', 'Token tidak ditemukan, silakan login ulang.')
      return
    }

    const firstValidationError = validationErrors.roleid ?? validationErrors.role ?? null
    if (firstValidationError) {
      setError(firstValidationError)
      showError('Validasi gagal', firstValidationError)
      return
    }

    let resolvedUserId: string | null = currentUserId ?? getStoredUserId() ?? null
    try {
      const me = await appUserMe({ token: auth.token, tokenType: auth.tokenType })
      const userid = typeof me.userid === 'string' ? me.userid.trim() : ''
      if (userid) resolvedUserId = userid
    } catch {
      // ignore network errors (fallback: stored user id)
    }

    const payload: AppRoleCreateRequest = {
      roleid: safeDecodeURIComponent(formState.roleid.trim()),
      idapp: toNumberOrNull(DEFAULT_IDAPP),
      role: formState.role.trim(),
      role_type: formState.role_type.trim() || null,
      menuid: formState.menuid.trim() || null,
      parentid: formState.parentid.trim() || null,
      bantuan: formState.bantuan.trim() || null,
      link: formState.link.trim() || null,
      icon: formState.icon.trim() || null,
      kdlevel: toNumberOrNull(formState.kdlevel),
      is_show: toNumberOrNull(formState.is_show),
      created_by: resolvedUserId,
      updated_by: resolvedUserId,
    }

    setLoading(true)
    setError(null)
    try {
      await appRoleApi.create(auth, payload)
      emitMenusChanged()
      showSuccess('Berhasil', 'Data menu berhasil disimpan.', () => {
        closeDialog()
        navigate('/manajemen-user/daftar-menu', { replace: true })
      })
    } catch (e) {
      const message = getErrorMessage(e, 'Gagal menyimpan data.')
      setError(message)
      showError('Gagal', message)
    } finally {
      setLoading(false)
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
      <SavingOverlay open={loading} isDarkMode={isDarkMode} label="Menyimpan data..." />

      <SectionCard
        title="Tambah Daftar Menu"
        subtitle="Input mengikuti body POST approle"
        isDarkMode={isDarkMode}
      >
        {error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="menu-roleid" className={headerClass}>Role ID</label>
            <input
              id="menu-roleid"
              value={formState.roleid}
              onChange={(e) => {
                const value = e.target.value
                setFormState((p) => ({ ...p, roleid: value }))
                if (error) setError(null)
              }}
              onBlur={() => setTouched((p) => ({ ...p, roleid: true }))}
              className={inputClass}
              placeholder="contoh: 03.01."
            />
            {showFieldError('roleid') ? (
              <div className={`mt-1 text-xs ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                {showFieldError('roleid')}
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="menu-app" className={headerClass}>ID App</label>
            <input
              id="menu-app"
              value={DEFAULT_IDAPP}
              disabled
              className={`${inputClass} disabled:opacity-60`}
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="menu-name" className={headerClass}>Nama Menu (role)</label>
            <input
              id="menu-name"
              value={formState.role}
              onChange={(e) => {
                const value = e.target.value
                setFormState((p) => ({ ...p, role: value }))
                if (error) setError(null)
              }}
              onBlur={() => setTouched((p) => ({ ...p, role: true }))}
              className={inputClass}
            />
            {showFieldError('role') ? (
              <div className={`mt-1 text-xs ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                {showFieldError('role')}
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="menu-type" className={headerClass}>Role Type</label>
            <select
              id="menu-type"
              value={formState.role_type}
              onChange={(e) => setFormState((p) => ({ ...p, role_type: e.target.value }))}
              className={inputClass}
            >
              <option value="H">Header</option>
              <option value="D">Detail</option>
            </select>
          </div>

          <div>
            <label htmlFor="menu-id" className={headerClass}>Menu ID</label>
            <input
              id="menu-id"
              value={formState.menuid}
              onChange={(e) => setFormState((p) => ({ ...p, menuid: e.target.value }))}
              className={inputClass}
              placeholder="contoh: 301"
            />
          </div>

          <div>
            <label htmlFor="menu-parent" className={headerClass}>Parent ID</label>
            <select
              id="menu-parent"
              value={formState.parentid}
              onChange={(e) => setFormState((p) => ({ ...p, parentid: e.target.value }))}
              className={inputClass}
              disabled={toString(formState.role_type).toUpperCase().startsWith('H')}
            >
              <option value="NULL">NULL</option>
              {parentOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="menu-level" className={headerClass}>KD Level</label>
            <input
              id="menu-level"
              type="number"
              value={formState.kdlevel}
              onChange={(e) => setFormState((p) => ({ ...p, kdlevel: e.target.value }))}
              className={inputClass}
              placeholder="1 atau 2"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="menu-help" className={headerClass}>Bantuan</label>
            <input
              id="menu-help"
              value={formState.bantuan}
              onChange={(e) => setFormState((p) => ({ ...p, bantuan: e.target.value }))}
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="menu-link" className={headerClass}>Link</label>
            <input
              id="menu-link"
              value={formState.link}
              onChange={(e) => setFormState((p) => ({ ...p, link: e.target.value }))}
              className={inputClass}
              placeholder="/kendaraan/kendaraan-master"
            />
          </div>

          <div>
            <label htmlFor="menu-icon" className={headerClass}>Icon</label>
            <LucideIconPicker
              id="menu-icon"
              value={formState.icon}
              onChange={(value) => setFormState((p) => ({ ...p, icon: value }))}
              isDarkMode={isDarkMode}
              disabled={loading}
              placeholder="Pilih icon (contoh: Home)"
            />
          </div>

          <div>
            <label htmlFor="menu-show" className={headerClass}>Is Show (0/1)</label>
            <select
              id="menu-show"
              value={formState.is_show}
              onChange={(e) => setFormState((p) => ({ ...p, is_show: e.target.value }))}
              className={inputClass}
            >
              <option value="1">Tampilkan</option>
              <option value="0">Sembunyikan</option>
            </select>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate('/manajemen-user/daftar-menu')}
            className={`px-4 py-2 rounded-md border text-xs font-bold ${
              isDarkMode
                ? 'border-slate-600 text-gray-300 hover:bg-slate-800'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
            disabled={loading}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() =>
              showWarningConfirm('Konfirmasi Simpan', 'Yakin ingin simpan data menu?', () => {
                closeDialog()
                void doSubmit()
              })
            }
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60"
            disabled={loading}
          >
            <Save size={16} /> Simpan
          </button>
        </div>
      </SectionCard>
    </div>
  )
}
