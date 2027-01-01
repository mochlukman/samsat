import { Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import type { AppGroupUserCreateRequest } from '../../../../Api/appgroupuser'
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

const buildInitialState = (): FormState => ({
  kdgroup: '',
  nmgroup: '',
  keterangan: '',
  lihat: true,
  tambah: false,
  edit: false,
  hapus: false,
})

const toYNFlag = (value: boolean) => (value ? 'Y' : 'N')

export const FormUserGroup = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<'kdgroup' | 'nmgroup', boolean>>>({})
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildInitialState())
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
    const next: Partial<Record<'kdgroup' | 'nmgroup', string>> = {}
    const code = formState.kdgroup.trim().toLowerCase()
    if (!code) next.kdgroup = 'Group ID wajib diisi.'
    else if (code.length > 10 && !['administrator', 'pendaftaran'].includes(code)) {
      next.kdgroup = 'Group ID maksimal 10 karakter.'
    }
    if (!formState.nmgroup.trim()) next.nmgroup = 'Nama Group User wajib diisi.'
    return next
  }, [formState.kdgroup, formState.nmgroup])

  const showFieldError = (key: 'kdgroup' | 'nmgroup') =>
    (submitted || touched[key]) ? validationErrors[key] ?? null : null

  const doSubmit = async () => {
    setSubmitted(true)
    const auth = getStoredAuth()
    if (!auth) {
      setError('Belum login (token tidak ditemukan).')
      showError('Belum login', 'Token tidak ditemukan, silakan login ulang.')
      return
    }

    const firstValidationError = validationErrors.kdgroup ?? validationErrors.nmgroup ?? null
    if (firstValidationError) {
      setError(firstValidationError)
      showError('Validasi gagal', firstValidationError)
      return
    }

    const kdgroup = formState.kdgroup.trim()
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

      const payload: AppGroupUserCreateRequest = {
        kdgroup,
        nmgroup,
        ket: formState.keterangan.trim() || null,
        stview: toYNFlag(formState.lihat),
        stinsert: toYNFlag(formState.tambah),
        stupdate: toYNFlag(formState.edit),
        stdelete: toYNFlag(formState.hapus),
        created_by: resolvedUserId,
        updated_by: resolvedUserId,
      }

      await appGroupUserApi.create(auth, payload)
      showSuccess('Berhasil', 'Group user berhasil ditambahkan.', () => {
        closeDialog()
        navigate('/manajemen-user/group-user', { replace: true })
      })
    } catch (e) {
      const message = getErrorMessage(e, 'Gagal menyimpan group user.')
      setError(message)
      showError('Gagal', message)
    } finally {
      setSaving(false)
    }
  }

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

      <SectionCard
        title="Tambah Group User"
        subtitle="Isi data group user dan hak akses dasar (Lihat/Tambah/Edit/Hapus)."
        isDarkMode={isDarkMode}
      >
        {error ? (
          <div className={`mb-4 rounded-lg border px-4 py-3 text-xs font-semibold ${isDarkMode ? 'border-rose-800 bg-rose-950/40 text-rose-200' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="group-kdgroup" className={headerClass}>Group ID</label>
            <input
              id="group-kdgroup"
              value={formState.kdgroup}
              onChange={(e) => {
                const value = e.target.value
                setFormState((p) => ({ ...p, kdgroup: value }))
                if (error) setError(null)
              }}
              onBlur={() => setTouched((p) => ({ ...p, kdgroup: true }))}
              className={inputClass}
              placeholder="contoh: ADM"
              disabled={saving}
            />
            {showFieldError('kdgroup') ? (
              <div className={`mt-1 text-xs ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                {showFieldError('kdgroup')}
              </div>
            ) : null}
          </div>
          <div>
            <label htmlFor="group-nmgroup" className={headerClass}>Nama Group User</label>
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
              placeholder="contoh: Administrator"
              disabled={saving}
            />
            {showFieldError('nmgroup') ? (
              <div className={`mt-1 text-xs ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                {showFieldError('nmgroup')}
              </div>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label className={headerClass}>Akses / Wewenang</label>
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
          </div>

          <div className="md:col-span-2">
            <label htmlFor="group-keterangan" className={headerClass}>Keterangan</label>
            <textarea
              id="group-keterangan"
              maxLength={50}
              value={formState.keterangan}
              onChange={(e) => setFormState((p) => ({ ...p, keterangan: e.target.value }))}
              className={`${inputClass} min-h-[90px]`}
              placeholder="Keterangan tambahan (opsional)"
              disabled={saving}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate('/manajemen-user/group-user')}
            className={`px-4 py-2 rounded-md border text-xs font-bold ${
              isDarkMode ? 'border-slate-600 text-gray-300 hover:bg-slate-800' : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
            disabled={saving}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() =>
              showWarningConfirm('Konfirmasi Simpan', 'Yakin ingin simpan data group user?', () => {
                closeDialog()
                void doSubmit()
              })
            }
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60"
            disabled={saving}
          >
            <Save size={16} /> Simpan
          </button>
        </div>
      </SectionCard>
    </div>
  )
}
