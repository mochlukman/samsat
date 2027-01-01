import { jsPDF } from 'jspdf'
import type { SuratTagihanCetakResponseData } from '../../../../Api/surat-tagihan'
import { APP_LOGO_BAPENDA, REGION_NAME } from '../../../../shared/config/env'

const amount = (value: number | string) => Number(value).toLocaleString('id-ID')
const longDate = (value: string) => {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

const loadLogo = (): Promise<HTMLImageElement | null> => new Promise((resolve) => {
  if (!APP_LOGO_BAPENDA) { resolve(null); return }
  const image = new Image()
  const timeout = window.setTimeout(() => resolve(null), 5000)
  image.onload = () => { window.clearTimeout(timeout); resolve(image) }
  image.onerror = () => { window.clearTimeout(timeout); resolve(null) }
  image.src = APP_LOGO_BAPENDA
})

/** Shared A4 layout for creating a surat and reprinting the API cetak response. */
export const createSuratTagihanPdf = async (data: SuratTagihanCetakResponseData) => {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  pdf.setProperties({ title: `Surat Tagihan - ${data.objekbadanno}`, subject: 'Surat Tagihan Pajak Kendaraan Bermotor' })
  const left = 11
  const right = 199
  const width = right - left
  const lineHeight = 3.7
  const logo = await loadLogo()
  if (logo) {
    const height = 19
    const logoWidth = Math.min(19, height * logo.naturalWidth / logo.naturalHeight)
    pdf.addImage(logo, 'PNG', left, 6, logoWidth, height)
  }
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9)
  pdf.text(`PEMERINTAH PROVINSI ${REGION_NAME.toLocaleUpperCase('id-ID')}`, 115, 10, { align: 'center' })
  const uptLines: string[] = pdf.splitTextToSize(data.namaupt.toLocaleUpperCase('id-ID'), 161)
  pdf.text(uptLines, 115, 16, { align: 'center', lineHeightFactor: 1.2 })
  let y = Math.max(28, 17 + uptLines.length * 4)
  pdf.setDrawColor(100)
  pdf.setLineWidth(0.8)
  pdf.line(left, y, right, y)
  y += 9
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  pdf.text('Kepada', 121, y)
  y += 5
  const recipient: string[] = pdf.splitTextToSize(`Yth. ${data.namabadan}`, right - 121)
  pdf.text(recipient, 121, y)
  y += recipient.length * lineHeight + 2
  pdf.text('Di TEMPAT', 121, y)
  y += 12
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(10)
  pdf.text('SURAT TAGIHAN', 105, y, { align: 'center' })
  const titleWidth = pdf.getTextWidth('SURAT TAGIHAN')
  pdf.setLineWidth(0.2)
  pdf.line(105 - titleWidth / 2, y + 0.7, 105 + titleWidth / 2, y + 0.7)
  y += 10
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)

  const ensureSpace = (height: number) => {
    if (y + height > 285) { pdf.addPage(); y = 14 }
  }
  const paragraph = (text: string, indent = 0) => {
    const lines: string[] = pdf.splitTextToSize(text, width - indent)
    ensureSpace(lines.length * lineHeight)
    pdf.text(lines, left + indent, y, { lineHeightFactor: lineHeight * 72 / 25.4 / 8 })
    y += lines.length * lineHeight
  }
  paragraph('Dasar Hukum :')
  const laws = [
    'Berdasarkan Undang-Undang Nomor 28 Tahun 2009 tentang Pajak Daerah dan Retribusi Daerah yang kemudian diubah dengan Undang-Undang Nomor 1 Tahun 2022 tentang Hubungan Keuangan antara Pemerintah Pusat dan Daerah;',
    'Undang-Undang Nomor 19 Tahun 2000 tentang Penagihan dengan Surat Paksa;',
    'Peraturan Presiden Nomor 5 Tahun 2015 tentang Penyelenggaraan Sistem Administrasi Manunggal Satu Atap Kendaraan Bermotor;',
    'Peraturan Daerah Provinsi Maluku Utara Nomor 4 Tahun 2017 tentang Pajak Daerah;',
    'Peraturan Gubernur Provinsi Maluku Utara Nomor 11 Tahun 2018 tentang Petunjuk Pelaksanaan Peraturan Daerah Provinsi Maluku Utara Nomor 4 Tahun 2017 tentang Pajak Daerah.',
  ]
  laws.forEach((law, index) => {
    ensureSpace(15)
    pdf.text(`${index + 1}.`, left, y)
    paragraph(law, 5)
  })
  y += 7
  paragraph(`Bahwa berdasarkan data di Sistem e-SAMSAT pada tanggal ${longDate(data.tglteguran)}, sampai saat ini Saudara/Saudari belum menyelesaikan pajak yang terhutang sebagai berikut :`)
  y += 3

  const rows: Array<[string, string, boolean?]> = [
    ['Nomor Polisi', data.objekbadanno, true], ['Pemilik', data.namabadan], ['Alamat', data.alamat],
    ['Telephone', data.telepon || '-'], ['Merk / Type', data.merktype], ['Masa Pajak', data.masapajak],
    ['PKB', amount(data.pokokpkb)], ['Denda PKB', amount(data.dendapkb)],
    ['SWDKLLJ', amount(data.pokokswd)], ['Denda SWDKLLJ', amount(data.dendaswd)], ['TOTAL', amount(data.total), true],
  ]
  rows.forEach(([label, value, bold], index) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal')
    const monetary = index >= 6
    const lines: string[] = pdf.splitTextToSize(value || '-', right - (monetary ? 105 : 76))
    const height = Math.max(6.5, lines.length * lineHeight + 1.5)
    ensureSpace(height)
    pdf.text(label, 31, y)
    pdf.text(':', 73, y)
    if (monetary) pdf.text('Rp.', 76, y)
    pdf.text(lines, monetary ? 105 : 76, y, { lineHeightFactor: lineHeight * 72 / 25.4 / 8 })
    y += height
  })
  pdf.setFont('helvetica', 'normal')
  y += 2
  paragraph('Dengan diterbitkannya Surat Tagihan ini, maka Saudara/Saudari diwajibkan segera melunasi pajak terhutang tersebut di atas terhitung sejak surat ini dikeluarkan, dan apabila tidak dilakukan pelunasan maka akan dikenakan Sanksi hingga pada tahap Penyitaan sesuai peraturan perundang-undangan yang berlaku.')
  y += 3
  paragraph(`Apabila kendaraan sudah dipindah tangankan, maka segera melaporkan di kantor ${data.namaupt.toLocaleUpperCase('id-ID')}.`)
  y += 7
  ensureSpace(48)
  const signatureX = 161
  // Cetak currently provides the UPT and province, but no separate signing city.
  pdf.text(`${REGION_NAME}, ${longDate(data.tglteguran)}`, signatureX, y, { align: 'center' })
  y += 5
  pdf.text('KASIE PENAGIHAN', signatureX, y, { align: 'center' })
  y += 18
  pdf.setFont('helvetica', 'bold')
  const signerLines: string[] = pdf.splitTextToSize(data.nama_penandatanganan || '-', 70)
  pdf.text(signerLines, signatureX, y, { align: 'center' })
  y += signerLines.length * lineHeight + 1
  pdf.setFont('helvetica', 'normal')
  pdf.text(`NIP. ${data.nip_penandatangan || '-'}`, signatureX, y, { align: 'center' })
  y += 9
  paragraph('Petugas Penagih :')
  paragraph(data.nama_petugas || '-')
  y += 5
  paragraph('Lembar ke-1 : Untuk Wajib Pajak')
  paragraph(`Lembar ke-2 : Untuk ${data.namaupt}`)
  return pdf.output('blob')
}
