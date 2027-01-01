import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { getStoredAuth } from '../../../Api/auth'
import { masterPegawaiApi, type MasterPegawaiRead } from '../../../Api/masterpegawai'
import { rptRekapitulasiApi, type RptRekapitulasiItem } from '../../../Api/rptrekapitulasi'
import { AppDialog, SavingOverlay, SectionCard, type AppDialogVariant } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config/env'

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
type DialogState = { title: string; message: string; variant: AppDialogVariant }
type AmountKey = 'penetapan' | 'penerimaan' | 'tunggakan'

const asNumber = (value: number | string) => Number.isFinite(Number(value)) ? Number(value) : 0
const sumRows = (rows: RptRekapitulasiItem[], key: AmountKey) => rows.reduce((sum, row) => sum + asNumber(row[key]), 0)
const formatAmount = (value: number) => {
  if (value === 0) return '-'
  const amount = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.abs(value))
  return value < 0 ? `(${amount})` : amount
}
const formatPrintDate = () => {
  const value = new Date()
  return `${value.getDate()} ${MONTHS[value.getMonth()]} ${value.getFullYear()}`
}

export const LaporanRekapitulasiPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const currentYear = new Date().getFullYear()
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year, setYear] = useState(currentYear)
  const [onlyWithValue, setOnlyWithValue] = useState(false)
  const [pegawaiId, setPegawaiId] = useState('')
  const [pegawaiOptions, setPegawaiOptions] = useState<MasterPegawaiRead[]>([])
  const [format, setFormat] = useState<'pdf' | 'xlsx'>('pdf')
  const [loading, setLoading] = useState(false)
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const years = useMemo(() => Array.from({ length: currentYear - 2009 }, (_, index) => currentYear + 1 - index), [currentYear])
  const pegawai = pegawaiOptions.find((item) => String(item.idpegawai) === pegawaiId)
  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const cellClass = 'px-3 py-2.5 text-left align-middle sm:px-4'
  const labelClass = `${cellClass} w-32 text-xs font-semibold sm:w-[15%] ${
    isDarkMode ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'
  }`
  const fieldClass = `min-w-0 rounded border outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'
  }`
  const selectClass = `${fieldClass} w-full p-2`

  useEffect(() => {
    const controller = new AbortController()
    const auth = getStoredAuth()
    if (!auth) return () => controller.abort()
    void masterPegawaiApi.dropdown(auth, { page: 1, limit: 200 }, { signal: controller.signal })
      .then((items) => {
        setPegawaiOptions(items)
        setPegawaiId((selected) => {
          if (selected && items.some((item) => String(item.idpegawai) === selected)) return selected
          const preferred = items.find((item) => item.nama?.trim().toLowerCase() === 'admin e-samsat')
          return String(preferred?.idpegawai ?? items[0]?.idpegawai ?? '')
        })
      })
      .catch(() => { if (!controller.signal.aborted) setPegawaiOptions([]) })
    return () => controller.abort()
  }, [])

  const createPdf = (rows: RptRekapitulasiItem[]) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
    const grouped = new Map<string, RptRekapitulasiItem[]>()
    rows.forEach((row) => grouped.set(row.wilayah, [...(grouped.get(row.wilayah) ?? []), row]))
    const groups = [...grouped.entries()]
    const drawHeader = (wilayah: string) => {
      const center = doc.internal.pageSize.getWidth() / 2
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9)
      doc.text(`PEMERINTAH PROVINSI ${REGION_NAME}`, center, 28, { align: 'center' })
      doc.text('REKAPITULASI PENETAPAN, PENERIMAAN DAN TUNGGAKAN', center, 40, { align: 'center' })
      doc.text(`JANUARI S.D. ${MONTHS[month - 1].toUpperCase()} ${year}`, center, 52, { align: 'center' })
      doc.text(wilayah.toUpperCase(), center, 64, { align: 'center' })
    }
    const tableOptions = (wilayah: string) => ({
      startY: 76,
      head: [['No.', 'Rekening', 'Jenis Pendapatan', 'Penetapan', 'Penerimaan', 'Tunggakan']],
      margin: { left: 20, right: 20, top: 76, bottom: 34 },
      styles: { font: 'helvetica', fontSize: 6.5, cellPadding: 2, lineWidth: 0.25, lineColor: [85, 85, 85] as [number, number, number] },
      headStyles: { fillColor: [255, 255, 255] as [number, number, number], textColor: [0, 0, 0] as [number, number, number], fontStyle: 'bold' as const, halign: 'center' as const },
      columnStyles: { 0: { cellWidth: 28, halign: 'center' as const }, 1: { cellWidth: 78 }, 2: { cellWidth: 215 }, 3: { cellWidth: 78, halign: 'right' as const }, 4: { cellWidth: 78, halign: 'right' as const }, 5: { cellWidth: 78, halign: 'right' as const } },
      didDrawPage: () => drawHeader(wilayah),
    })

    if (groups.length === 0) {
      drawHeader('SEMUA WILAYAH')
      autoTable(doc, { ...tableOptions('SEMUA WILAYAH'), body: [['', '', 'Data tidak tersedia', '-', '-', '-']] })
    }
    groups.forEach(([wilayah, items], groupIndex) => {
      if (groupIndex > 0) doc.addPage()
      const body: Array<Array<string | number>> = items.map((row, index) => [index + 1, row.rekening || '-', row.jenis_pendapatan || '-', formatAmount(asNumber(row.penetapan)), formatAmount(asNumber(row.penerimaan)), formatAmount(asNumber(row.tunggakan))])
      body.push(['', '', 'Jumlah', formatAmount(sumRows(items, 'penetapan')), formatAmount(sumRows(items, 'penerimaan')), formatAmount(sumRows(items, 'tunggakan'))])
      if (groupIndex === groups.length - 1) body.push(['', '', 'JUMLAH TOTAL', formatAmount(sumRows(rows, 'penetapan')), formatAmount(sumRows(rows, 'penerimaan')), formatAmount(sumRows(rows, 'tunggakan'))])
      autoTable(doc, { ...tableOptions(wilayah), body })
    })
    const pageCount = doc.getNumberOfPages()
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5)
      doc.text(`Hal. ${page} / ${pageCount}`, 575, 72, { align: 'right' })
    }
    doc.setPage(pageCount); doc.setFontSize(7)
    doc.text(formatPrintDate(), 470, 785, { align: 'center' })
    doc.text(pegawai?.jabatan || 'Penandatangan', 470, 797, { align: 'center' })
    doc.setFont('helvetica', 'bold'); doc.text(pegawai?.nama || '-', 470, 824, { align: 'center' })
    doc.setFont('helvetica', 'normal'); doc.text(pegawai?.nip ? `NIP. ${pegawai.nip}` : 'NIP. -', 470, 835, { align: 'center' })
    window.open(doc.output('bloburl'), '_blank')
  }

  const handlePrint = async () => {
    setLoading(true)
    try {
      const rows = await rptRekapitulasiApi.get({ bulan: month, tahun: year, hanya_bernilai: onlyWithValue, idpegawai: pegawaiId ? Number(pegawaiId) : undefined })
      if (format === 'xlsx') {
        const sheet = XLSX.utils.json_to_sheet(rows.map((row, index) => ({ No: index + 1, Wilayah: row.wilayah, Rekening: row.rekening, 'Jenis Pendapatan': row.jenis_pendapatan, Penetapan: asNumber(row.penetapan), Penerimaan: asNumber(row.penerimaan), Tunggakan: asNumber(row.tunggakan) })))
        const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, sheet, 'Rekapitulasi'); XLSX.writeFile(workbook, `RPT_RPPT_${month}_${year}.xlsx`)
      } else createPdf(rows)
      setDialog({ title: 'Berhasil', message: 'Laporan rekapitulasi berhasil dibuat.', variant: 'success' })
    } catch (error) {
      setDialog({ title: 'Gagal', message: error instanceof Error ? error.message : 'Gagal membuat laporan rekapitulasi.', variant: 'error' })
    } finally { setLoading(false) }
  }

  const closeDialog = () => setDialog(null)

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={loading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Laporan Rekapitulasi" className="[&>div]:mb-0">
        <SectionCard title="Rekapitulasi" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
          <table className="w-full table-fixed border-collapse">
            <tbody>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Periode</th>
                <td className={cellClass}>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Bulan laporan"
                      value={month}
                      onChange={(event) => setMonth(Number(event.target.value))}
                      className={`${selectClass} max-w-[10rem]`}
                    >
                      {MONTHS.map((name, index) => (
                        <option key={name} value={index + 1}>{name}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Tahun laporan"
                      value={year}
                      onChange={(event) => setYear(Number(event.target.value))}
                      className={`${selectClass} max-w-[6rem]`}
                    >
                      {years.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={onlyWithValue}
                        onChange={(event) => setOnlyWithValue(event.target.checked)}
                        className="h-4 w-4 shrink-0 accent-blue-600 focus-visible:outline-blue-500"
                      />
                      Cetak yang memiliki nilai saja
                    </label>
                  </div>
                </td>
              </tr>
              <tr>
                <th scope="row" className={labelClass}>Penandatangan</th>
                <td className={cellClass}>
                  <select
                    aria-label="Penandatangan"
                    value={pegawaiId}
                    onChange={(event) => setPegawaiId(event.target.value)}
                    className={`${selectClass} max-w-[16rem]`}
                  >
                    <option value="">- Penandatangan -</option>
                    {pegawaiOptions.map((item) => (
                      <option key={item.idpegawai} value={item.idpegawai}>
                        {item.nama || `Pegawai ${item.idpegawai}`}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            </tbody>
          </table>

          <div className={`flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3 ${borderClass}`}>
            <select
              aria-label="Format cetak"
              value={format}
              onChange={(event) => setFormat(event.target.value as 'pdf' | 'xlsx')}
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
