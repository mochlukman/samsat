import { ChevronLeft } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { penagihan, type Pegawai } from '../../../../Api/penagihan'
import { SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'
import { reportPdf } from '../../menus/penagihanPdf'

const roles = ['Dibuat oleh', 'Mengetahui', 'Menyetujui'] as const

export const FormLaporanBulananPenagihan = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [employees, setEmployees] = useState<Pegawai[]>()
  const [printing, setPrinting] = useState(false)
  const [error, setError] = useState('')
  const currentMonth = new Date().toLocaleDateString('sv-SE').slice(0, 7)

  useEffect(() => {
    const controller = new AbortController()
    penagihan.employees(controller.signal).then((rows) => {
      if (controller.signal.aborted) return
      setEmployees(rows)
      if (!rows.length) setError('Tidak ada pegawai yang tersedia untuk menandatangani laporan.')
    }).catch((err) => {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Daftar pegawai gagal dimuat.')
      }
    })
    return () => controller.abort()
  }, [])

  async function printReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const month = String(form.get('month'))
    const [creator, known, approved] = roles.map((role) =>
      employees?.find((employee) => String(employee.idpegawai) === form.get(role)),
    )
    if (!creator) return

    // Buka tab saat klik agar browser mengizinkannya sebelum permintaan API selesai.
    const preview = window.open('', '_blank')
    if (!preview) {
      setError('Izinkan pop-up untuk situs ini, lalu klik Cetak Data kembali.')
      return
    }
    setError('')
    setPrinting(true)
    try {
      preview.document.title = 'Laporan Bulanan Penagihan'
      preview.document.body.textContent = 'Menyiapkan laporan…'
      const rows = await penagihan.report(month)
      if (!rows.length) throw new Error('Tidak ada surat pada bulan ini.')
      if (preview.closed) return
      const url = URL.createObjectURL(reportPdf(rows, month, creator, known, approved))
      preview.location.replace(url)
      const timer = window.setInterval(() => {
        if (preview.closed) {
          URL.revokeObjectURL(url)
          window.clearInterval(timer)
        }
      }, 2000)
    } catch (err) {
      preview.close()
      setError(err instanceof Error ? err.message : 'Laporan gagal dibuat.')
    } finally {
      setPrinting(false)
    }
  }

  const border = isDarkMode ? 'border-slate-600' : 'border-gray-300'
  const labelClass = `flex items-center px-4 py-2.5 text-xs font-semibold ${isDarkMode
    ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'}`
  const fieldClass = `w-full min-w-0 rounded border p-2 outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode
    ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'}`

  return (
    <form className="-mb-6 -mt-3 text-sm" onSubmit={printReport}>
      <SectionCard
        title="Laporan Bulanan Penagihan"
        subtitle="Pilih bulan surat dan penandatangan laporan."
        isDarkMode={isDarkMode}
        noPadding
      >
        <fieldset disabled={printing} className="grid min-w-0 lg:grid-cols-2">
          {['Bulan surat', ...roles].map((label, index) => (
            <label
              key={label}
              className={`grid min-w-0 border-b sm:grid-cols-[30%_minmax(0,1fr)] ${border}`}
            >
              <span className={labelClass}>{label}{index < 2 && ' *'}</span>
              <span className="min-w-0 px-4 py-2.5">
                {index === 0 ? (
                  <input
                    type="month"
                    name="month"
                    className={fieldClass}
                    defaultValue={currentMonth}
                    max={currentMonth}
                    required
                  />
                ) : (
                  <select name={label} className={fieldClass} required={index === 1} disabled={!employees?.length}>
                    <option value="">{!employees && !error ? 'Memuat pegawai…' : 'Pilih pegawai'}</option>
                    {employees?.map((employee) => (
                      <option key={employee.idpegawai} value={employee.idpegawai}>
                        {employee.nama} • {employee.nip}
                      </option>
                    ))}
                  </select>
                )}
              </span>
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="px-4 pt-3 text-red-500">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 px-4 py-3">
          <button
            type="submit"
            disabled={printing || !employees?.length}
            className="rounded-md bg-green-600 px-10 py-2 text-xs font-bold uppercase tracking-widest text-white shadow-lg transition hover:bg-green-700 disabled:opacity-60"
          >
            {printing ? 'Menyiapkan…' : 'Cetak Data'}
          </button>
          <button
            type="button"
            disabled={printing}
            onClick={() => navigate('/transaksi/transaksi-penagihan', { state, replace: true })}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 font-bold uppercase transition-colors ${isDarkMode
              ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
              : 'text-gray-600 hover:bg-gray-100 hover:text-blue-600'}`}
          >
            <ChevronLeft size={18} aria-hidden="true" /> Kembali
          </button>
        </div>
      </SectionCard>
    </form>
  )
}
