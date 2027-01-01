import type { CellDef } from 'jspdf-autotable'
import type {
  SuratTagihanCetakLaporanParams,
  SuratTagihanCetakLaporanResponse,
  SuratTagihanLaporanRekapRewardData,
  SuratTagihanLaporanRincianData,
} from '../../../../Api/surat-tagihan'
import { REGION_NAME } from '../../../../shared/config/env'
import type { OfficeCell, OfficeReport, OfficeRow } from '../form-setoran-pajak/exportSetoranPajak'

export type LaporanOutputFormat = 'pdf' | 'xlsx' | 'docx'

type Signer = { nama?: string | null; nip?: string | null }
type LaporanData = SuratTagihanCetakLaporanResponse['data']

const numberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const dateFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric',
})
const monthFormat = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Jakarta', year: 'numeric', month: 'numeric' })

export const previousMonth = (today = new Date()) => {
  const parts = monthFormat.formatToParts(today)
  const year = Number(parts.find(({ type }) => type === 'year')?.value)
  const monthIndex = Number(parts.find(({ type }) => type === 'month')?.value) - 1
  return {
    start: new Date(Date.UTC(year, monthIndex - 1, 1)).toISOString().slice(0, 10),
    end: new Date(Date.UTC(year, monthIndex, 0)).toISOString().slice(0, 10),
  }
}

const longDate = (value: string) => dateFormat.format(new Date(`${value.slice(0, 10)}T00:00:00Z`))
const shortDate = (value: string) => /^\d{4}-\d{2}-\d{2}/.test(value)
  ? `${value.slice(8, 10)}-${value.slice(5, 7)}-${value.slice(2, 4)}`
  : value

const taxYears = (period: string): number | string => {
  // The source report counts year boundaries between the two tax dates.
  const range = /^\d{2}\/\d{2}\/(\d{4}) - \d{2}\/\d{2}\/(\d{4})$/.exec(period)
  return range ? Number(range[2]) - Number(range[1]) : period
}

const cell = (value: OfficeCell['value'], align: OfficeCell['align'] = 'center', span = 1): OfficeCell =>
  ({ value, align, span })
const heading = (value: string): OfficeCell => ({ ...cell(value), rowSpan: 2 })
const count = (value: number): OfficeCell => cell(value || '-')
const money = (value: number | string): OfficeCell => cell(Number(value) || '-', 'right')

const rekapTable = ({ header, detail }: SuratTagihanLaporanRekapRewardData) => ({
  widths: [9, 45, 18, 18, 14, 14, 14, 18, 18, 20],
  headings: [
    [heading('No.'), heading('Petugas Penagih'), heading('STPD\nPenugasan'), heading('STPD\nTerbayar'),
      cell('SKP Terbayar', 'center', 3), cell('Reward', 'center', 3)],
    ['R2 / R3', 'R4', 'Jumlah', 'R2 / R3', 'R4', 'Jumlah'].map((label) => cell(label)),
  ],
  body: detail.map((row) => [
    cell(row.no, 'right'), cell(row.penagih, 'left'), count(row.stpd_penagihan), count(row.stpd_terbayar),
    count(row.skp_terbayar_r2), count(row.skp_terbayar_r4), count(row.skp_terbayar_r2 + row.skp_terbayar_r4),
    money(row.reward_r2), money(row.reward_r4), money(row.reward_r2 + row.reward_r4),
  ]),
  total: [
    cell('Jumlah', 'center', 2), count(header.stpd_penagihan_total), count(header.stpd_terbayar_total),
    count(header.skp_terbayar_r2_total), count(header.skp_terbayar_r4_total), count(header.skp_terbayar_jumlah_total),
    money(header.reward_r2_total), money(header.reward_r4_total), money(header.reward_jumlah_total),
  ],
})

const rincianTable = ({ header, detail }: SuratTagihanLaporanRincianData) => {
  const hasPayment = (date: string) => Boolean(date) && date.slice(0, 10) !== '0001-01-01'
  const paid = detail.filter((row) => hasPayment(row.bayar_tanggal))
  const sumYears = (periods: string[]) => periods.reduce((total, period) => total + (Number(taxYears(period)) || 0), 0)
  return {
    widths: [9, 14, 20, 16, 13, 21, 16, 13, 21, 45],
    headings: [
      [heading('No.'), heading('No.STPD'), heading('No.Polisi'), cell('Tagihan', 'center', 3),
        cell('Pembayaran', 'center', 3), heading('Petugas Penagih')],
      ['Tanggal', 'Masa', 'Jumlah', 'Tanggal', 'Masa', 'Jumlah'].map((label) => cell(label)),
    ],
    body: detail.map((row) => [
      cell(row.no, 'right'), cell(row.no_stpd), cell(row.nopol),
      cell(shortDate(row.tagihan_tanggal)), cell(taxYears(row.tagihan_masa)), money(row.tagihan_jumlah),
      ...(hasPayment(row.bayar_tanggal)
        ? [cell(shortDate(row.bayar_tanggal)), cell(taxYears(row.bayar_masa)), money(row.bayar_jumlah)]
        : [cell(''), cell(''), cell('')]),
      cell(row.petugas, 'left'),
    ]),
    total: [
      cell('Jumlah', 'center', 4), cell(sumYears(detail.map((row) => row.tagihan_masa))),
      money(header.tagihan_total_jumlah), cell(''), cell(sumYears(paid.map((row) => row.bayar_masa))),
      money(paid.reduce((total, row) => total + Number(row.bayar_jumlah), 0)), cell(''),
    ],
  }
}

export const buildSuratTagihanReport = (data: LaporanData, signer: Signer, today = new Date()) => {
  const table = 'tagihan_total_jumlah' in data.header
    ? rincianTable(data as SuratTagihanLaporanRincianData)
    : rekapTable(data as SuratTagihanLaporanRekapRewardData)
  const { header } = data
  const name = header.nama_penandatanganan || signer.nama || ''
  const nip = (header.nip_penandatanganan || signer.nip || '').replace(/^NIP\s*\.?\s*/i, '')
  return {
    ...table,
    title: [
      `UPTD PENGELOLAAN PENDAPATAN DAERAH ${REGION_NAME}`.toUpperCase(),
      header.header_text.toUpperCase(),
      `Tanggal STPD  :  ${longDate(header.tglsurat_start)}  s.d. ${longDate(header.tglsurat_end)}`,
    ],
    signature: [dateFormat.format(today), 'Bendahara Penerimaan', name.toUpperCase(), nip ? `NIP. ${nip}` : ''],
  }
}

type Report = ReturnType<typeof buildSuratTagihanReport>

const tableBody = (report: Report) => report.body.length
  ? report.body
  : [[cell('Tidak ada data', 'center', report.widths.length)]]

const tableWidths = (report: Report) => {
  const total = report.widths.reduce((sum, width) => sum + width, 0)
  return report.widths.map((width) => width * 188 / total)
}

export const buildLaporanOffice = (report: Report): OfficeReport => {
  const columns = report.widths.length
  const full = (value: string, height = 4.5): OfficeRow =>
    ({ cells: [cell(value, 'center', columns)], height, fontSize: 9, header: true, bold: true })
  const signature = (value: string, bold = false): OfficeRow => ({
    cells: [cell('', 'center', 6), { ...cell(value, 'center', columns - 6), underline: bold }],
    bold, height: 4, fontSize: 8,
  })
  const tableRow = (cells: OfficeCell[], bold = false): OfficeRow =>
    ({ cells, border: true, bold, height: 4.5, fontSize: 7 })
  return {
    landscape: false, widths: tableWidths(report), logo: false, worksheetName: 'Laporan Surat Tagihan',
    rows: [
      full('', 6), ...report.title.map((title) => full(title)), full(''),
      ...report.headings.map((row) => ({ ...tableRow(row, true), header: true })),
      ...tableBody(report).map((row) => tableRow(row)), tableRow(report.total, true),
      signature(''), ...report.signature.slice(0, 2).map((line) => signature(line)), { ...signature(''), height: 7 },
      signature(report.signature[2], true), signature(report.signature[3]),
    ],
  }
}

const pdfCell = (value: OfficeCell): CellDef => ({
  content: typeof value.value === 'number' ? numberFormat.format(value.value) : value.value,
  colSpan: value.span,
  rowSpan: value.rowSpan,
  styles: { halign: value.align },
})

export const buildLaporanPdf = async (report: Report, filename: string) => {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ format: 'a4' })
  doc.setProperties({ title: filename })
  const width = doc.internal.pageSize.getWidth()
  const margin = 11
  const drawTitle = () => {
    doc.setFont('helvetica', 'bold').setFontSize(9)
    report.title.forEach((title, index) => doc.text(title, width / 2, 9 + 5 * index, { align: 'center' }))
  }

  autoTable(doc, {
    head: report.headings.map((row) => row.map(pdfCell)),
    body: tableBody(report).map((row) => row.map(pdfCell)),
    foot: [report.total.map(pdfCell)],
    showFoot: 'lastPage',
    theme: 'grid',
    tableWidth: 188,
    margin: { left: margin, right: margin, top: 27, bottom: 11 },
    rowPageBreak: 'avoid',
    styles: {
      fontSize: 7, cellPadding: { top: 0.8, bottom: 0.8, left: 1, right: 1 },
      lineColor: 0, lineWidth: 0.2, textColor: 0, fillColor: 255, valign: 'middle', overflow: 'linebreak',
    },
    headStyles: { fillColor: 255, textColor: 0, fontStyle: 'bold', lineWidth: 0.25 },
    footStyles: { fillColor: 255, textColor: 0, fontStyle: 'bold', lineWidth: 0.25 },
    columnStyles: Object.fromEntries(tableWidths(report).map((cellWidth, index) => [index, { cellWidth }])),
    willDrawPage: drawTitle,
  })

  let y = (doc as typeof doc & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7
  if (y + 22 > doc.internal.pageSize.getHeight() - margin) {
    doc.addPage()
    drawTitle()
    y = 34
  }
  const x = width * 0.72
  doc.setFont('helvetica', 'normal').setFontSize(8)
  doc.text(report.signature[0], x, y, { align: 'center' })
  doc.text(report.signature[1], x, y + 4, { align: 'center' })
  doc.setFont('helvetica', 'bold')
  doc.text(report.signature[2], x, y + 16, { align: 'center' })
  const halfNameWidth = doc.getTextWidth(report.signature[2]) / 2
  if (halfNameWidth) doc.line(x - halfNameWidth, y + 16.5, x + halfNameWidth, y + 16.5)
  doc.setFont('helvetica', 'normal')
  doc.text(report.signature[3], x, y + 20, { align: 'center' })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page).setFontSize(7)
    doc.text(`Hal. ${page} / ${pages}`, width - margin, 25.5, { align: 'right' })
  }
  return doc.output('blob')
}

export const exportSuratTagihanOffice = async (
  report: Report, params: SuratTagihanCetakLaporanParams, format: Exclude<LaporanOutputFormat, 'pdf'>,
) => {
  const { exportSetoranExcel, exportSetoranWord } = await import('../form-setoran-pajak/exportSetoranPajak')
  const save = format === 'xlsx' ? exportSetoranExcel : exportSetoranWord
  await save(buildLaporanOffice(report), laporanFilename(params))
}

export const laporanFilename = ({ tipe, tglsurat_start, tglsurat_end }: SuratTagihanCetakLaporanParams) =>
  `Surat_Tagihan_${tipe}_${tglsurat_start}_${tglsurat_end}`
