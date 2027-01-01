import { jsPDF } from 'jspdf'
import type { MasterWp } from '../../../Api/masterwp'

// All eleven legacy reports in esamsat/esamsat/laporan/stnk have identical contents.
const locationCodes = new Set(['01', '02', '03', '04', '05', '06', '07', '08', '09', '71', '72'])

export type StnkLabels = {
  jenis?: string
  merk?: string
  model?: string
  asal?: string
  kepemilikan?: string
  kodeKabKota?: string | null
  lokasi?: string
}

// kodelokasi is the plate suffix. Only the vehicle's administrative area selects the report.
function reportCode(labels: StnkLabels) {
  const area = labels.kodeKabKota?.trim() ?? ''
  const local = /^1\.27\.(\d{2})\.?$/.exec(area)
  // The local master numbers Ternate and Tidore sequentially, unlike legacy STNK.
  if (local?.[1] === '09') return '71'
  if (local?.[1] === '10') return '72'
  const code = local?.[1] ?? /^(?:82[.-]?)?(\d{1,2})$/.exec(area)?.[1]?.padStart(2, '0')
  return code && locationCodes.has(code) ? code : null
}

export function stnkTemplate(labels: StnkLabels) {
  const code = reportCode(labels)
  return code ? `RPT_STNK_${code}` : null
}

export function displayDate(date: string | null) {
  return date ? date.slice(0, 10).split('-').reverse().join('/') : '–'
}

const plateColors: Record<string, string> = { H: 'Hitam', K: 'Kuning', M: 'Merah', P: 'Putih' }

// Provisional A5 review sheet based on SP_STNK. Not calibrated to preprinted stock.
export function createStnkPdf(wp: MasterWp, labels: StnkLabels) {
  const template = stnkTemplate(labels)
  if (!template) throw new Error('Template STNK untuk lokasi kendaraan tidak tersedia.')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5', compress: true })
  doc.setProperties({ title: template, subject: 'Salinan pemeriksaan data STNK' })
  const ink = '#173344'
  const muted = '#476575'
  const accent = '#006C68'
  function text(value: unknown, x: number, y: number, width: number, size = 9, color = ink, bold = false) {
    const line = String(value ?? '').replace(/\s+/g, ' ').trim() || '–'
    doc.setTextColor(color).setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size)
    doc.setFontSize(size * Math.min(1, width / doc.getTextWidth(line)))
    doc.text(line, x, y)
  }
  function field(label: string, value: unknown, x: number, y: number, width: number) {
    text(label.toUpperCase(), x, y, width, 7, muted)
    text(value, x, y + 5, width, 10, ink, true)
  }
  function rule(y: number) {
    doc.setDrawColor('#B6C9D0').setLineWidth(0.2).line(10, y, 200, y)
  }

  text('SAMSAT    /    SALINAN PEMERIKSAAN', 10, 10, 120, 8, accent, true)
  text('Surat Tanda Nomor Kendaraan', 10, 18, 128, 17, ink, true)
  text(template, 151, 10, 49, 9, accent, true)
  text(labels.lokasi || labels.kodeKabKota, 151, 17, 49, 10)
  rule(23)
  field('Nomor registrasi', wp.objekbadanno, 10, 30, 42)
  field('Nama pemilik', wp.namapemilik?.trim() || wp.namabadan, 57, 30, 89)
  field('Nomor STNK', wp.nostnkb, 151, 30, 49)
  field('Alamat', wp.alamat, 10, 43, 136)
  field('Registrasi sebelumnya', wp.nopollama, 151, 43, 49)
  rule(54)

  const plate = wp.kdplat === 'H' && wp.putih ? 'P' : wp.kdplat
  const rows = [
    ['Merek', wp.merk?.trim() || labels.merk, 'Nomor rangka', wp.norangka],
    ['Tipe', wp.tipe, 'Nomor mesin', wp.nomesin],
    ['Jenis', labels.jenis || wp.jnskendid, 'Warna', wp.warna],
    ['Model', labels.model || wp.modelid, 'Bahan bakar', wp.bbm || wp.kodebbm],
    ['Tahun pembuatan', wp.tahunbuat, 'Warna TNKB', plateColors[plate] || plate],
    ['Isi silinder', wp.cylinder != null ? `${wp.cylinder} cc` : null, 'Nomor BPKB', wp.nobpkb],
    ['Nomor daftar', wp.nodaftar, 'No. register BPKB', wp.daftarstnk],
  ] as const
  rows.forEach(([left, a, right, b], i) => {
    const y = 62 + 7 * i
    text(left, 10, y, 32, 8.5, muted)
    text(a, 44, y, 58, 9, ink, true)
    text(right, 108, y, 32, 8.5, muted)
    text(b, 142, y, 58, 9, ink, true)
  })
  rule(110)
  field('Berlaku mulai', displayDate(wp.tglstnk), 10, 118, 41)
  field('Berlaku sampai', displayDate(wp.sdstnk), 57, 118, 41)
  field('Tanggal cetak', displayDate(wp.tglcetakstnk), 108, 118, 39)
  field('Kode wilayah', reportCode(labels), 151, 118, 49)
  rule(130)
  text('SALINAN PEMERIKSAAN   /   Tidak berlaku sebagai STNK resmi', 10, 138, 190, 8, accent, true)
  return { doc, filename: `${template}.pdf` }
}
