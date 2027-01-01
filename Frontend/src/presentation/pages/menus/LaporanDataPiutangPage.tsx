import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { rptPiutangApi, type RptPiutangParams } from '../../../Api/rptpiutang'
import { AppDialog, SavingOverlay, SectionCard, type AppDialogVariant } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { createPiutangPdf, downloadPiutangXlsx, type PiutangReportType } from './piutangReport'

type DialogState = { title: string; message: string; variant: AppDialogVariant }
type ReportFormat = 'pdf' | 'xlsx'

const getToday = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const formatDate = (value: string) => {
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

export const LaporanDataPiutangPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const dateInputRef = useRef<HTMLInputElement | null>(null)
  const [reportType, setReportType] = useState<PiutangReportType>('rekapitulasi')
  const [vehicleType, setVehicleType] = useState<RptPiutangParams['kendaraan']>('semua')
  const [loading, setLoading] = useState(false)
  const [kabKotaId, setKabKotaId] = useState('')
  const [reportDate, setReportDate] = useState(getToday)
  const [reportFormat, setReportFormat] = useState<ReportFormat>('pdf')
  const [kabKotaOptions, setKabKotaOptions] = useState<MasterKabKota[]>([])
  const [dialog, setDialog] = useState<DialogState | null>(null)

  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const cellClass = 'px-3 py-2.5 text-left align-middle sm:px-4'
  const labelClass = `${cellClass} w-32 text-xs font-semibold sm:w-[15%] ${
    isDarkMode ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'
  }`
  const fieldClass = `min-w-0 rounded border outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'
  }`
  const selectClass = `${fieldClass} w-full max-w-[16rem] p-2`

  useEffect(() => {
    const controller = new AbortController()
    void masterKabKotaApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal })
      .then((response) => setKabKotaOptions(Array.isArray(response.items) ? response.items : []))
      .catch(() => { if (!controller.signal.aborted) setKabKotaOptions([]) })
    return () => controller.abort()
  }, [])

  const handlePrint = async () => {
    if (loading) return
    if (!reportDate) {
      setDialog({ title: 'Perhatian', message: 'Pilih tanggal laporan terlebih dahulu.', variant: 'warning' })
      return
    }
    const reportWindow = reportFormat === 'pdf' ? window.open('', '_blank') : null
    if (reportWindow) {
      reportWindow.document.title = 'Laporan Piutang'
      reportWindow.document.body.textContent = 'Sedang menyiapkan laporan piutang...'
    }
    setLoading(true)
    try {
      const filename = `RPT_PIUTANG_${reportType === 'rincian' ? 'rinc' : 'rekap'}_${reportDate}`
      const rows = await rptPiutangApi.get({
        tanggal: reportDate,
        jenis: reportType,
        kendaraan: vehicleType,
        idkabkota: kabKotaId ? Number(kabKotaId) : undefined,
      })
      if (rows.length === 0) {
        reportWindow?.close()
        setDialog({ title: 'Informasi', message: 'Tidak ada data piutang sesuai tanggal dan filter yang dipilih.', variant: 'info' })
        return
      }
      if (reportFormat === 'xlsx') {
        downloadPiutangXlsx(reportType, rows, filename)
        return
      }
      const doc = createPiutangPdf(reportType, rows)
      if (reportWindow && !reportWindow.closed) reportWindow.location.replace(String(doc.output('bloburl')))
      else doc.save(`${filename}.pdf`)
    } catch (error) {
      reportWindow?.close()
      setDialog({ title: 'Gagal membuat laporan', message: error instanceof Error ? error.message : 'Data piutang tidak dapat dimuat. Silakan coba kembali.', variant: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const closeDialog = () => setDialog(null)

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={loading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Laporan Data Piutang" className="[&>div]:mb-0">
        <SectionCard title="Piutang dan Penyisihan Piutang" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
          <table className="w-full table-fixed border-collapse">
            <tbody>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Laporan</th>
                <td className={cellClass}>
                  <select
                    aria-label="Jenis laporan piutang"
                    value={reportType}
                    onChange={(event) => setReportType(event.target.value as PiutangReportType)}
                    className={selectClass}
                  >
                    <option value="rekapitulasi">Rekapitulasi</option>
                    <option value="rincian">Rincian</option>
                  </select>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Kendaraan</th>
                <td className={cellClass}>
                  <select
                    aria-label="Kategori kendaraan"
                    value={vehicleType}
                    onChange={(event) => setVehicleType(event.target.value as RptPiutangParams['kendaraan'])}
                    className={selectClass}
                  >
                    <option value="semua">Semua Kendaraan</option>
                    <option value="umum_pribadi">Umum/Pribadi</option>
                    <option value="mobil_bus">Mobil Bus</option>
                    <option value="mobil_beban">Mobil Beban</option>
                    <option value="sepeda_motor">Sepeda Motor</option>
                    <option value="alat_berat">Alat Berat</option>
                  </select>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Wilayah</th>
                <td className={cellClass}>
                  <select
                    aria-label="Wilayah laporan"
                    value={kabKotaId}
                    onChange={(event) => setKabKotaId(event.target.value)}
                    className={selectClass}
                  >
                    <option value="">Semua Wilayah</option>
                    {kabKotaOptions.map((item) => (
                      <option key={item.idkabkota} value={item.idkabkota}>{item.nmkabkota}</option>
                    ))}
                  </select>
                </td>
              </tr>
              <tr>
                <th scope="row" className={labelClass}>Per Tanggal</th>
                <td className={cellClass}>
                  <div className="relative w-full max-w-[10rem]">
                    <input
                      type="text"
                      aria-label="Tanggal laporan"
                      readOnly
                      value={formatDate(reportDate)}
                      className={`${fieldClass} w-full py-2 pl-2 pr-10`}
                    />
                    <input
                      ref={dateInputRef}
                      type="date"
                      value={reportDate}
                      onChange={(event) => setReportDate(event.target.value)}
                      className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => dateInputRef.current?.showPicker?.()}
                      className={`absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r border-l focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${borderClass} ${
                        isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-gray-100'
                      }`}
                      aria-label="Pilih tanggal laporan"
                    >
                      <CalendarDays size={16} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div className={`flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3 ${borderClass}`}>
            <select
              aria-label="Format laporan"
              value={reportFormat}
              onChange={(event) => setReportFormat(event.target.value as ReportFormat)}
              className={`${fieldClass} w-28 px-2 py-1 text-xs`}
            >
              <option value="pdf">PDF</option>
              <option value="xlsx">Excel (.xlsx)</option>
            </select>
            <button
              type="button"
              onClick={() => void handlePrint()}
              disabled={loading}
              className="rounded-md bg-green-600 px-10 py-2 text-xs font-bold tracking-widest text-white shadow-lg transition hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:cursor-wait disabled:opacity-60"
            >
              CETAK DATA
            </button>
          </div>
        </SectionCard>
      </section>

      <AppDialog
        open={Boolean(dialog)}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        variant={dialog?.variant ?? 'info'}
        onConfirm={closeDialog}
        onClose={closeDialog}
      />
    </div>
  )
}
