import { canExportSkpExcel } from '../../../shared/auth/access'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { CalendarDays } from 'lucide-react'
import * as XLSX from 'xlsx'
import { API_V1_BASE_URL } from '../../../Api/api'
import { getStoredAuth } from '../../../Api/auth'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { masterPegawaiApi, type MasterPegawaiRead } from '../../../Api/masterpegawai'
import { AppDialog, SavingOverlay, SectionCard, type AppDialogVariant } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type PeriodeMode = 'bulanan' | 'harian'
type JenisLaporan = 'penetapan' | 'pembayaran' | 'tunggakan' | 'blanko_batal'

type DialogState = {
  title: string
  message: string
  variant: AppDialogVariant
}

type ReportRow = {
  category: string
  wheelGroup: '4' | '2 dan 3'
  tanggal: string
  skp: string
  nomorSeri: string
  pemilikAlamat: string
  merkTipe: string
  nopolWilayah: string
  masaPajak: string
  ketetapan: number
  denda: number
  pembayaran: number
  sisa: number
  jumlahSkp: number
}

const monthOptions = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

const currentDate = new Date()
const currentYear = currentDate.getFullYear()
const yearOptions = Array.from({ length: 11 }, (_, index) => currentYear - 5 + index)

const toDateInputValue = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const formatDate = (value: string) => {
  const [datePart] = value.split('T')
  const [year, month, day] = datePart.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

const formatLongDate = (value: string) => {
  const [datePart] = value.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  if (!year || !month || !day) return value
  return `${day} ${monthOptions[month - 1]} ${year}`
}

const formatMonthYear = (value: string) => {
  const [datePart] = value.split('T')
  const [year, month] = datePart.split('-').map(Number)
  if (!year || !month) return value
  return `${monthOptions[month - 1].slice(0, 3)} ${year}`
}

const formatDateInput = (value: string) => {
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

const parseDateInput = (value: string) => {
  const match = value.trim().match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/)
  if (!match) return null
  const [, day, month, year] = match
  const parsed = new Date(Number(year), Number(month) - 1, Number(day))
  if (
    parsed.getFullYear() !== Number(year) ||
    parsed.getMonth() !== Number(month) - 1 ||
    parsed.getDate() !== Number(day)
  ) return null
  return `${year}-${month}-${day}`
}

const asNumber = (value: unknown) => {
  const parsed = Number(String(value ?? '').replace(/[^\d.-]/g, ''))
  return Number.isFinite(parsed) ? parsed : 0
}

const formatNumber = (value: number) => new Intl.NumberFormat('id-ID').format(value)

const getValue = (row: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const value = row[key]
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

const rowsFromResponse = (payload: unknown): Record<string, unknown>[] => {
  if (Array.isArray(payload)) return payload.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
  if (!payload || typeof payload !== 'object') return []

  const outer = payload as Record<string, unknown>
  const data = outer.data
  if (Array.isArray(data)) return data as Record<string, unknown>[]
  if (data && typeof data === 'object') {
    const nested = data as Record<string, unknown>
    if (Array.isArray(nested.items)) return nested.items as Record<string, unknown>[]
  }
  if (Array.isArray(outer.items)) return outer.items as Record<string, unknown>[]
  if (Array.isArray(outer.results)) return outer.results as Record<string, unknown>[]
  return []
}

export const LaporanSkpPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const datePickerRef = useRef<HTMLInputElement | null>(null)
  const [jenisLaporan, setJenisLaporan] = useState<JenisLaporan>('penetapan')
  const [periodeMode, setPeriodeMode] = useState<PeriodeMode>('harian')
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(currentYear)
  const [selectedDate, setSelectedDate] = useState(() => toDateInputValue(currentDate))
  const [dateText, setDateText] = useState(() => formatDateInput(toDateInputValue(currentDate)))
  const [selectedKabKotaId, setSelectedKabKotaId] = useState('')
  const [kabKotaOptions, setKabKotaOptions] = useState<MasterKabKota[]>([])
  const [selectedPegawaiId, setSelectedPegawaiId] = useState('')
  const [pegawaiOptions, setPegawaiOptions] = useState<MasterPegawaiRead[]>([])
  const canExportExcel = canExportSkpExcel(jenisLaporan, periodeMode)
  const [reportFormat, setReportFormat] = useState('pdf')
  const [reportLoading, setReportLoading] = useState(false)
  const [dialog, setDialog] = useState<DialogState | null>(null)

  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const cellClass = 'px-3 py-2.5 text-left align-middle sm:px-4'
  const labelClass = `${cellClass} w-32 text-xs font-semibold sm:w-[15%] ${
    isDarkMode ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'
  }`
  const fieldClass = `min-w-0 rounded border outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'
  }`
  const selectClass = `${fieldClass} w-full p-2`

  const selectedKabKota = useMemo(
    () => kabKotaOptions.find((item) => String(item.idkabkota) === selectedKabKotaId),
    [kabKotaOptions, selectedKabKotaId],
  )

  const selectedPegawai = useMemo(
    () => pegawaiOptions.find((item) => String(item.idpegawai) === selectedPegawaiId),
    [pegawaiOptions, selectedPegawaiId],
  )

  useEffect(() => {
    const controller = new AbortController()
    const loadKabKotaOptions = async () => {
      try {
        const kabKotaResponse = await masterKabKotaApi.dropdown(
          { page: 1, limit: 200 },
          { signal: controller.signal },
        )
        setKabKotaOptions(Array.isArray(kabKotaResponse.items) ? kabKotaResponse.items : [])
      } catch {
        if (!controller.signal.aborted) setKabKotaOptions([])
      }
    }
    void loadKabKotaOptions()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    const loadPegawaiOptions = async () => {
      const auth = getStoredAuth()
      if (!auth) return

      try {
        const items = await masterPegawaiApi.dropdown(
          auth,
          { page: 1, limit: 200 },
          { signal: controller.signal },
        )
        if (!controller.signal.aborted) {
          setPegawaiOptions(
            Array.isArray(items)
              ? [...items].sort((a, b) =>
                  String(a.nama ?? '').localeCompare(String(b.nama ?? ''), 'id', {
                    sensitivity: 'base',
                  }),
                )
              : [],
          )
        }
      } catch {
        if (!controller.signal.aborted) setPegawaiOptions([])
      }
    }

    void loadPegawaiOptions()
    return () => controller.abort()
  }, [])

  const handleCetakData = async () => {
    setReportLoading(true)
    try {
      const laporanLabel: Record<JenisLaporan, string> = {
        penetapan: 'Penetapan',
        pembayaran: 'Pembayaran',
        tunggakan: 'Tunggakan',
        blanko_batal: 'Blanko Batal',
      }
      const query = new URLSearchParams({
        laporan: laporanLabel[jenisLaporan],
        periode: periodeMode === 'harian' ? 'Harian' : 'Bulanan',
      })
      if (periodeMode === 'harian') query.set('tanggal', selectedDate)
      else {
        query.set('bulan', String(selectedMonth))
        query.set('tahun', String(selectedYear))
      }
      if (selectedKabKotaId) query.set('idkabkota', selectedKabKotaId)
      if (selectedKabKota?.nmkabkota) query.set('wilayah', selectedKabKota.nmkabkota)
      if (selectedPegawaiId) query.set('idpegawai', selectedPegawaiId)
      if (selectedPegawai?.nama) query.set('penandatangan', selectedPegawai.nama)

      const response = await apiFetchJson<unknown>(
        `${joinUrl(API_V1_BASE_URL, 'report/daftarskp/db')}?${query.toString()}`,
        { method: 'GET' },
      )
      const rows: ReportRow[] = rowsFromResponse(response).map((row) => ({
        category: getValue(row, ['kategori', 'nmjnspendapatan', 'jenis_pendapatan', 'uraian']) || 'Jenis Pendapatan',
        wheelGroup: getValue(row, ['kelompok_roda']) === '2 dan 3' ? '2 dan 3' : '4',
        tanggal: getValue(
          row,
          jenisLaporan === 'pembayaran' || jenisLaporan === 'blanko_batal'
            ? ['tglbayar', 'tanggal_bayar', 'tanggal', 'tglpenetapan']
            : jenisLaporan === 'tunggakan'
              ? ['tgljatuhtempo', 'tanggal_jatuh_tempo', 'tglpenetapan']
              : ['tglpenetapan', 'tanggal', 'tglskp', 'tgl_skp'],
        ),
        skp: getValue(row, ['noskp', 'skp', 'no_skp']),
        nomorSeri: getValue(row, ['nomorseri', 'nomor_seri', 'seri_skp']),
        pemilikAlamat: [
          getValue(row, ['namapemilik', 'pemilik', 'nama_pemilik']),
          getValue(row, ['alamatpemilik', 'alamat', 'alamat_pemilik']),
        ].filter(Boolean).join('\n'),
        merkTipe: [getValue(row, ['merk', 'nmmerk']), getValue(row, ['tipe', 'tipekendaraan'])].filter(Boolean).join('\n'),
        nopolWilayah: getValue(row, ['nopol', 'nopolisi', 'kodepolisi', 'no_polisi']),
        masaPajak: [getValue(row, ['awalskp', 'masa_awal']), getValue(row, ['akhirskp', 'masa_akhir'])]
          .filter(Boolean)
          .map(formatMonthYear)
          .join('\n'),
        ketetapan: asNumber(getValue(row, ['ketetapan', 'jumlah_nominal', 'nilaipajak', 'jumlah'])),
        denda: asNumber(getValue(row, ['denda', 'dendapajak'])),
        pembayaran: asNumber(getValue(row, ['pembayaran', 'jmlbayar', 'jumlah_bayar'])),
        sisa: asNumber(getValue(row, ['sisa', 'sisabayar'])),
        jumlahSkp: asNumber(getValue(row, ['jumlah_skp'])) || 1,
      }))

      if (canExportExcel && reportFormat === 'xlsx') {
        const sheet = XLSX.utils.json_to_sheet(rows.map((row, index) => ({
          No: index + 1,
          'Jenis Pendapatan': row.category,
          'Tanggal Ketetapan': formatDate(row.tanggal),
          SKP: row.skp,
          'Nama Pemilik / Alamat': row.pemilikAlamat.replaceAll('\n', ' - '),
          'Merk / Tipe': row.merkTipe.replaceAll('\n', ' - '),
          'Nomor Polisi / Wilayah': row.nopolWilayah.replaceAll('\n', ' - '),
          'Masa Pajak': row.masaPajak.replaceAll('\n', ' - '),
          Ketetapan: row.ketetapan,
          Denda: row.denda,
          Pembayaran: row.pembayaran,
          Sisa: row.sisa,
        })))
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, sheet, 'Laporan SKP')
        XLSX.writeFile(workbook, 'RPT_DAFT_BLN_PEMBAYARAN.xlsx')
      } else {
        const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [612, 1008] })
        const pageWidth = doc.internal.pageSize.getWidth()
        const pageHeight = doc.internal.pageSize.getHeight()
        const amountKeys = ['ketetapan', 'denda', 'pembayaran', 'sisa'] as const
        const isBlankoReport = jenisLaporan === 'blanko_batal'
        const leadingColumnSpan = isBlankoReport ? 8 : 7
        const tableColumnCount = isBlankoReport ? 12 : 11
        const totalFor = (items: ReportRow[], key: typeof amountKeys[number]) =>
          items.reduce((sum, row) => sum + row[key], 0)
        const dateColumnTitle = jenisLaporan === 'pembayaran' || isBlankoReport
          ? 'Tanggal\nBayar'
          : jenisLaporan === 'tunggakan'
            ? 'Tanggal\nJatuh Tempo'
            : 'Tanggal\nKetetapan'
        const tableHead = [isBlankoReport
          ? ['No.', dateColumnTitle, 'Nomor Seri\nNo.SKP', 'Nomor\nSKP', 'Nama Pemilik / Alamat Pemilik', 'Merk / Tipe', 'Nomor\nPolisi', 'Masa Pajak', 'Ketetapan', 'Denda', 'Pembayaran', 'Sisa']
          : ['No.', dateColumnTitle, 'Nomor\nSKP', 'Nama Pemilik / Alamat Pemilik', 'Merk / Tipe', 'Nomor\nPolisi', 'Masa Pajak', 'Ketetapan', 'Denda', 'Pembayaran', 'Sisa']]
        const sectionRanges: Array<{ start: number; end: number; wheel: string }> = []
        const wheelSections = (['4', '2 dan 3'] as const)
          .map((wheel) => ({ wheel, items: rows.filter((row) => row.wheelGroup === wheel) }))
          .filter((section) => section.items.length > 0)
        if (wheelSections.length === 0) wheelSections.push({ wheel: '4', items: [] })

        wheelSections.forEach((section, sectionIndex) => {
          if (sectionIndex > 0) doc.addPage()
          const startPage = doc.getNumberOfPages()
          const grouped = new Map<string, ReportRow[]>()
          section.items.forEach((row) => grouped.set(row.category, [...(grouped.get(row.category) ?? []), row]))
          const body: unknown[] = []
          grouped.forEach((items, category) => {
            body.push([{ content: category, colSpan: tableColumnCount, styles: { fillColor: [205, 205, 205], fontStyle: 'bold', halign: 'left' } }])
            items.forEach((row, index) => body.push(isBlankoReport
              ? [
                  index + 1, formatDate(row.tanggal), row.nomorSeri || '-', row.skp || '-',
                  row.pemilikAlamat || '-', row.merkTipe || '-', row.nopolWilayah || '-', row.masaPajak || '-',
                  ...amountKeys.map((key) => row[key] ? formatNumber(row[key]) : '-'),
                ]
              : [
                  index + 1, formatDate(row.tanggal), row.skp || '-', row.pemilikAlamat || '-',
                  row.merkTipe || '-', row.nopolWilayah || '-', row.masaPajak || '-',
                  ...amountKeys.map((key) => row[key] ? formatNumber(row[key]) : '-'),
                ]))
            body.push([
              { content: 'Jumlah', colSpan: leadingColumnSpan, styles: { fontStyle: 'bold', halign: 'right' } },
              ...amountKeys.map((key) => ({ content: totalFor(items, key) ? formatNumber(totalFor(items, key)) : '-', styles: { fontStyle: 'bold', halign: 'right' } })),
            ])
          })
          if (!body.length) body.push([{ content: 'Data tidak tersedia', colSpan: tableColumnCount, styles: { halign: 'center' } }])
          body.push([
            { content: `Jumlah ${isBlankoReport ? 'Pembayaran' : laporanLabel[jenisLaporan]} Kendaraan Roda ${section.wheel}`, colSpan: leadingColumnSpan, styles: { fontStyle: 'bold', halign: 'right' } },
            ...amountKeys.map((key) => ({ content: totalFor(section.items, key) ? formatNumber(totalFor(section.items, key)) : '-', styles: { fontStyle: 'bold', halign: 'right' } })),
          ])
          if (sectionIndex === wheelSections.length - 1) {
            body.push([
              { content: 'JUMLAH TOTAL', colSpan: leadingColumnSpan, styles: { fontStyle: 'bold', halign: 'right', lineWidth: 0.7 } },
              ...amountKeys.map((key) => ({ content: totalFor(rows, key) ? formatNumber(totalFor(rows, key)) : '-', styles: { fontStyle: 'bold', halign: 'right', lineWidth: 0.7 } })),
            ])
          }

          autoTable(doc, {
            startY: 74, head: tableHead, body: body as never[],
            styles: { font: 'helvetica', fontSize: 6.5, cellPadding: 2, lineWidth: 0.25, lineColor: [95, 95, 95], valign: 'middle' },
            headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', lineWidth: 0.5 },
            columnStyles: isBlankoReport
              ? {
                  0: { cellWidth: 20, halign: 'center' }, 1: { cellWidth: 55, halign: 'center' },
                  2: { cellWidth: 48, halign: 'center' }, 3: { cellWidth: 45, halign: 'center' },
                  4: { cellWidth: 220, halign: 'center' }, 5: { cellWidth: 125, halign: 'center' },
                  6: { cellWidth: 55, halign: 'center' }, 7: { cellWidth: 62, halign: 'center' },
                  8: { cellWidth: 68, halign: 'right' }, 9: { cellWidth: 68, halign: 'right' },
                  10: { cellWidth: 68, halign: 'right' }, 11: { cellWidth: 68, halign: 'right' },
                }
              : {
                  0: { cellWidth: 20, halign: 'center' }, 1: { cellWidth: 58, halign: 'center' },
                  2: { cellWidth: 45, halign: 'center' }, 3: { cellWidth: 265, halign: 'center' },
                  4: { cellWidth: 145, halign: 'center' }, 5: { cellWidth: 58, halign: 'center' },
                  6: { cellWidth: 68, halign: 'center' }, 7: { cellWidth: 74, halign: 'right' },
                  8: { cellWidth: 74, halign: 'right' }, 9: { cellWidth: 74, halign: 'right' }, 10: { cellWidth: 74, halign: 'right' },
                },
            margin: { left: 32, right: 32, top: 22, bottom: 18 },
          })
          sectionRanges.push({ start: startPage, end: doc.getNumberOfPages(), wheel: section.wheel })
        })

        const tableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
        let signaturePage = doc.getNumberOfPages()
        let signatureY = (tableState.lastAutoTable?.finalY ?? 500) + 24
        if (signatureY > pageHeight - 60) {
          doc.addPage()
          signaturePage = doc.getNumberOfPages()
          signatureY = 54
        }
        doc.setPage(signaturePage)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        const signatureX = pageWidth - 140
        doc.text(formatLongDate(toDateInputValue(currentDate)), signatureX, signatureY, { align: 'center' })
        doc.text(selectedPegawai?.jabatan || 'Penandatangan', signatureX, signatureY + 13, { align: 'center' })
        doc.setFont('helvetica', 'bold')
        doc.text(selectedPegawai?.nama || '-', signatureX, signatureY + 48, { align: 'center' })
        doc.line(signatureX - 55, signatureY + 50, signatureX + 55, signatureY + 50)
        doc.setFont('helvetica', 'normal')
        doc.text(`NIP. ${selectedPegawai?.nip || '-'}`, signatureX, signatureY + 62, { align: 'center' })

        const totalPages = doc.getNumberOfPages()
        sectionRanges.forEach((range) => {
          for (let page = range.start; page <= range.end; page += 1) {
            doc.setPage(page)
            if (page === range.start) {
              doc.setFont('helvetica', 'bold')
              doc.setFontSize(9)
              doc.text('PEMERINTAH PROVINSI ${REGION_NAME}', pageWidth / 2, 22, { align: 'center' })
              const reportTitle = isBlankoReport
                ? `DAFTAR BLANKO SKP BATAL KENDARAAN RODA ${range.wheel}`
                : `DAFTAR ${laporanLabel[jenisLaporan].toUpperCase()} PKB / BBN-KB KENDARAAN RODA ${range.wheel}`
              doc.text(reportTitle, pageWidth / 2, 34, { align: 'center' })
              const showRegionLine = !isBlankoReport || periodeMode === 'bulanan'
              if (showRegionLine) {
                doc.text(`DI ${selectedKabKota?.nmkabkota?.toUpperCase() || 'SEMUA WILAYAH'}`, pageWidth / 2, 46, { align: 'center' })
              }
              const periodY = showRegionLine ? 58 : 46
              doc.text(
                jenisLaporan === 'tunggakan'
                  ? periodeMode === 'harian'
                    ? `PER TANGGAL  :  ${formatLongDate(selectedDate).toUpperCase()}`
                    : `PER BULAN  :  ${monthOptions[selectedMonth - 1].toUpperCase()} ${selectedYear}`
                  : periodeMode === 'harian'
                    ? `TANGGAL  :  ${formatLongDate(selectedDate).toUpperCase()}`
                    : `PERIODE  :  ${monthOptions[selectedMonth - 1].toUpperCase()} ${selectedYear}`,
                pageWidth / 2, periodY, { align: 'center' },
              )
            }
            doc.setFont('helvetica', 'normal')
            doc.setFontSize(6.5)
            doc.text(`Hal. ${page} / ${totalPages}`, pageWidth - 32, page === range.start ? 69 : 15, { align: 'right' })
          }
        })
        window.open(doc.output('bloburl'), '_blank')
      }

      setDialog({ title: 'Berhasil', message: 'Laporan SKP berhasil dibuat.', variant: 'success' })
    } catch (error) {
      setDialog({
        title: 'Gagal',
        message: error instanceof Error ? error.message : 'Gagal mengambil laporan SKP.',
        variant: 'error',
      })
    } finally {
      setReportLoading(false)
    }
  }

  const commitDateText = () => {
    const parsed = parseDateInput(dateText)
    if (parsed) {
      setSelectedDate(parsed)
      setDateText(formatDateInput(parsed))
      return
    }
    setDateText(formatDateInput(selectedDate))
  }

  const closeDialog = () => setDialog(null)

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={reportLoading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Laporan SKP" className="[&>div]:mb-0">
        <SectionCard title="Laporan SKP" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
          <table className="w-full table-fixed border-collapse">
            <tbody>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Laporan</th>
                <td className={cellClass}>
                  <select
                    aria-label="Jenis laporan"
                    value={jenisLaporan}
                    onChange={(event) => setJenisLaporan(event.target.value as JenisLaporan)}
                    className={`${selectClass} max-w-xs`}
                  >
                    <option value="penetapan">Penetapan</option>
                    <option value="pembayaran">Pembayaran</option>
                    <option value="tunggakan">Tunggakan</option>
                    <option value="blanko_batal">Blanko Batal</option>
                  </select>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Periode</th>
                <td className={cellClass}>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Jenis periode"
                      value={periodeMode}
                      onChange={(event) => setPeriodeMode(event.target.value as PeriodeMode)}
                      className={`${selectClass} max-w-[8rem]`}
                    >
                      <option value="harian">Harian</option>
                      <option value="bulanan">Bulanan</option>
                    </select>
                    {periodeMode === 'bulanan' ? (
                      <>
                        <select
                          aria-label="Bulan"
                          value={selectedMonth}
                          onChange={(event) => setSelectedMonth(Number(event.target.value))}
                          className={`${selectClass} max-w-[10rem]`}
                        >
                          {monthOptions.map((month, index) => (
                            <option key={month} value={index + 1}>{month}</option>
                          ))}
                        </select>
                        <select
                          aria-label="Tahun"
                          value={selectedYear}
                          onChange={(event) => setSelectedYear(Number(event.target.value))}
                          className={`${selectClass} max-w-[6rem]`}
                        >
                          {yearOptions.map((year) => (
                            <option key={year} value={year}>{year}</option>
                          ))}
                        </select>
                      </>
                    ) : (
                      <div className="relative w-full max-w-[10rem]">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={dateText}
                          onChange={(event) => setDateText(event.target.value)}
                          onBlur={commitDateText}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') event.currentTarget.blur()
                          }}
                          placeholder="DD/MM/YYYY"
                          maxLength={10}
                          className={`${fieldClass} w-full py-2 pl-2 pr-10 tabular-nums`}
                          aria-label="Tanggal laporan"
                        />
                        <input
                          ref={datePickerRef}
                          type="date"
                          value={selectedDate}
                          onChange={(event) => {
                            setSelectedDate(event.target.value)
                            setDateText(formatDateInput(event.target.value))
                          }}
                          className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
                          tabIndex={-1}
                          aria-hidden="true"
                        />
                        <button
                          type="button"
                          onClick={() => datePickerRef.current?.showPicker?.()}
                          className={`absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r border-l focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${borderClass} ${
                            isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-gray-100'
                          }`}
                          aria-label="Pilih tanggal"
                        >
                          <CalendarDays size={16} aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Wilayah</th>
                <td className={cellClass}>
                  <select
                    aria-label="Wilayah"
                    value={selectedKabKotaId}
                    onChange={(event) => setSelectedKabKotaId(event.target.value)}
                    className={`${selectClass} max-w-[16rem]`}
                  >
                    <option value="">Semua Wilayah</option>
                    {kabKotaOptions.map((item) => (
                      <option key={item.idkabkota} value={item.idkabkota}>{item.nmkabkota}</option>
                    ))}
                  </select>
                </td>
              </tr>
              <tr>
                <th scope="row" className={labelClass}>Penandatangan</th>
                <td className={cellClass}>
                  <select
                    aria-label="Penandatangan"
                    value={selectedPegawaiId}
                    onChange={(event) => setSelectedPegawaiId(event.target.value)}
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
              value={canExportExcel ? reportFormat : 'pdf'}
              onChange={(event) => setReportFormat(event.target.value)}
              className={`${fieldClass} w-28 px-2 py-1 text-xs`}
            >
              <option value="pdf">PDF</option>
              {canExportExcel && <option value="xlsx">Excel (.xlsx)</option>}
            </select>
            <button
              type="button"
              onClick={() => void handleCetakData()}
              disabled={reportLoading}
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
