import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Pegawai, Skp, Surat } from '../../../Api/penagihan'
import { REGION_NAME } from '../../../shared/config/env'

export const tanggal = (date?: string | null) => (date ? date.split('-').reverse().join('/') : '—')
export const jenis = (s: Surat) => (s.jenis === 'P' ? 'Peringatan' : 'Teguran')
const rupiah = (value: number) => 'Rp ' + Number(value).toLocaleString('id-ID')
const saldo = (r: Skp) => rupiah(r.unpaid ? Number(r.pokok) + Number(r.denda) - Number(r.dibayar) : 0)

function signature(doc: jsPDF, person: Pegawai, label: string, x: number, y: number) {
  doc.setFontSize(10)
  doc.text(label, x, y)
  doc.text(person.jabatan || '', x, y + 6, { maxWidth: 72 })
  doc.text(person.nama, x, y + 32, { maxWidth: 72 })
  doc.text('NIP ' + person.nip, x, y + 44)
}

export function letterPdf(r: Skp, s: Surat, signer: Pegawai) {
  const doc = new jsPDF()
  doc
    .setFontSize(13)
    .text('SAMSAT ' + (REGION_NAME.startsWith('$') ? '' : REGION_NAME), 105, 20, { align: 'center' })
  doc.line(20, 25, 190, 25)
  doc
    .setFont('helvetica', 'bold')
    .text('SURAT ' + jenis(s).toUpperCase() + ' KE-' + s.nourut, 105, 36, { align: 'center' })
  doc
    .setFont('helvetica', 'normal')
    .setFontSize(11)
    .text('Nomor ' + s.nomor, 105, 44, { align: 'center' })
  doc.text(tanggal(s.tanggal), 190, 55, { align: 'right' })
  doc.text(['Kepada Yth.', r.pemilik || '-', r.alamat || '-'], 20, 64, { maxWidth: 170 })
  doc.text('Mohon melakukan pembayaran kewajiban pajak kendaraan berikut.', 20, 107)
  autoTable(doc, {
    startY: 114,
    margin: { left: 20, right: 20 },
    theme: 'striped',
    body: [
      ['Nomor polisi', r.nopol],
      ['Nomor SKP / Tanggal', r.nokohir + ' / ' + tanggal(r.penetapan)],
      ['Masa pajak', tanggal(r.awal) + ' – ' + tanggal(r.akhir)],
      ['Jatuh tempo', tanggal(r.tempo)],
      ['Pokok dan kenaikan', rupiah(r.pokok)],
      ['Denda', rupiah(r.denda)],
      ['Sudah dibayar', rupiah(r.dibayar)],
      ['Sisa tagihan', saldo(r)],
    ],
  })
  signature(doc, signer, 'Mengetahui', 115, 205)
  doc.save('Surat-' + jenis(s) + '-' + s.idsurat + '.pdf')
}

export function reportPdf(
  rows: (Skp & Surat)[],
  month: string,
  creator: Pegawai,
  known?: Pegawai,
  approved?: Pegawai,
) {
  const doc = new jsPDF('landscape')
  doc.setFontSize(14).text('Daftar Penagihan • ' + month, 14, 16)
  autoTable(doc, {
    startY: 23,
    styles: { fontSize: 9 },
    head: [
      ['No. Surat', 'Tanggal', 'Jenis', 'SKP', 'No. Polisi', 'Pemilik', 'Alamat', 'Sisa tagihan', 'Lunas'],
    ],
    body: rows.map((r) => [
      r.nomor,
      tanggal(r.tanggal),
      jenis(r) + ' ' + r.nourut,
      r.nokohir,
      r.nopol,
      r.pemilik,
      r.alamat,
      saldo(r),
      r.unpaid ? '-' : tanggal(r.bayar),
    ]),
  })
  let y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12
  if (y > 155) {
    doc.addPage()
    y = 20
  }
  if (approved) signature(doc, approved, 'Menyetujui', 14, y)
  if (known) signature(doc, known, 'Mengetahui', 106, y)
  signature(doc, creator, 'Dibuat oleh', 198, y)
  doc.setProperties({ title: 'Laporan Bulanan Penagihan ' + month })
  return doc.output('blob')
}
