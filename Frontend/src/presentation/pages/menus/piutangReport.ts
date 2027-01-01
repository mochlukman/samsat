import { jsPDF } from 'jspdf'
import autoTable, { type RowInput } from 'jspdf-autotable'
import * as XLSX from 'xlsx'

export type PiutangReportType = 'rekapitulasi' | 'rincian'

/** Column names returned by SP_PIUTANG (@jns: rincian=1, rekapitulasi=2). */
export interface PiutangReportRow {
  Kota: string
  JenisKendaraan: string
  ObyekBadanNo: string
  Umur: number
  Pokok: number
  Th1: number
  Th2: number
  Th5: number
  Th6: number
}

const qualities = ['Lancar\n< 1 tahun', 'Kurang Lancar\n1 s.d 2 tahun', 'Diragukan\n> 2 s.d 5 tahun', 'Macet\n> 5 tahun']
const rates = [0.05, 0.1, 0.5, 1]
const numberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const money = (value: number) => value === 0 ? '' : numberFormat.format(value)

function amounts(row: PiutangReportRow) {
  const buckets = [row.Th1, row.Th2, row.Th5, row.Th6]
  const provisions = buckets.map((value, index) => Math.round(value * rates[index] * 100) / 100)
  return [row.Pokok, ...buckets, ...provisions, provisions.reduce((sum, value) => sum + value, 0)]
}

export function createPiutangPdf(type: PiutangReportType, rows: PiutangReportRow[]) {
  const detail = type === 'rincian'
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'legal' })
  const head: RowInput[] = [
    [
      { content: 'No.', rowSpan: 3 },
      { content: detail ? 'Jenis Kendaraan\nNomor Polisi' : 'Jenis Kendaraan  /  Wilayah', rowSpan: 3 },
      ...(detail ? [{ content: 'Tahun\nUmur\nPiutang', rowSpan: 3 }] : []),
      { content: 'Jumlah\nPiutang', rowSpan: 3 },
      { content: 'Klasifikasi Jenis Piutang', colSpan: 4 },
      { content: 'Penyisihan Piutang Berdasarkan Penggolongan Kualitas', colSpan: 5 },
    ],
    [
      ...qualities.map((content) => ({ content, rowSpan: 2 })),
      ...qualities,
      { content: 'Jumlah\nPenyisihan', rowSpan: 2 },
    ],
    ['5%', '10%', '50%', '100%'],
  ]
  const labelColumns = detail ? 3 : 2
  const count = labelColumns + 10
  const body: RowInput[] = []
  let currentCity: string | undefined
  rows.forEach((row, index) => {
    if (row.Kota !== currentCity) {
      body.push([{ content: row.Kota, colSpan: count, styles: { halign: 'left', fontStyle: 'bold' } }])
      currentCity = row.Kota
    }
    body.push([
      String(index + 1),
      detail ? `${row.JenisKendaraan}\n${row.ObyekBadanNo}` : row.JenisKendaraan,
      ...(detail ? [numberFormat.format(row.Umur)] : []),
      ...amounts(row).map(money),
    ])
  })
  // Empty reference forms retain blank cells; they do not imply a zero balance.
  if (!rows.length) {
    body.push([{ content: '', colSpan: labelColumns }, ...Array<string>(10).fill('')])
    body.push(Array<string>(count).fill(''))
    body.push(Array<string>(count).fill(''))
  }
  const totals = rows.reduce((sum, row) => amounts(row).map((value, index) => sum[index] + value), Array<number>(10).fill(0))
  body.push([
    { content: 'J U M L A H', colSpan: labelColumns, styles: { halign: 'center', fontStyle: 'bold' } },
    ...totals.map(money),
  ])
  const widths = detail ? [32, 140, 40, 77, 72, 72, 72, 72, 72, 72, 72, 72, 75] : [32, 180, 77, 72, 72, 72, 72, 72, 72, 72, 72, 75]
  autoTable(doc, {
    startY: 28,
    margin: { top: 28, left: 16, right: 52, bottom: 24 },
    theme: 'grid', head, body,
    styles: { font: 'helvetica', fontSize: 7.5, textColor: 0, lineColor: 0, lineWidth: 0.3, cellPadding: 3, halign: 'right', valign: 'middle', minCellHeight: 18 },
    headStyles: { fillColor: 255, textColor: 0, halign: 'center', fontStyle: 'bold', cellPadding: 3, minCellHeight: 12 },
    columnStyles: Object.fromEntries(widths.map((cellWidth, index) => [index, { cellWidth, ...(index === 1 ? { halign: 'left' as const } : {}) }])),
    rowPageBreak: 'avoid',
  })
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(`Hal. ${page} / ${pages}`, 956, 21, { align: 'right' })
  }
  return doc
}

export function downloadPiutangXlsx(type: PiutangReportType, rows: PiutangReportRow[], filename: string) {
  const detail = type === 'rincian'
  const labels = ['No.', detail ? 'Jenis Kendaraan / Nomor Polisi' : 'Jenis Kendaraan / Wilayah', ...(detail ? ['Tahun Umur Piutang'] : [])]
  const start = labels.length
  const data: (string | number)[][] = [
    [...labels, 'Jumlah Piutang', 'Klasifikasi Jenis Piutang', '', '', '', 'Penyisihan Piutang Berdasarkan Penggolongan Kualitas', '', '', '', ''],
    [...labels.map(() => ''), '', ...qualities.map((label) => label.replace('\n', ' ')), ...qualities.map((label) => label.replace('\n', ' ')), 'Jumlah Penyisihan'],
    [...Array<string>(start + 5).fill(''), '5%', '10%', '50%', '100%', ''],
    ...rows.map((row, index) => [index + 1, detail ? `${row.JenisKendaraan} / ${row.ObyekBadanNo}` : `${row.JenisKendaraan} / ${row.Kota}`, ...(detail ? [row.Umur] : []), ...amounts(row)]),
  ]
  const totals = rows.reduce((sum, row) => amounts(row).map((value, index) => sum[index] + value), Array<number>(10).fill(0))
  data.push(['J U M L A H', ...Array<string>(start - 1).fill(''), ...(rows.length ? totals : Array<string>(10).fill(''))])
  const sheet = XLSX.utils.aoa_to_sheet(data)
  sheet['!merges'] = [
    ...Array.from({ length: start + 1 }, (_, c) => ({ s: { r: 0, c }, e: { r: 2, c } })),
    { s: { r: 0, c: start + 1 }, e: { r: 0, c: start + 4 } },
    { s: { r: 0, c: start + 5 }, e: { r: 0, c: start + 9 } },
    ...Array.from({ length: 4 }, (_, i) => ({ s: { r: 1, c: start + 1 + i }, e: { r: 2, c: start + 1 + i } })),
    { s: { r: 1, c: start + 9 }, e: { r: 2, c: start + 9 } },
    { s: { r: data.length - 1, c: 0 }, e: { r: data.length - 1, c: start - 1 } },
  ]
  sheet['!cols'] = Array.from({ length: start + 10 }, (_, i) => ({ wch: i === 1 ? 35 : i === 0 ? 6 : 20 }))
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, detail ? 'Rincian' : 'Rekapitulasi')
  XLSX.writeFile(book, `${filename}.xlsx`)
}
