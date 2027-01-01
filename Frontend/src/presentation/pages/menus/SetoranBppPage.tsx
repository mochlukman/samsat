import { getStoredAccess, isAppUserSuperadmin } from '../../../shared/auth/access'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { getStoredAuth } from '../../../Api/auth'
import { masterBendaharaApi } from '../../../Api/masterbendahara'
import { getSetoranBpp } from '../../../Api/setoranbpp'
import { AppDialog, SectionCard, type AppDialogVariant } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config/env'

const penandatanganMeta: Record<string, { jabatan: string; nip: string }> = {
  'Admin e-SAMSAT': {
    jabatan: 'Mengetahui',
    nip: 'NIP. 000000000000000000',
  },
  'Astuty Djamin': {
    jabatan: 'Mengetahui',
    nip: 'NIP. 19790102 200212 2 002',
  },
  'Rahmat Hidayat': {
    jabatan: 'Mengetahui',
    nip: '',
  },
}

type DialogState = {
  title: string
  message: string
  variant: AppDialogVariant
}

type BendaharaOption = {
  value: string
  label: string
  nip: string
}

type SummaryReportRow = {
  no: string
  tanggalBayar: string
  rekening: string
  uraian: string
  penerimaan: number
  fisik: number
  target: number
  uptd: string
}

type RincianObyekReportRow = {
  nomorBku: string
  tanggalSetor: string
  nomorSts: string
  jumlah: number
  jenisPendapatan: string
  target: number
  uptd: string
}

const getTodayDateValue = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const rowsFromResponse = (payload: unknown): Array<Record<string, unknown>> => {
  if (Array.isArray(payload)) {
    return payload.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
  }

  if (typeof payload === 'object' && payload !== null) {
    const source = payload as { data?: unknown; items?: unknown; results?: unknown }
    if (Array.isArray(source.data)) {
      return source.data.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    }
    if (Array.isArray(source.items)) {
      return source.items.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    }
    if (Array.isArray(source.results)) {
      return source.results.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    }
    return [payload as Record<string, unknown>]
  }

  return []
}

const getFirstValue = (row: Record<string, unknown>, keys: string[]): string => {
  for (const key of keys) {
    const value = row[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }
  return ''
}

const parseNumber = (value: string) => {
  const normalized = value.replace(/[^\d-]/g, '')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

const formatNumberReport = (value: string | number) => {
  const parsed = typeof value === 'number' ? value : parseNumber(String(value))
  return new Intl.NumberFormat('id-ID').format(parsed)
}

const formatPeriodeFileName = (value: string) => {
  if (!value) return 'periode'
  return value.replaceAll('-', '')
}

const formatTanggalFooter = (value?: string) => {
  const source = value ? new Date(value) : new Date()
  if (Number.isNaN(source.getTime())) return value ?? ''
  const months = [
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
  return `${source.getDate()} ${months[source.getMonth()] ?? ''} ${source.getFullYear()}`
}

const formatBulanTahun = (value?: string) => {
  const source = value ? new Date(value) : new Date()
  if (Number.isNaN(source.getTime())) return value ?? ''
  const months = [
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
  return `${months[source.getMonth()] ?? ''} ${source.getFullYear()}`
}

const formatDateDash = (value: string) => {
  if (!value) return ''
  const [datePart] = value.split('T')
  const [year, month, day] = datePart.split('-')
  if (year && month && day) return `${day}-${month}-${year}`
  return value
}

const formatDateLongId = (value: string) => {
  if (!value) return ''
  const [datePart] = value.split('T')
  const [year, month, day] = datePart.split('-')
  if (!year || !month || !day) return value
  const source = new Date(Number(year), Number(month) - 1, Number(day))
  if (Number.isNaN(source.getTime())) return value
  const months = [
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
  return `${source.getDate()} ${months[source.getMonth()] ?? ''} ${source.getFullYear()}`
}

const getStjnsdFilter = (value: string) => {
  switch (value) {
    case 'provinsi':
      return 'P'
    case 'opsen':
      return 'S'
    default:
      return ''
  }
}

const formatElapsedTime = (milliseconds: number) => {
  const totalSeconds = Math.max(1, Math.round(milliseconds / 1000))
  if (totalSeconds < 60) return `${totalSeconds} detik`
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return seconds > 0 ? `${minutes} menit ${seconds} detik` : `${minutes} menit`
}

export const SetoranBppPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [reportLoading, setReportLoading] = useState(false)
  const [reportFormat, setReportFormat] = useState('pdf')
  const [selectedPeriode, setSelectedPeriode] = useState(getTodayDateValue)
  const [showRincianObyek, setShowRincianObyek] = useState(false)
  const [jenisPenerimaan, setJenisPenerimaan] = useState('provinsi')
  const [selectedPenandatangan, setSelectedPenandatangan] = useState('Admin e-SAMSAT')
  const [bendaharaOptions, setBendaharaOptions] = useState<BendaharaOption[]>([
    { value: '', label: '- Bendahara -', nip: '' },
  ])
  const [selectedBendaharaId, setSelectedBendaharaId] = useState('')
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const inputSurfaceClass = isDarkMode
    ? 'bg-slate-900 border-slate-700 text-white'
    : 'bg-white border-gray-300 text-black'
  const fieldClass = `w-full p-2 rounded border focus:ring-2 focus:ring-blue-500 outline-none text-sm ${inputSurfaceClass}`
  const labelClass = `px-4 py-2.5 border-r font-semibold ${isDarkMode ? 'border-slate-600 bg-slate-900/30 text-gray-400' : 'border-gray-200 bg-gray-50 text-gray-500'}`
  const closeDialog = () => setDialog(null)

  const selectedBendahara = useMemo(
    () => bendaharaOptions.find((item) => item.value === selectedBendaharaId) ?? bendaharaOptions[0],
    [bendaharaOptions, selectedBendaharaId],
  )

  const handleCetakData = async () => {
    setReportLoading(true)
    const startedAt = performance.now()
    try {
      const stjnsdFilter = getStjnsdFilter(jenisPenerimaan)
      const response = await getSetoranBpp({
        idbend: selectedBendaharaId ? Number(selectedBendaharaId) : undefined,
        akhirskp: selectedPeriode || undefined,
        tanggal: selectedPeriode || undefined,
        jenispenerimaan: jenisPenerimaan || undefined,
        jenis: stjnsdFilter || undefined,
        stjnsd: stjnsdFilter || undefined,
        rincian: showRincianObyek,
      })
      const rows = rowsFromResponse(response)

      const summaryRows: SummaryReportRow[] = rows.map((row, index) => ({
        no: String(index + 1),
        tanggalBayar: formatDateDash(getFirstValue(row, ['tglbayar', 'tanggal_bayar', 'tanggalbayar', 'tanggal'])),
        rekening: getFirstValue(row, ['rekening', 'kdrek', 'kode_rekening', 'koderek']),
        uraian: getFirstValue(row, ['nmjnspendapatan', 'uraian', 'jenispendapatan', 'jenis_pendapatan']),
        penerimaan: parseNumber(getFirstValue(row, ['penerimaan', 'nilaists', 'jumlah', 'total', 'jumlahbayar'])),
        fisik: parseNumber(getFirstValue(row, ['fisik', 'jumlah_fisik', 'qty', 'count'])),
        target: parseNumber(getFirstValue(row, ['target', 'targetnilai', 'target_pendapatan'])),
        uptd: getFirstValue(row, ['uptd', 'nmupt', 'nama_uptd', 'uptd_penerima']),
      }))

      const rincianRows: RincianObyekReportRow[] = rows.map((row) => ({
        nomorBku: getFirstValue(row, ['nomorbku', 'nomor_bku', 'nobku', 'bku']) || '-',
        tanggalSetor: formatDateLongId(getFirstValue(row, ['tanggalsetor', 'tanggal_setor', 'tglsetor', 'tglbayar'])),
        nomorSts: getFirstValue(row, ['nomorsts', 'nomor_sts', 'nosts', 'idsts']) || '-',
        jumlah: parseNumber(getFirstValue(row, ['jumlah', 'penerimaan', 'nilaists', 'total', 'jumlahbayar'])),
        jenisPendapatan: getFirstValue(row, ['nmjnspendapatan', 'jenispendapatan', 'jenis_pendapatan', 'uraian']),
        target: parseNumber(getFirstValue(row, ['target', 'targetnilai', 'target_pendapatan'])),
        uptd: getFirstValue(row, ['uptd', 'nmupt', 'nama_uptd', 'uptd_penerima']),
      }))

      const totalPenerimaan = summaryRows.reduce((sum, row) => sum + row.penerimaan, 0)
      const totalFisik = summaryRows.reduce((sum, row) => sum + row.fisik, 0)
      const totalRincian = rincianRows.reduce((sum, row) => sum + row.jumlah, 0)
      const totalTarget = (showRincianObyek ? rincianRows : summaryRows).reduce((sum, row) => sum + row.target, 0)
      const reportUptd =
        (showRincianObyek
          ? rincianRows.find((row) => row.uptd)?.uptd
          : summaryRows.find((row) => row.uptd)?.uptd) || 'BADAN PENDAPATAN DAERAH'

      if (reportFormat === 'xlsx') {
        const excelRows = showRincianObyek
          ? rincianRows.map((row) => ({
              'Nomor BKU': row.nomorBku,
              'Tanggal Setor': row.tanggalSetor,
              'Nomor STS': row.nomorSts,
              'Jumlah (Rp)': formatNumberReport(row.jumlah),
            }))
          : summaryRows.map((row) => ({
              No: row.no,
              'Tanggal Bayar': row.tanggalBayar,
              Rekening: row.rekening,
              Uraian: row.uraian,
              'Penerimaan (Rp)': formatNumberReport(row.penerimaan),
              Fisik: row.fisik,
            }))
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(excelRows), showRincianObyek ? 'Rincian Obyek' : 'Penerimaan')
        XLSX.writeFile(workbook, `SETORAN_BPP_${formatPeriodeFileName(selectedPeriode)}.xlsx`)
        setDialog({
          title: 'Berhasil',
          message: `Laporan setoran bpp berhasil dibuat dalam ${formatElapsedTime(
            performance.now() - startedAt,
          )}.`,
          variant: 'success',
        })
        return
      }

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: 'a4',
      })
      const pageWidth = doc.internal.pageSize.getWidth()
      const pageHeight = doc.internal.pageSize.getHeight()
      const marginX = 32
      const tableStartY = showRincianObyek ? 142 : 100
      const tableBody = showRincianObyek
        ? rincianRows.map((row) => [
            row.nomorBku,
            row.tanggalSetor || '-',
            row.nomorSts,
            formatNumberReport(row.jumlah),
          ])
        : summaryRows.map((row) => [
            row.no,
            row.tanggalBayar,
            row.rekening,
            row.uraian,
            formatNumberReport(row.penerimaan),
            String(row.fisik),
          ])

      if (tableBody.length === 0) {
        tableBody.push(showRincianObyek ? ['-', '-', '-', '-'] : ['', '', '', '', '-', '-'])
      }

      autoTable(doc, {
        startY: tableStartY,
        head: showRincianObyek
          ? [['Nomor BKU', 'Tanggal Setor', 'Nomor STS', 'Jumlah\n( Rp )']]
          : [['No.', 'Tanggal\nBayar', 'Rekening', 'Uraian', 'Penerimaan\n( Rp )', 'Fisik']],
        body: tableBody as never[],
        styles: {
          font: 'helvetica',
          fontSize: showRincianObyek ? 8 : 7.2,
          cellPadding: 3,
          overflow: 'linebreak',
          lineWidth: 0.25,
          lineColor: [120, 120, 120],
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [20, 20, 20],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          lineWidth: 0.4,
          lineColor: [70, 70, 70],
        },
        columnStyles: showRincianObyek
          ? {
              0: { cellWidth: 90, halign: 'center' },
              1: { cellWidth: 100, halign: 'center' },
              2: { cellWidth: 170, halign: 'center' },
              3: { cellWidth: 170, halign: 'right' },
            }
          : {
              0: { cellWidth: 22, halign: 'center' },
              1: { cellWidth: 74, halign: 'center' },
              2: { cellWidth: 78, halign: 'center' },
              3: { cellWidth: 244 },
              4: { cellWidth: 82, halign: 'right' },
              5: { cellWidth: 44, halign: 'center' },
            },
        margin: { left: marginX, right: marginX, top: tableStartY, bottom: showRincianObyek ? 210 : 92 },
      })

      const tableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }

      const leftMeta = penandatanganMeta[selectedPenandatangan] ?? {
        jabatan: 'Mengetahui',
        nip: '',
      }

      const totalPages = doc.getNumberOfPages()
      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page)
        const metaLabelX = marginX
        const metaColonX = metaLabelX + 112
        const metaValueX = metaColonX + 8
        const centerX = pageWidth / 2

        if (page === 1) {
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)
          doc.text(`PEMERINTAH PROVINSI ${REGION_NAME}`, centerX, 27, { align: 'center' })

          if (showRincianObyek) {
            doc.text('BUKU PENERIMAAN DAN PENYETORAN', centerX, 38, { align: 'center' })
            doc.text('BENDAHARA PENERIMAAN', centerX, 49, { align: 'center' })
            doc.text('PER RINCIAN OBYEK PENERIMAAN', centerX, 60, { align: 'center' })
          } else {
            doc.text('BUKU PENERIMAAN PROVINSI DAN OPSEN', centerX, 38, { align: 'center' })
          }

          doc.setFont('helvetica', 'bold')
          doc.setFontSize(7.4)
          doc.text('UPTD SAMSAT Penerima', metaLabelX, showRincianObyek ? 84 : 57)
          doc.text(':', metaColonX, showRincianObyek ? 84 : 57)
          doc.text(reportUptd, metaValueX, showRincianObyek ? 84 : 57)

          doc.text('Periode Penerimaan', metaLabelX, showRincianObyek ? 98 : 70)
          doc.text(':', metaColonX, showRincianObyek ? 98 : 70)
          doc.text(formatBulanTahun(selectedPeriode), metaValueX, showRincianObyek ? 98 : 70)

          doc.text('Bendahara Penerimaan', metaLabelX, showRincianObyek ? 112 : 83)
          doc.text(':', metaColonX, showRincianObyek ? 112 : 83)
          doc.text(selectedBendahara?.label || '-', metaValueX, showRincianObyek ? 112 : 83)

          if (showRincianObyek) {
            doc.text('Jenis Pendapatan', metaLabelX, 126)
            doc.text(':', metaColonX, 126)
            doc.text(rincianRows.find((row) => row.jenisPendapatan)?.jenisPendapatan || '-', metaValueX, 126)
            doc.text('Target Pendapatan', metaLabelX, 140)
            doc.text(':', metaColonX, 140)
            doc.text(`Rp. ${formatNumberReport(totalTarget)}`, metaValueX, 140)
          }
        }

        if (!showRincianObyek) {
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7)
          doc.text(`Hal. ${page} / ${totalPages}`, pageWidth - marginX, 93, { align: 'right' })
        }
      }

      doc.setPage(totalPages)

      if (showRincianObyek) {
        const summaryX = 286
        const amountX = pageWidth - marginX
        const summaryY = (tableState.lastAutoTable?.finalY ?? tableStartY) + 18
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.text('Jumlah Bulan Ini', summaryX, summaryY)
        doc.text('Jumlah s.d. Bulan Lalu', summaryX, summaryY + 16)
        doc.text('Jumlah s.d. Bulan Ini', summaryX, summaryY + 32)
        doc.text('Rp.', summaryX + 186, summaryY)
        doc.text('Rp.', summaryX + 186, summaryY + 16)
        doc.text('Rp.', summaryX + 186, summaryY + 32)
        doc.text(totalRincian > 0 ? formatNumberReport(totalRincian) : '-', amountX, summaryY, { align: 'right' })
        doc.text('-', amountX, summaryY + 16, { align: 'right' })
        doc.text(totalRincian > 0 ? formatNumberReport(totalRincian) : '-', amountX, summaryY + 32, { align: 'right' })
      } else {
        const finalY = tableState.lastAutoTable?.finalY ?? tableStartY
        const totalY = finalY + 13
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7.2)
        doc.text('Jumlah', marginX + 210, totalY)
        doc.text(formatNumberReport(totalPenerimaan), pageWidth - marginX - 46, totalY, { align: 'right' })
        doc.text(formatNumberReport(totalFisik), pageWidth - marginX - 12, totalY, { align: 'center' })

        doc.text('Jumlah s.d. Bulan Lalu', marginX + 210, totalY + 26)
        doc.text('Jumlah s.d. Hari Ini ' + formatTanggalFooter(selectedPeriode), marginX + 210, totalY + 42)
        doc.text('-', pageWidth - marginX, totalY + 26, { align: 'right' })
        doc.text(formatNumberReport(totalPenerimaan), pageWidth - marginX, totalY + 42, { align: 'right' })
      }

      if (!showRincianObyek) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.2)
        doc.text(formatTanggalFooter(selectedPeriode), 442, pageHeight - 105, { align: 'center' })
        doc.text('Bendahara Penerima', 442, pageHeight - 92, { align: 'center' })
        doc.text(leftMeta.jabatan, 160, pageHeight - 92, { align: 'center' })

        doc.setFont('helvetica', 'bold')
        doc.text(selectedPenandatangan, 160, pageHeight - 42, { align: 'center' })
        doc.text(selectedBendahara?.label || '-', 442, pageHeight - 42, { align: 'center' })
        doc.setLineWidth(0.4)
        doc.line(102, pageHeight - 40, 218, pageHeight - 40)
        doc.line(384, pageHeight - 40, 500, pageHeight - 40)

        doc.setFont('helvetica', 'normal')
        doc.text(leftMeta.nip || '', 160, pageHeight - 28, { align: 'center' })
        doc.text(selectedBendahara?.nip || '', 442, pageHeight - 28, { align: 'center' })
      }

      window.open(doc.output('bloburl'), '_blank')
      setDialog({
        title: 'Berhasil',
        message: `Laporan setoran bpp berhasil ditampilkan dalam ${formatElapsedTime(
          performance.now() - startedAt,
        )}.`,
        variant: 'success',
      })
    } catch {
      setDialog({
        title: 'Gagal',
        message: 'Gagal mengambil report untuk dicetak.',
        variant: 'error',
      })
    } finally {
      setReportLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    const loadBendahara = async () => {
      try {
        const auth = getStoredAuth()
        if (!auth) {
          setBendaharaOptions([{ value: '', label: '- Bendahara -', nip: '' }])
          return
        }

        const items = await masterBendaharaApi.list(auth, { own_only: true, limit: 200 }, {
          signal: controller.signal,
        })
        const nextOptions = items
          .map((item) => {
            const value = getFirstValue(item, ['idbend', 'id'])
            const label = getFirstValue(item, ['namarek', 'nama'])
            if (!value || !label) return null
            return {
              value,
              label,
              nip: getFirstValue(item, ['nip', 'uid', 'uidpegawai']),
            }
          })
          .filter((item): item is BendaharaOption => Boolean(item))
        setBendaharaOptions([{ value: '', label: '- Bendahara -', nip: '' }, ...nextOptions])
      } catch {
        setBendaharaOptions([{ value: '', label: '- Bendahara -', nip: '' }])
      }
    }

    void loadBendahara()
    return () => controller.abort()
  }, [])

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <section aria-label="Bpp Bendahara" className="[&>div]:mb-0">
      <SectionCard title="Bpp Bendahara" subtitle="Informasi penerimaan bendahara dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
      <div className="relative">
        {reportLoading && (
          <div
            className={`absolute inset-0 z-10 flex items-center justify-center rounded-md ${
              isDarkMode ? 'bg-slate-950/45' : 'bg-white/55'
            }`}
            role="status"
            aria-live="polite"
          >
            <div
              className={`flex items-center gap-3 rounded-md border px-4 py-3 shadow-md ${
                isDarkMode
                  ? 'border-slate-500 bg-slate-800 text-slate-100'
                  : 'border-gray-300 bg-white text-gray-800'
              }`}
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              <span className="text-xs font-semibold">Sedang memproses laporan...</span>
            </div>
          </div>
        )}
        <div className={`grid grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[180px_minmax(0,1fr)] text-xs ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <div className={labelClass}>
            Jenis
          </div>
          <div className="px-2 py-1.5">
            <select
            aria-label="Jenis penerimaan"
              value={jenisPenerimaan}
              onChange={(event) => setJenisPenerimaan(event.target.value)}
              className={`${fieldClass} max-w-[400px]`}
            >
              <option value="provinsi_opsen">Provinsi dan Opsen</option>
              <option value="provinsi">Penerimaan Provinsi</option>
              <option value="opsen">Penerimaan Opsen</option>
            </select>
          </div>
        </div>

        <div className={`grid grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[180px_minmax(0,1fr)] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <div className={labelClass}>
            Tanggal
          </div>
          <div className="px-2 py-1.5 flex flex-wrap items-center gap-3">
            <input
              id="bpp-tanggal"
              type="date"
              value={selectedPeriode}
              onChange={(event) => setSelectedPeriode(event.target.value)}
              aria-label="Tanggal"
              className={`${fieldClass} max-w-[180px]`}
              style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
            />
            <label className={`inline-flex items-center gap-1.5 text-xs ${isDarkMode ? 'text-slate-100' : 'text-gray-700'}`}>
              <input
                type="checkbox"
                checked={showRincianObyek}
                onChange={(event) => setShowRincianObyek(event.target.checked)}
                className={`h-4 w-4 accent-blue-600 border ${isDarkMode ? 'border-slate-500 bg-slate-900' : 'border-gray-400 bg-white'}`}
              />
              <span>Rincian Obyek</span>
            </label>
          </div>
        </div>

        <div className={`grid grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[180px_minmax(0,1fr)] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <div className={labelClass}>
            Mengetahui
          </div>
          <div className="px-2 py-1.5">
            <select
            aria-label="Penanda tangan"
              value={selectedPenandatangan}
              onChange={(event) => setSelectedPenandatangan(event.target.value)}
              className={`${fieldClass} max-w-[400px]`}
            >
              <option>Admin e-SAMSAT</option>
              <option>Astuty Djamin</option>
              <option>Rahmat Hidayat</option>
            </select>
          </div>
        </div>

        <div className={`grid grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[180px_minmax(0,1fr)] text-xs border-y ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <div className={labelClass}>
            Bendahara
          </div>
          <div className="px-2 py-1.5">
            <select
            aria-label="Bendahara"
              value={selectedBendaharaId}
              onChange={(event) => setSelectedBendaharaId(event.target.value)}
              className={`${fieldClass} max-w-[400px]`}
            >
              {bendaharaOptions.map((item) => (
                <option key={item.value || 'empty'} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap justify-end items-center gap-2 px-4 py-3">
          <select
            value={reportFormat}
            onChange={(event) => setReportFormat(event.target.value)}
            aria-label="Format cetak"
            style={{ width: 112 }}
            className={`${fieldClass} h-7 min-w-0 px-2 py-0 text-xs`}
          >
            <option value="pdf">pdf</option>
            <option value="xlsx">xlsx</option>
          </select>
          <button
            type="button"
            onClick={() => void handleCetakData()}
            disabled={reportLoading || (!selectedBendaharaId && !isAppUserSuperadmin(getStoredAccess()?.kdgroup))}
            className="inline-flex items-center justify-center gap-2 px-10 py-2 rounded-md text-xs font-bold tracking-widest text-white shadow-lg transition bg-green-600 hover:bg-green-700 disabled:cursor-wait disabled:opacity-60"
          >
            {reportLoading && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            )}
            <span>{reportLoading ? 'MEMPROSES...' : 'CETAK DATA'}</span>
          </button>
        </div>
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
