import { Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import type { AppRoleRead, AppRoleUpdateRequest } from '../../../../Api/approle'
import { appRoleApi } from '../../../../Api/approle'
import { appUserMe, getStoredAuth, getStoredUserId } from '../../../../Api/appuser'
import { getErrorMessage } from '../../../../shared/helpers'
import { emitMenusChanged } from '../../../../shared/events/menuEvents'
import { AppDialog, LucideIconPicker, SavingOverlay, SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'

const toString = (value: unknown) => String(value ?? '').trim()

const safeDecodeURIComponent = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

// For IIS compatibility we want the route URL to contain a "double-encoded" segment:
// "00." -> "00%252E" (so after one decode the param becomes "00%2E").
// The API client will decode and then send "00%2E" to the backend.
const encodeRoleIdForRoute = (value: string) => {
  const decoded = safeDecodeURIComponent(value)
  const encoded = encodeURIComponent(decoded).replace(/\./g, '%2E')
  return encodeURIComponent(encoded)
}

const toNumberOrNull = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : null
}

// const isHeaderRole = (role: AppRoleRead) => toString(role.role_type).toUpperCase().startsWith('H')

const normalizeRoleType = (value: unknown) => (toString(value).toUpperCase().startsWith('H') ? 'H' : 'D')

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

const buildFormState = (role?: AppRoleRead | null): FormState => ({
  roleid: toString(role?.roleid),
  idapp: role?.idapp != null ? String(role.idapp) : '',
  role: toString(role?.role),
  role_type: normalizeRoleType(role?.role_type),
  menuid: toString(role?.menuid),
  parentid: toString(role?.parentid) || 'NULL',
  bantuan: toString(role?.bantuan),
  link: toString(role?.link),
  icon: toString(role?.icon),
  kdlevel: role?.kdlevel != null ? String(role.kdlevel) : '',
  is_show:
    typeof role?.is_show === 'number'
      ? String(role.is_show)
      : typeof role?.is_show === 'boolean'
        ? role.is_show
          ? '1'
          : '0'
        : '',
})

export const FormUserDaftarMenuEdit = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()
  const params = useParams()
  const rawRoleIdParam = toString(params.roleid)
  const roleid = safeDecodeURIComponent(rawRoleIdParam)

  useEffect(() => {
    if (!rawRoleIdParam) return
    const normalized = encodeRoleIdForRoute(roleid)
    if (normalized && normalized !== rawRoleIdParam) {
      navigate(`/manajemen-user/daftar-menu/edit/${normalized}`, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawRoleIdParam])

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<'role', boolean>>>({})
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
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
    if (!roleid) return

    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const role = await appRoleApi.getById(auth, roleid)
        setFormState(buildFormState(role))
      } catch (e) {
        setError(getErrorMessage(e, 'Gagal memuat detail menu.'))
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [roleid])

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

  const validationErrors = useMemo(() => {
    const next: Partial<Record<'role', string>> = {}
    if (!formState.role.trim()) next.role = 'Nama Menu (role) wajib diisi.'
    return next
  }, [formState.role])

  const showFieldError = (key: 'role') =>
    (submitted || touched[key]) ? validationErrors[key] ?? null : null

  useEffect(() => {
    const auth = getStoredAuth()
    if (!auth) return

    const loadParents = async () => {
      try {
        const roles = await appRoleApi.list(auth)
        const headers = roles
          // .filter((r) => isHeaderRole(r) && toString(r.menuid) !== '')
          .filter((r) => toString(r.menuid) !== '')
          .map((r) => ({
            value: toString(r.menuid),
            label: `${toString(r.menuid)} - ${toString(r.role)}`,
          }))
          .filter((opt) => opt.value !== toString(formState.menuid))
          .sort((a, b) => a.value.localeCompare(b.value, 'id-ID', { numeric: true }))
        setParentOptions(headers)
      } catch {
        setParentOptions([])
      }
    }

    void loadParents()
  }, [formState.menuid])

  useEffect(() => {
    if (normalizeRoleType(formState.role_type) === 'H' && toString(formState.parentid).toUpperCase() !== 'NULL') {
      setFormState((p) => ({ ...p, parentid: 'NULL' }))
    }
  }, [formState.parentid, formState.role_type])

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

  const doSubmit = async () => {
    setSubmitted(true)
    const auth = getStoredAuth()
    if (!auth) {
      setError('Belum login (token tidak ditemukan).')
      showError('Belum login', 'Token tidak ditemukan, silakan login ulang.')
      return
    }
    if (!roleid) {
      setError('Role ID tidak valid.')
      showError('Gagal', 'Role ID tidak valid.')
      return
    }

    const firstValidationError = validationErrors.role ?? null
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

    const payload: AppRoleUpdateRequest = {
      idapp: toNumberOrNull(formState.idapp),
      role: formState.role.trim(),
      role_type: normalizeRoleType(formState.role_type),
      menuid: formState.menuid.trim() || null,
      parentid: formState.parentid.trim() || null,
      bantuan: formState.bantuan.trim() || null,
      link: formState.link.trim() || null,
      icon: formState.icon.trim() || null,
      kdlevel: toNumberOrNull(formState.kdlevel),
      is_show: toNumberOrNull(formState.is_show),
      updated_by: resolvedUserId,
    }

    setSaving(true)
    setError(null)
    try {
      await appRoleApi.update(auth, roleid, payload)
      emitMenusChanged()
      showSuccess('Berhasil', 'Perubahan menu berhasil disimpan.', () => {
        closeDialog()
        navigate('/manajemen-user/daftar-menu', { replace: true })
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
        title="Edit Daftar Menu"
        subtitle={
          <>
            Role ID: <span className="font-mono">{roleid || '-'}</span>
          </>
        }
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
            <input id="menu-roleid" value={formState.roleid} disabled className={`${inputClass} disabled:opacity-60`} />
          </div>

          <div>
            <label htmlFor="menu-app" className={headerClass}>ID App</label>
            <input
              id="menu-app"
              value={formState.idapp}
              readOnly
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
              value={normalizeRoleType(formState.role_type)}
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
            />
          </div>

          <div>
            <label htmlFor="menu-parent" className={headerClass}>Parent ID</label>
            <select
              id="menu-parent"
              value={toString(formState.parentid) || 'NULL'}
              onChange={(e) => setFormState((p) => ({ ...p, parentid: e.target.value }))}
              className={inputClass}
              disabled={normalizeRoleType(formState.role_type) === 'H'}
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
              placeholder="/setup/setup-skpd"
            />
          </div>

          <div>
            <label htmlFor="menu-icon" className={headerClass}>Icon</label>
            <LucideIconPicker
              id="menu-icon"
              value={formState.icon}
              onChange={(value) => setFormState((p) => ({ ...p, icon: value }))}
              isDarkMode={isDarkMode}
              disabled={loading || saving}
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
            disabled={loading || saving}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() =>
              showWarningConfirm('Konfirmasi Simpan', 'Yakin ingin simpan perubahan menu?', () => {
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
