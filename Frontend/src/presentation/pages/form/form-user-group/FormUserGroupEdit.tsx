import { Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import type { AppGroupUserRead, AppGroupUserUpdateRequest } from '../../../../Api/appgroupuser'
import { appGroupUserApi } from '../../../../Api/appgroupuser'
import { appUserMe, getStoredAuth, getStoredUserId } from '../../../../Api/appuser'
import { getErrorMessage } from '../../../../shared/helpers'
import { AppDialog, SavingOverlay, SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'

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
  kdgroup: string
  nmgroup: string
  keterangan: string
  lihat: boolean
  tambah: boolean
  edit: boolean
  hapus: boolean
}

const toString = (value: unknown) => String(value ?? '').trim()

const toBool = (value: unknown): boolean => {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase()
    return v === '1' || v === 'y' || v === 'yes' || v === 'true' || v === 't'
  }
  return false
}

const toYNFlag = (value: boolean) => (value ? 'Y' : 'N')

const buildFormState = (group?: AppGroupUserRead | null): FormState => ({
  kdgroup: toString(group?.kdgroup ?? group?.idgroup),
  nmgroup: toString(group?.nmgroup),
  keterangan: toString(group?.ket ?? group?.keterangan ?? ''),
  lihat: toBool(group?.stview ?? group?.lihat),
  tambah: toBool(group?.stinsert ?? group?.tambah),
  edit: toBool(group?.stupdate ?? group?.edit),
  hapus: toBool(group?.stdelete ?? group?.hapus),
})

export const FormUserGroupEdit = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()
  const params = useParams()
  const groupId = toString(params.kdgroup)

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<'nmgroup', boolean>>>({})
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => getStoredUserId())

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

  useEffect(() => {
    const auth = getStoredAuth()
    if (!auth) return
    if (!groupId) return

    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const group = await appGroupUserApi.getById(auth, groupId)
        setFormState(buildFormState(group))
      } catch (e) {
        const message = getErrorMessage(e, 'Gagal memuat detail group user.')
        setError(message)
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [groupId])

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
    const next: Partial<Record<'nmgroup', string>> = {}
    if (!formState.nmgroup.trim()) next.nmgroup = 'Nama Group User wajib diisi.'
    return next
  }, [formState.nmgroup])

  const showFieldError = (key: 'nmgroup') =>
    (submitted || touched[key]) ? validationErrors[key] ?? null : null

  const doSubmit = async () => {
    setSubmitted(true)
    const auth = getStoredAuth()
    if (!auth) {
      setError('Belum login (token tidak ditemukan).')
      showError('Belum login', 'Token tidak ditemukan, silakan login ulang.')
      return
    }
    if (!groupId) {
      setError('Group ID tidak valid.')
      showError('Validasi gagal', 'Group ID tidak valid.')
      return
    }

    const firstValidationError = validationErrors.nmgroup ?? null
    if (firstValidationError) {
      setError(firstValidationError)
      showError('Validasi gagal', firstValidationError)
      return
    }

    const nmgroup = formState.nmgroup.trim()

    setSaving(true)
    setError(null)
    try {
      let resolvedUserId: string | null = currentUserId ?? getStoredUserId() ?? null
      try {
        const me = await appUserMe({ token: auth.token, tokenType: auth.tokenType })
        const userid = typeof me.userid === 'string' ? me.userid.trim() : ''
        if (userid) resolvedUserId = userid
      } catch {
        // ignore network errors (fallback: stored user id)
      }

      const payload: AppGroupUserUpdateRequest = {
        nmgroup,
        ket: formState.keterangan.trim() || null,
        stview: toYNFlag(formState.lihat),
        stinsert: toYNFlag(formState.tambah),
        stupdate: toYNFlag(formState.edit),
        stdelete: toYNFlag(formState.hapus),
        updated_by: resolvedUserId,
      }

      await appGroupUserApi.update(auth, groupId, payload)
      showSuccess('Berhasil', 'Perubahan group user berhasil disimpan.', () => {
        closeDialog()
        navigate('/manajemen-user/group-user', { replace: true })
      })
    } catch (e) {
      const message = getErrorMessage(e, 'Gagal menyimpan perubahan group user.')
      setError(message)
      showError('Gagal', message)
    } finally {
      setSaving(false)
    }
  }

  const skeletonClass = isDarkMode ? 'bg-slate-700/70' : 'bg-slate-200'

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <SavingOverlay open={saving} isDarkMode={isDarkMode} label="Menyimpan data..." />

      {dialog ? (
        <AppDialog
          open
          title={dialog.title}
          message={dialog.message}
          variant={dialog.variant}
          isDarkMode={isDarkMode}
          showCancel={dialog.showCancel}
          confirmText={dialog.confirmText}
          cancelText={dialog.cancelText}
          onConfirm={() => {
            const handler = dialog.onConfirm
            if (!handler) closeDialog()
            else handler()
          }}
          onClose={closeDialog}
        />
      ) : null}

      <SectionCard title="Edit Group User" subtitle="Ubah data group user dan hak akses dasar." isDarkMode={isDarkMode}>
        {error ? (
          <div
            className={`mb-4 rounded-lg border px-4 py-3 text-xs font-semibold ${
              isDarkMode ? 'border-rose-800 bg-rose-950/40 text-rose-200' : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="group-kdgroup" className={headerClass}>Group ID</label>
            {loading ? (
              <div className={`h-10 w-full rounded-md ${skeletonClass}`} />
            ) : (
              <input id="group-kdgroup" value={formState.kdgroup || groupId} className={inputClass} disabled />
            )}
          </div>

          <div>
            <label htmlFor="group-nmgroup" className={headerClass}>Nama Group User</label>
            {loading ? (
              <div className={`h-10 w-full rounded-md ${skeletonClass}`} />
            ) : (
              <input
              id="group-nmgroup"
                maxLength={30}
                value={formState.nmgroup}
                onChange={(e) => {
                  const value = e.target.value
                  setFormState((p) => ({ ...p, nmgroup: value }))
                  if (error) setError(null)
                }}
                onBlur={() => setTouched((p) => ({ ...p, nmgroup: true }))}
                className={inputClass}
                disabled={saving}
              />
            )}
            {!loading && showFieldError('nmgroup') ? (
              <div className={`mt-1 text-xs ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                {showFieldError('nmgroup')}
              </div>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label className={headerClass}>Akses / Wewenang</label>
            {loading ? (
              <div className="flex flex-wrap gap-3">
                <div className={`h-6 w-20 rounded ${skeletonClass}`} />
                <div className={`h-6 w-20 rounded ${skeletonClass}`} />
                <div className={`h-6 w-20 rounded ${skeletonClass}`} />
                <div className={`h-6 w-20 rounded ${skeletonClass}`} />
              </div>
            ) : (
              <div className="flex flex-wrap gap-4">
                <label className={`text-xs font-bold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                  <input
                    type="checkbox"
                    checked={formState.lihat}
                    onChange={(e) => setFormState((p) => ({ ...p, lihat: e.target.checked }))}
                    className="mr-2"
                    disabled={saving}
                  />
                  Lihat
                </label>
                <label className={`text-xs font-bold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                  <input
                    type="checkbox"
                    checked={formState.tambah}
                    onChange={(e) => setFormState((p) => ({ ...p, tambah: e.target.checked }))}
                    className="mr-2"
                    disabled={saving}
                  />
                  Tambah
                </label>
                <label className={`text-xs font-bold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                  <input
                    type="checkbox"
                    checked={formState.edit}
                    onChange={(e) => setFormState((p) => ({ ...p, edit: e.target.checked }))}
                    className="mr-2"
                    disabled={saving}
                  />
                  Edit
                </label>
                <label className={`text-xs font-bold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                  <input
                    type="checkbox"
                    checked={formState.hapus}
                    onChange={(e) => setFormState((p) => ({ ...p, hapus: e.target.checked }))}
                    className="mr-2"
                    disabled={saving}
                  />
                  Hapus
                </label>
              </div>
            )}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="group-keterangan" className={headerClass}>Keterangan</label>
            {loading ? (
              <div className={`h-24 w-full rounded-md ${skeletonClass}`} />
            ) : (
              <textarea
              id="group-keterangan"
                maxLength={50}
                value={formState.keterangan}
                onChange={(e) => setFormState((p) => ({ ...p, keterangan: e.target.value }))}
                className={`${inputClass} min-h-[90px]`}
                disabled={saving}
              />
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate('/manajemen-user/group-user')}
            className={`px-4 py-2 rounded-md border text-xs font-bold ${
              isDarkMode ? 'border-slate-600 text-gray-300 hover:bg-slate-800' : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
            disabled={saving || loading}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() =>
              showWarningConfirm('Konfirmasi Simpan', 'Yakin ingin simpan perubahan group user?', () => {
                closeDialog()
                void doSubmit()
              })
            }
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60"
            disabled={saving || loading}
          >
            <Save size={16} /> Simpan
          </button>
        </div>
      </SectionCard>
    </div>
  )
}
