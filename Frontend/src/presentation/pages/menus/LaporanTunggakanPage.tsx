import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { CalendarDays } from 'lucide-react'
import * as XLSX from 'xlsx'
import { appUserMe, getStoredAuth } from '../../../Api/appuser'
import { masterBendaharaApi } from '../../../Api/masterbendahara'
import { masterPegawaiApi } from '../../../Api/masterpegawai'
import { masterUptApi } from '../../../Api/masterupt'
import { reportApi } from '../../../Api/report'
import type { MasterUptRead } from '../../../Api/masterupt'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config/env'
import { AppDialog, SavingOverlay, SectionCard } from '../../../shared/ui'

type SelectOption = {
  value: string
  label: string
  sortLabel?: string
  nip?: string
  pangkat?: string
  golongan?: string
}

type TableCell =
  | string
  | {
      content: string
      colSpan?: number
      styles?: Record<string, unknown>
    }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const normalizeKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

const rowsFromResponse = (payload: unknown): Array<Record<string, unknown>> => {
  if (Array.isArray(payload)) return payload.filter(isRecord)
  if (!isRecord(payload)) return []
  if (Array.isArray(payload.data)) return payload.data.filter(isRecord)
  if (isRecord(payload.data)) {
    if (Array.isArray(payload.data.items)) return payload.data.items.filter(isRecord)
    if (Array.isArray(payload.data.results)) return payload.data.results.filter(isRecord)
    if (Array.isArray(payload.data.rows)) return payload.data.rows.filter(isRecord)
  }
  if (Array.isArray(payload.items)) return payload.items.filter(isRecord)
  if (Array.isArray(payload.results)) return payload.results.filter(isRecord)
  if (Array.isArray(payload.rows)) return payload.rows.filter(isRecord)
  return []
}

const getFirstValue = (row: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const value = row[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim()
  }
  const normalizedEntries = Object.entries(row).map(([key, value]) => [normalizeKey(key), value] as const)
  for (const key of keys) {
    const normalizedKey = normalizeKey(key)
    const value = normalizedEntries.find(([entryKey]) => entryKey === normalizedKey)?.[1]
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

const toInputDate = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const formatPeriodeDisplay = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return value
  return `${match[3]}/${match[2]}/${match[1]}`
}

const monthNames = [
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

const formatTanggalPanjang = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return value
  const monthIndex = Number(match[2]) - 1
  return `${Number(match[3])} ${monthNames[monthIndex] ?? match[2]} ${match[1]}`
}

const toNumber = (value: string | number) =>
  typeof value === 'number' ? value : Number(String(value).replace(/[^\d-]/g, '')) || 0

const formatNumber = (value: number) => (value === 0 ? '-' : new Intl.NumberFormat('id-ID').format(value))

const getRowNoSeri = (row: Record<string, unknown>) => {
  const direct = getFirstValue(row, ['noseri', 'no_seri', 'seri', 'nomorseri', 'nomor_seri'])
  if (direct) return direct
  const notice = getFirstValue(row, ['notice'])
  return notice.length > 2 ? notice.slice(2) : notice
}

const getRowNoSkp = (row: Record<string, unknown>) =>
  getFirstValue(row, ['noskp', 'no_skp', 'skp', 'nomorskp', 'nomor_skp'])

const formatTnkFromJp = (value: string) => {
  const jp = value.trim()
  if (!jp) return ''

  const golongan = jp.match(/\bGol\s+([A-Z0-9-]+)/i)?.[1]?.toUpperCase() ?? ''
  if (golongan === 'DP') return 'DP Pribadi'
  if (golongan === 'C1') return 'C1 Pribadi'
  if (golongan === 'F') return 'F Umum'

  const code = jp.match(/\b(A-1|C-1|C1|DP|F|[A-E])\b/i)?.[1]?.toUpperCase() ?? ''
  const jenis = jp.match(/\(([^)]+)\)/)?.[1]?.trim() ?? ''
  const normalizedJenis = jenis.toLowerCase() === 'pemerintah daerah' ? 'Merah' : jenis

  return [code, normalizedJenis].filter(Boolean).join(' ')
}

const getRowTnk = (row: Record<string, unknown>) => {
  const fromJp = formatTnkFromJp(getFirstValue(row, ['jp']))
  if (fromJp) return fromJp
  return getFirstValue(row, ['jnh', 'tnk', 'tnkb'])
}

const getRowNamaAlamat = (row: Record<string, unknown>) => {
  const nama = getFirstValue(row, ['namabadan'])
  const alamat = getFirstValue(row, ['vwau', 'alamat', 'alamatwp', 'alamat_wajib_pajak'])
  return [nama, alamat].filter(Boolean).join('\n')
}

const getRowNoPolisi = (row: Record<string, unknown>) =>
  getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'nomor_polisi', 'obn'])

const getRowPokok = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['pokok', 'pkb', 'ini', 'pokokpkb', 'pokok_pkb', 'nilai_pokok']))

const getRowDenda = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['denda', 'dendapkb', 'denda_pkb', 'nilai_denda']))

const getRowJumlah = (row: Record<string, unknown>) => {
  const direct = toNumber(getFirstValue(row, ['jumlah', 'total', 'nilai', 'nilairp', 'nilai_rp']))
  return direct || getRowPokok(row) + getRowDenda(row)
}

const getSummaryFisik = (rows: Array<Record<string, unknown>>, keys: string[]) => {
  const row = rows.find((item) => getFirstValue(item, keys))
  return row ? toNumber(getFirstValue(row, keys)) : 0
}

export const LaporanTunggakanPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const periodeInputRef = useRef<HTMLInputElement | null>(null)
  const [jenisPenerimaan, setJenisPenerimaan] = useState('S')
  const [periode, setPeriode] = useState(() => toInputDate(new Date()))
  const [uptOptions, setUptOptions] = useState<MasterUptRead[]>([])
  const [selectedUptId, setSelectedUptId] = useState('')
  const [mengetahui, setMengetahui] = useState('')
  const [mengetahuiOptions, setMengetahuiOptions] = useState<SelectOption[]>([
    { value: '', label: '- Mengetahui -' },
  ])
  const [bendahara, setBendahara] = useState('')
  const [bendaharaOptions, setBendaharaOptions] = useState<SelectOption[]>([
    { value: '', label: '- Bendahara -' },
  ])
  const [paperSize, setPaperSize] = useState('A4')
  const [reportFormat, setReportFormat] = useState('pdf')
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState('')

  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const cellClass = 'px-3 py-2.5 text-left align-middle sm:px-4'
  const labelClass = `${cellClass} w-32 text-xs font-semibold sm:w-[15%] ${
    isDarkMode ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'
  }`
  const fieldClass = `min-w-0 rounded border outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'
  }`
  const selectClass = `${fieldClass} w-full p-2`

  const selectedUptLabel = useMemo(
    () => uptOptions.find((item) => String(item.idupt) === selectedUptId)?.nmupt ?? '',
    [selectedUptId, uptOptions],
  )

  useEffect(() => {
    const controller = new AbortController()

    const loadInitialData = async () => {
      try {
        const auth = getStoredAuth()
        if (!auth) {
          setUptOptions([])
          return
        }

        const [uptResponse, me] = await Promise.all([
          masterUptApi.list(auth, undefined, { signal: controller.signal }),
          appUserMe({
            token: auth.token,
            tokenType: auth.tokenType,
            signal: controller.signal,
          }).catch(() => null),
        ])

        const mapped = uptResponse.filter((item) => Number.isFinite(Number(item.idupt)))

        setUptOptions(mapped)
        const loginUptId = me?.idupt !== undefined && me?.idupt !== null ? String(me.idupt).trim() : ''
        setSelectedUptId(loginUptId || (mapped[0]?.idupt !== undefined ? String(mapped[0].idupt) : ''))
      } catch {
        if (!controller.signal.aborted) setUptOptions([])
      }
    }

    void loadInitialData()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    const loadPegawai = async () => {
      setMengetahui('')
      if (!selectedUptId) {
        setMengetahuiOptions([{ value: '', label: '- Mengetahui -' }])
        return
      }

      try {
        const auth = getStoredAuth()
        if (!auth) {
          setMengetahuiOptions([{ value: '', label: '- Mengetahui -' }])
          return
        }

        const response = await masterPegawaiApi.dropdown(auth, { idupt: selectedUptId }, { signal: controller.signal })
        const mapped = rowsFromResponse(response)
          .map((row): SelectOption | null => {
            const value = getFirstValue(row, ['idpegawai', 'pegawai_id', 'id_pegawai'])
            const label = getFirstValue(row, ['pegawai_nama', 'nama_pegawai', 'namapegawai', 'nama', 'namarek'])
            if (!value || !label) return null
            return {
              value,
              label,
              sortLabel: label,
              nip: getFirstValue(row, ['pegawai_nip', 'nip', 'uid', 'uidpegawai']),
              pangkat: getFirstValue(row, ['pangkat']),
              golongan: getFirstValue(row, ['golongan']),
            }
          })
          .filter((item): item is SelectOption => Boolean(item))
          .sort((a, b) => (a.sortLabel ?? a.label).localeCompare(b.sortLabel ?? b.label, 'id', { sensitivity: 'base' }))
        setMengetahuiOptions([{ value: '', label: '- Mengetahui -' }, ...mapped])
      } catch {
        if (!controller.signal.aborted) setMengetahuiOptions([{ value: '', label: '- Mengetahui -' }])
      }
    }

    void loadPegawai()
    return () => controller.abort()
  }, [selectedUptId])

  useEffect(() => {
    const controller = new AbortController()

    const loadBendahara = async () => {
      setBendahara('')
      if (!selectedUptId) {
        setBendaharaOptions([{ value: '', label: '- Bendahara -' }])
        return
      }

      try {
        const auth = getStoredAuth()
        if (!auth) {
          setBendaharaOptions([{ value: '', label: '- Bendahara -' }])
          return
        }

        const response = await masterBendaharaApi.listByIdupt(
          auth,
          { idupt: selectedUptId, status: '1', pegawai_status: '1' },
          { signal: controller.signal },
        )
        const mapped = rowsFromResponse(response)
          .map((row): SelectOption | null => {
            const value = getFirstValue(row, ['idpegawai', 'pegawai_id', 'id_pegawai'])
            if (!value) return null
            const label =
              getFirstValue(row, ['pegawai_nama', 'nama_pegawai', 'namapegawai', 'nama', 'namarek']) ||
              `Pegawai ${value}`
            return {
              value,
              label,
              sortLabel: label,
              nip: getFirstValue(row, ['pegawai_nip', 'nip', 'uid', 'uidpegawai']),
              pangkat: getFirstValue(row, ['pangkat']),
              golongan: getFirstValue(row, ['golongan']),
            }
          })
          .filter((item): item is SelectOption => Boolean(item))
          .sort((a, b) => (a.sortLabel ?? a.label).localeCompare(b.sortLabel ?? b.label, 'id', { sensitivity: 'base' }))
        setBendaharaOptions([{ value: '', label: '- Bendahara -' }, ...mapped])
      } catch {
        if (!controller.signal.aborted) setBendaharaOptions([{ value: '', label: '- Bendahara -' }])
      }
    }

    void loadBendahara()
    return () => controller.abort()
  }, [selectedUptId])

  const handleCetakData = async () => {
    if (!mengetahui) {
      setReportError('Mengetahui wajib dipilih.')
      return
    }
    if (!bendahara) {
      setReportError('Bendahara wajib dipilih.')
      return
    }

    setReportLoading(true)
    try {
      const auth = getStoredAuth()
      if (!auth) {
        setReportError('Belum login (token tidak ditemukan).')
        return
      }

      const response = await reportApi.rekapPenerimaanTunggakan(auth, {
        p_idtahu: `${jenisPenerimaan}${mengetahui}`,
        p_idpegawai: bendahara,
        p_badan: selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat',
        p_pemda: `Provinsi ${REGION_NAME}`,
        p_alamat: '',
        p_telepon: '',
        p_kota: 'Sofifi',
        p_harini: periode,
        p_cek: 'H',
      })
      const rows = rowsFromResponse(response).sort((a, b) =>
        getFirstValue(a, ['notice']).localeCompare(getFirstValue(b, ['notice']), 'id', {
          numeric: true,
          sensitivity: 'base',
        }),
      )

      if (reportFormat === 'xlsx') {
        const worksheet = XLSX.utils.json_to_sheet(rows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Tunggakan')
        XLSX.writeFile(workbook, `tunggakan-${periode}.xlsx`)
        return
      }

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: paperSize.toLowerCase() as 'a4' | 'letter' | 'legal',
      })
      const pageWidth = doc.internal.pageSize.getWidth()
      const reportTitle =
        jenisPenerimaan === 'P'
          ? 'PENERIMAAN PROVINSI'
          : jenisPenerimaan === 'K'
            ? 'PENERIMAAN OPSEN'
            : 'PENERIMAAN PROVINSI DAN OPSEN'
      const tanggalLabel = formatTanggalPanjang(periode)
      const bendaharaOption = bendaharaOptions.find((item) => item.value === bendahara)
      const mengetahuiOption = mengetahuiOptions.find((item) => item.value === mengetahui)
      const bendaharaLabel = bendaharaOption?.label || '-'
      const mengetahuiLabel = mengetahuiOption?.label || '-'

      const drawMainHeader = () => {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7.8)
        doc.text(`PEMERINTAH PROVINSI ${REGION_NAME}`, pageWidth / 2, 28, { align: 'center' })
        doc.text('BUKU REKAPITULASI PENERIMAAN TUNGGAKAN', pageWidth / 2, 40, { align: 'center' })
        doc.text(reportTitle, pageWidth / 2, 64, { align: 'center' })

        doc.setFontSize(7)
        doc.text('UPTD SAMSAT Penerima', 32, 88)
        doc.text(':', 174, 88)
        doc.text(selectedUptLabel || '-', 184, 88)
        doc.text('Tanggal Penerimaan', 32, 100)
        doc.text(':', 174, 100)
        doc.text(tanggalLabel, 184, 100)
        doc.text('Bendahara Penerima', 32, 112)
        doc.text(':', 174, 112)
        doc.text(bendaharaLabel, 184, 112)
      }

      const total = rows.reduce<{ pokok: number; denda: number; jumlah: number; fisik: number; dendaFisik: number }>(
        (acc, row) => {
          const pokok = getRowPokok(row)
          const denda = getRowDenda(row)
          const jumlah = getRowJumlah(row)
          return {
            pokok: acc.pokok + pokok,
            denda: acc.denda + denda,
            jumlah: acc.jumlah + jumlah,
            fisik: acc.fisik + 1,
            dendaFisik: acc.dendaFisik + (denda !== 0 ? 1 : 0),
          }
        },
        { pokok: 0, denda: 0, jumlah: 0, fisik: 0, dendaFisik: 0 },
      )
      total.fisik = getSummaryFisik(rows, ['fpp'])
      total.dendaFisik = getSummaryFisik(rows, ['fpd'])

      drawMainHeader()
      const tableRows: TableCell[][] =
        rows.length > 0
          ? rows.map((row, index) => [
              String(index + 1),
              getRowNoSeri(row) || '-',
              getRowNoSkp(row) || '-',
              getRowTnk(row) || '-',
              getRowNamaAlamat(row) || '-',
              getRowNoPolisi(row) || '-',
              { content: formatNumber(getRowPokok(row)), styles: { halign: 'right' } },
              { content: formatNumber(getRowDenda(row)), styles: { halign: 'right' } },
              { content: formatNumber(getRowJumlah(row)), styles: { halign: 'right' } },
            ])
          : [['', '', '', '', '', '', '-', '-', '-']]

      tableRows.push([
        { content: 'Jumlah', colSpan: 6, styles: { halign: 'center', fontStyle: 'bold' } },
        { content: formatNumber(total.pokok), styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatNumber(total.denda), styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatNumber(total.jumlah), styles: { halign: 'right', fontStyle: 'bold' } },
      ])

      autoTable(doc, {
        startY: 124,
        head: [['No', 'No.Seri', 'No.SKP', 'TNK', 'Nama /\nAlamat Wajib Pajak', 'No.Polisi', 'Pokok', 'Denda', 'Jumlah']],
        body: tableRows,
        theme: 'grid',
        margin: { left: 32, right: 32, top: 28, bottom: 28 },
        styles: {
          font: 'helvetica',
          fontSize: 6.7,
          cellPadding: { top: 2.6, right: 2.2, bottom: 2.6, left: 2.2 },
          lineWidth: 0.25,
          lineColor: [0, 0, 0],
          textColor: [0, 0, 0],
          valign: 'middle',
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 16 },
          1: { halign: 'center', cellWidth: 38 },
          2: { halign: 'center', cellWidth: 38 },
          3: { halign: 'center', cellWidth: 38 },
          4: { cellWidth: pageWidth - 398 },
          5: { halign: 'center', cellWidth: 55 },
          6: { halign: 'right', cellWidth: 49 },
          7: { halign: 'right', cellWidth: 49 },
          8: { halign: 'right', cellWidth: 49 },
        },
      })

      const detailPages = doc.getNumberOfPages()
      for (let page = 1; page <= detailPages; page += 1) {
        doc.setPage(page)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text(`Hal. ${page} / ${detailPages}`, pageWidth - 32, page === 1 ? 116 : 24, { align: 'right' })
      }

      doc.addPage()
      drawMainHeader()
      const summaryTableWidth = 390
      const summaryMarginLeft = 125
      const summaryStartY = 132
      autoTable(doc, {
        startY: summaryStartY,
        head: [['URAIAN', 'NILAI  ( Rp )', 'FISIK']],
        body: [
          ['Pokok  PKB', { content: formatNumber(total.pokok), styles: { halign: 'right' } }, String(total.fisik)],
          ['Denda  PKB', { content: formatNumber(total.denda), styles: { halign: 'right' } }, String(total.dendaFisik)],
          [
            { content: 'Jumlah', styles: { halign: 'center', fontStyle: 'bold' } },
            { content: formatNumber(total.jumlah), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: '', styles: { halign: 'center', fontStyle: 'bold' } },
          ],
        ],
        theme: 'plain',
        margin: { left: summaryMarginLeft, right: pageWidth - summaryMarginLeft - summaryTableWidth },
        styles: {
          font: 'helvetica',
          fontSize: 8,
          cellPadding: { top: 5.5, right: 4, bottom: 5.5, left: 4 },
          lineWidth: 0,
          textColor: [0, 0, 0],
          valign: 'middle',
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          halign: 'center',
        },
        columnStyles: {
          0: { cellWidth: 185 },
          1: { halign: 'right', cellWidth: 150 },
          2: { halign: 'right', cellWidth: 55 },
        },
        didParseCell: (data) => {
          const horizontalOnly = { top: 0, right: 0, bottom: 0, left: 0 }
          data.cell.styles.lineColor = [0, 0, 0]
          data.cell.styles.lineWidth = horizontalOnly

          if (data.section === 'head') {
            data.cell.styles.lineWidth = { top: 0.45, right: 0, bottom: 0.45, left: 0 }
          }

          if (data.section === 'body' && data.row.index === 1) {
            data.cell.styles.lineWidth = { top: 0, right: 0, bottom: 0.45, left: 0 }
          }

          if (data.section === 'body' && data.row.index === 2) {
            data.cell.styles.lineWidth = { top: 0, right: 0, bottom: 0.35, left: 0 }
            data.cell.styles.lineColor = [190, 190, 190]
          }
        },
      })

      const signatureY = 270
      const leftSignatureX = 155
      const rightSignatureX = pageWidth - 158
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.text('Mengetahui', leftSignatureX, signatureY, { align: 'center' })
      doc.text(formatTanggalPanjang(periode), rightSignatureX, signatureY - 12, { align: 'center' })
      doc.text('Bendahara Penerima', rightSignatureX, signatureY, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.text(mengetahuiLabel, leftSignatureX, signatureY + 72, { align: 'center' })
      doc.text(bendaharaLabel, rightSignatureX, signatureY + 72, { align: 'center' })
      doc.setLineWidth(0.4)
      doc.line(leftSignatureX - 40, signatureY + 76, leftSignatureX + 40, signatureY + 76)
      doc.line(rightSignatureX - 40, signatureY + 76, rightSignatureX + 40, signatureY + 76)
      doc.setFont('helvetica', 'normal')
      const mengetahuiJabatan = [mengetahuiOption?.pangkat, mengetahuiOption?.golongan].filter(Boolean).join('  ')
      const bendaharaJabatan = [bendaharaOption?.pangkat, bendaharaOption?.golongan].filter(Boolean).join('  ')
      doc.text(mengetahuiJabatan || '-', leftSignatureX, signatureY + 88, { align: 'center' })
      doc.text(bendaharaJabatan || '-', rightSignatureX, signatureY + 88, { align: 'center' })
      doc.text(`NIP. ${mengetahuiOption?.nip || '-'}`, leftSignatureX, signatureY + 100, { align: 'center' })
      doc.text(`NIP. ${bendaharaOption?.nip || '-'}`, rightSignatureX, signatureY + 100, { align: 'center' })

      window.open(doc.output('bloburl'), '_blank')
    } catch (error) {
      console.error('Gagal mengambil laporan tunggakan', error)
      setReportError('Gagal membuat laporan tunggakan.')
    } finally {
      setReportLoading(false)
    }
  }

  const closeReportError = () => setReportError('')

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={reportLoading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Penerimaan Tunggakan" className="[&>div]:mb-0">
        <SectionCard title="Penerimaan Tunggakan" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
          <table className="w-full table-fixed border-collapse">
            <tbody>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Jenis penerimaan</th>
                <td className={cellClass}>
                  <select
                    aria-label="Jenis penerimaan"
                    value={jenisPenerimaan}
                    onChange={(event) => setJenisPenerimaan(event.target.value)}
                    className={`${selectClass} max-w-xs`}
                  >
                    <option value="S">Provinsi dan Opsen</option>
                    <option value="P">Penerimaan Provinsi</option>
                    <option value="K">Penerimaan Opsen</option>
                  </select>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Periode</th>
                <td className={cellClass}>
                  <div className="relative w-full max-w-[10rem]">
                    <input
                      type="text"
                      aria-label="Periode"
                      readOnly
                      value={formatPeriodeDisplay(periode)}
                      className={`${fieldClass} w-full py-2 pl-2 pr-10`}
                    />
                    <input
                      ref={periodeInputRef}
                      type="date"
                      value={periode}
                      onChange={(event) => setPeriode(event.target.value)}
                      className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => periodeInputRef.current?.showPicker?.()}
                      className={`absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r border-l focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${borderClass} ${
                        isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-gray-100'
                      }`}
                      aria-label="Pilih tanggal"
                    >
                      <CalendarDays size={16} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Wilayah</th>
                <td className={cellClass}>
                  <select
                    aria-label="Wilayah"
                    value={selectedUptId}
                    onChange={(event) => setSelectedUptId(event.target.value)}
                    className={`${selectClass} max-w-md`}
                    title={selectedUptLabel}
                  >
                    <option value="">UPTD Pengelolaan Pendapatan Daerah Halmahera Barat</option>
                    {uptOptions.map((item) => (
                      <option key={String(item.idupt)} value={String(item.idupt)}>
                        {item.nmupt ?? item.kdupt ?? String(item.idupt)}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>Mengetahui</th>
                <td className={cellClass}>
                  <select
                    aria-label="Mengetahui"
                    value={mengetahui}
                    onChange={(event) => setMengetahui(event.target.value)}
                    className={`${selectClass} max-w-[18rem]`}
                  >
                    {mengetahuiOptions.map((item) => (
                      <option key={item.value || 'empty'} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
              <tr>
                <th scope="row" className={labelClass}>Bendahara</th>
                <td className={cellClass}>
                  <select
                    aria-label="Bendahara"
                    value={bendahara}
                    onChange={(event) => setBendahara(event.target.value)}
                    className={`${selectClass} max-w-[18rem]`}
                  >
                    {bendaharaOptions.map((item) => (
                      <option key={item.value || 'empty'} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            </tbody>
          </table>

          <div className={`flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3 ${borderClass}`}>
            <select
              aria-label="Ukuran kertas"
              value={paperSize}
              onChange={(event) => setPaperSize(event.target.value)}
              className={`${fieldClass} w-20 px-2 py-1 text-xs`}
            >
              <option value="A4">A4</option>
              <option value="Letter">Letter</option>
              <option value="Legal">Legal</option>
            </select>
            <select
              aria-label="Format cetak"
              value={reportFormat}
              onChange={(event) => setReportFormat(event.target.value)}
              className={`${fieldClass} w-28 px-2 py-1 text-xs`}
            >
              <option value="pdf">PDF</option>
              <option value="xlsx">Excel (.xlsx)</option>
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
        open={Boolean(reportError)}
        isDarkMode={isDarkMode}
        title="Gagal"
        message={reportError}
        variant="error"
        onConfirm={closeReportError}
        onClose={closeReportError}
      />
    </div>
  )
}
