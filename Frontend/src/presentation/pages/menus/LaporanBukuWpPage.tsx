import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { appUserMe, getStoredAuth } from '../../../Api/appuser'
import { masterPegawaiApi } from '../../../Api/masterpegawai'
import { reportApi } from '../../../Api/report'
import { AppDialog, SavingOverlay, SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type PenandatanganOption = {
  value: string
  label: string
  jabatan?: string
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

const looksLikeReportRow = (value: Record<string, unknown>) => {
  const keys = Object.keys(value).map(normalizeKey)
  return ['nopol', 'nopolisi', 'obn', 'namabadan', 'namapemilik', 'namawp', 'nik', 'alamat', 'notice', 'noskp']
    .some((key) => keys.includes(key))
}

const rowsFromResponse = (payload: unknown): Array<Record<string, unknown>> => {
  if (Array.isArray(payload)) return payload.filter(isRecord)
  if (!isRecord(payload)) return []
  if (Array.isArray(payload.data)) return payload.data.filter(isRecord)
  if (isRecord(payload.data)) {
    if (Array.isArray(payload.data.items)) return payload.data.items.filter(isRecord)
    if (Array.isArray(payload.data.results)) return payload.data.results.filter(isRecord)
    if (Array.isArray(payload.data.rows)) return payload.data.rows.filter(isRecord)
    if (looksLikeReportRow(payload.data)) return [payload.data]
  }
  if (Array.isArray(payload.items)) return payload.items.filter(isRecord)
  if (Array.isArray(payload.results)) return payload.results.filter(isRecord)
  if (Array.isArray(payload.rows)) return payload.rows.filter(isRecord)
  return looksLikeReportRow(payload) ? [payload] : []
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

const toNumber = (value: string | number) =>
  typeof value === 'number' ? value : Number(String(value).replace(/[^\d-]/g, '')) || 0

const formatNumber = (value: string | number) =>
  new Intl.NumberFormat('id-ID').format(
    typeof value === 'number' ? value : Number(String(value).replace(/[^\d-]/g, '')) || 0,
  )

const formatCurrencyOrDash = (value: number) =>
  value === 0 ? '-' : `${value < 0 ? '-' : ''}${formatNumber(Math.abs(value))},00`

const formatTanggalPendek = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1].slice(-2)}`
  const slashLong = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (slashLong) return `${slashLong[1].padStart(2, '0')}/${slashLong[2].padStart(2, '0')}/${slashLong[3].slice(-2)}`
  return trimmed
}

const getRowNomorPolisi = (row: Record<string, unknown>) =>
  getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'nomor_polisi', 'obn'])

const getRowNamaWp = (row: Record<string, unknown>) =>
  getFirstValue(row, ['nm_badan', 'nmbadan', 'namabadan', 'namapemilik', 'nama_pemilik', 'namawp', 'nama_wp', 'pemilik', 'nama'])

const getRowAlamat = (row: Record<string, unknown>) =>
  getFirstValue(row, ['al_usaha', 'alusaha', 'alamat', 'alamatwp', 'alamat_wajib_pajak', 'vwau'])

const getBukuWpTanggal = (row: Record<string, unknown>) =>
  formatTanggalPendek(getFirstValue(row, ['det_tgl', 'dettgl', 'tglbayar', 'tgl_bayar', 'tanggal', 'tgl', 'tglpenetapan', 'tgl_penetapan']))

const getBukuWpSkp = (row: Record<string, unknown>) =>
  getFirstValue(row, ['kohirid', 'kohir_id', 'noskp', 'no_skp', 'skp', 'nomor_skp', 'nomorskp', 'notice'])

const getBukuWpJenisMasaPajak = (row: Record<string, unknown>) => {
  const jenis = getFirstValue(row, ['jenis'])
  const masa = getFirstValue(row, ['masa'])
  if (jenis && masa) return `${jenis} ${masa}`
  if (jenis) return jenis
  if (masa) return masa
  return getFirstValue(row, [
    'jenis_masa_pajak',
    'jenismasapajak',
    'jenis_masa',
    'jenismasa',
    'masa_pajak',
    'masapajak',
    'uraian',
    'keterangan',
    'jenis',
    'jns',
    'namarek',
  ])
}

const getRowPkb = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['ttp_skpd', 'ttpskpd', 'pkb', 'ini', 'pokok_pkb', 'pkbpokok', 'pkb_pokok', 'pokok']))

const getRowDenda = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['ttp_skpdt', 'ttpskpdt', 'denda', 'dendapkb', 'pkb_denda', 'pkbdenda']))

const getRowBbn = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['bbn', 'bbi', 'bbnkb', 'bbn_kb', 'bbnkb_pokok', 'bbnkbpokok']))

const getRowBbnDenda = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['bbndenda', 'dbi', 'dendabbnkb', 'bbnkb_denda', 'bbnkbdenda']))

const getRowJumlah = (row: Record<string, unknown>) => {
  const direct = toNumber(getFirstValue(row, ['jumlah', 'total', 'totalbayar', 'jumlahbayar', 'nilai', 'nilairp', 'nilai_rp']))
  return direct || getRowPkb(row) + getRowDenda(row) + getRowBbn(row) + getRowBbnDenda(row)
}

const getBukuWpPenerimaan = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['str_skpd', 'strskpd', 'penerimaan', 'terima', 'bayar', 'dibayar', 'jumlah_penerimaan', 'jumlahpenerimaan'])) ||
  getRowJumlah(row)

const getBukuWpKekurangan = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['kekurangan', 'kurang', 'sisa', 'jumlah_kekurangan', 'jumlahkekurangan']))

export const LaporanBukuWpPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [nomorPolisi, setNomorPolisi] = useState('')
  const [loginUptId, setLoginUptId] = useState('')
  const [penandatangan, setPenandatangan] = useState('')
  const [penandatanganOptions, setPenandatanganOptions] = useState<PenandatanganOption[]>([
    { value: '', label: '- Penandatangan -' },
  ])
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

  useEffect(() => {
    const controller = new AbortController()

    const loadLoginUpt = async () => {
      try {
        const auth = getStoredAuth()
        if (!auth) {
          setLoginUptId('')
          return
        }

        const me = await appUserMe({
          token: auth.token,
          tokenType: auth.tokenType,
          signal: controller.signal,
        })
        const idupt = me.idupt !== undefined && me.idupt !== null ? String(me.idupt).trim() : ''
        setLoginUptId(idupt)
      } catch {
        if (!controller.signal.aborted) setLoginUptId('')
      }
    }

    void loadLoginUpt()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const loadPenandatangan = async () => {
      setPenandatangan('')

      if (!loginUptId) {
        setPenandatanganOptions([{ value: '', label: '- Penandatangan -' }])
        return
      }

      try {
        const auth = getStoredAuth()
        if (!auth) {
          setPenandatanganOptions([{ value: '', label: '- Penandatangan -' }])
          return
        }

        const response = await masterPegawaiApi.dropdown(auth, { idupt: loginUptId }, { signal: controller.signal })
        const rows = rowsFromResponse(response)
        const mapped = rows
          .map((row): PenandatanganOption | null => {
            const value = getFirstValue(row, ['idpegawai', 'pegawai_id', 'id_pegawai'])
            const label = getFirstValue(row, ['pegawai_nama', 'nama_pegawai', 'namapegawai', 'nama', 'namarek'])
            if (!value || !label) return null
            return {
              value,
              label,
              jabatan: getFirstValue(row, ['jabatan', 'pegawai_jabatan', 'jabatan_pegawai', 'nama_jabatan']),
              nip: getFirstValue(row, ['pegawai_nip', 'nip', 'uid', 'uidpegawai']),
              pangkat: getFirstValue(row, ['pangkat']),
              golongan: getFirstValue(row, ['golongan']),
            }
          })
          .filter((item): item is PenandatanganOption => Boolean(item))
          .sort((a, b) => a.label.localeCompare(b.label, 'id', { sensitivity: 'base' }))
        setPenandatanganOptions([{ value: '', label: '- Penandatangan -' }, ...mapped])
      } catch {
        if (!controller.signal.aborted) setPenandatanganOptions([{ value: '', label: '- Penandatangan -' }])
      }
    }

    void loadPenandatangan()
    return () => controller.abort()
  }, [loginUptId])

  const handleCetakData = async () => {
    const nopol = nomorPolisi.trim()
    if (!nopol) {
      setReportError('Nomor Polisi wajib diisi.')
      return
    }

    setReportLoading(true)
    try {
      const auth = getStoredAuth()
      if (!auth) {
        setReportError('Belum login (token tidak ditemukan).')
        return
      }

      const response = await reportApi.bukuWajibPajak(auth, {
        p_np: nopol,
        p_idbuat: penandatangan,
      })
      const rows = rowsFromResponse(response)

      if (reportFormat === 'xlsx') {
        const worksheet = XLSX.utils.json_to_sheet(rows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Buku WP')
        XLSX.writeFile(workbook, `buku-wp-${nopol || Date.now()}.xlsx`)
        return
      }

      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
      const pageWidth = doc.internal.pageSize.getWidth()
      const tableMarginX = 32
      const amountColumnWidth = 76
      const tableUsableWidth = pageWidth - tableMarginX * 2
      const jenisColumnWidth = tableUsableWidth - 52 - 52 - amountColumnWidth * 5
      const firstRow = rows[0] ?? {}
      const reportNopol = getRowNomorPolisi(firstRow) || nopol.toUpperCase()
      const namaWp = getRowNamaWp(firstRow)
      const alamatWp = getRowAlamat(firstRow)

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10.5)
      doc.text('BUKU WAJIB PAJAK KENDARAAN BERMOTOR', pageWidth / 2, 38, { align: 'center' })
      doc.setFontSize(7.8)
      doc.text('Nomor Polisi', 32, 70)
      doc.text(':', 95, 70)
      doc.text(reportNopol || '-', 104, 70)
      doc.text('Nama Pemilik', 32, 82)
      doc.text(':', 95, 82)
      doc.text(namaWp || '-', 104, 82)
      doc.text('Alamat Pemilik', 32, 94)
      doc.text(':', 95, 94)
      doc.text(alamatWp || '-', 104, 94)

      let totalPkb = 0
      let totalDenda = 0
      let totalJumlah = 0
      let totalPenerimaan = 0
      let totalKekurangan = 0
      const tableRows: TableCell[][] = rows.length > 0
        ? rows.map((row) => {
          const pkb = getRowPkb(row)
          const denda = getRowDenda(row)
          const jumlah = toNumber(getFirstValue(row, ['jumlah', 'total', 'pokok_denda', 'pokokdenda'])) || pkb + denda
          const penerimaan = getBukuWpPenerimaan(row)
          const kekurangan = getBukuWpKekurangan(row)
          totalPkb += pkb
          totalDenda += denda
          totalJumlah += jumlah
          totalPenerimaan += penerimaan
          totalKekurangan += kekurangan
          return [
            getBukuWpTanggal(row) || '-',
            getBukuWpSkp(row) || '-',
            getBukuWpJenisMasaPajak(row) || '-',
            { content: formatCurrencyOrDash(pkb), styles: { halign: 'right' } },
            { content: formatCurrencyOrDash(denda), styles: { halign: 'right' } },
            { content: formatCurrencyOrDash(jumlah), styles: { halign: 'right' } },
            { content: formatCurrencyOrDash(penerimaan), styles: { halign: 'right' } },
            { content: formatCurrencyOrDash(kekurangan), styles: { halign: 'right' } },
          ]
        })
        : [['', '', 'Data tidak tersedia', '-', '-', '-', '-', '-']]
      tableRows.push([
        { content: 'J u m l a h', colSpan: 3, styles: { halign: 'center', fontStyle: 'bold' } },
        { content: formatCurrencyOrDash(totalPkb), styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatCurrencyOrDash(totalDenda), styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatCurrencyOrDash(totalJumlah), styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatCurrencyOrDash(totalPenerimaan), styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatCurrencyOrDash(totalKekurangan), styles: { halign: 'right', fontStyle: 'bold' } },
      ])

      autoTable(doc, {
        startY: 108,
        head: [[
          'Tanggal',
          'SKP',
          'Jenis / Masa Pajak',
          'Pokok',
          'Denda',
          'Jumlah',
          'Penerimaan',
          'Kekurangan',
        ]],
        body: tableRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.8,
          cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
          lineWidth: 0.2,
          lineColor: [40, 40, 40],
          textColor: [0, 0, 0],
          valign: 'middle',
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [20, 20, 20],
          fontStyle: 'bold',
          halign: 'center',
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 52 },
          1: { halign: 'center', cellWidth: 52 },
          2: { cellWidth: jenisColumnWidth },
          3: { halign: 'right', cellWidth: amountColumnWidth },
          4: { halign: 'right', cellWidth: amountColumnWidth },
          5: { halign: 'right', cellWidth: amountColumnWidth },
          6: { halign: 'right', cellWidth: amountColumnWidth },
          7: { halign: 'right', cellWidth: amountColumnWidth },
        },
        margin: { left: tableMarginX, right: tableMarginX, bottom: 28, top: 28 },
      })

      const tableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
      let signaturePage = doc.getNumberOfPages()
      doc.setPage(signaturePage)

      const pageHeight = doc.internal.pageSize.getHeight()
      const signatureHeight = 92
      const signatureStartY = (tableState.lastAutoTable?.finalY ?? 108) + 24
      if (signatureStartY + signatureHeight > pageHeight - 24) {
        doc.addPage()
        signaturePage = doc.getNumberOfPages()
        doc.setPage(signaturePage)
      }

      const signatureY =
        signaturePage === doc.getNumberOfPages() && signatureStartY + signatureHeight <= pageHeight - 24
          ? signatureStartY
          : 70
      const signatureBlockWidth = 140
      const signatureBlockCenter = pageWidth - 32 - signatureBlockWidth / 2
      const selectedSigner = penandatanganOptions.find((item) => item.value === penandatangan)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.text(selectedSigner?.jabatan || '-', signatureBlockCenter, signatureY, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.text(selectedSigner?.label || '-', signatureBlockCenter, signatureY + 36, { align: 'center' })
      const signerNameWidth = doc.getTextWidth(selectedSigner?.label || '-')
      doc.setLineWidth(0.6)
      doc.line(signatureBlockCenter - signerNameWidth / 2, signatureY + 38, signatureBlockCenter + signerNameWidth / 2, signatureY + 38)
      doc.setFont('helvetica', 'normal')
      doc.text(selectedSigner?.nip ? `NIP. ${selectedSigner.nip}` : '', signatureBlockCenter, signatureY + 50, { align: 'center' })

      window.open(doc.output('bloburl'), '_blank')
    } catch (error) {
      console.error('Gagal membuat laporan Buku WP', error)
      setReportError('Gagal membuat laporan Buku WP.')
    } finally {
      setReportLoading(false)
    }
  }

  const closeReportError = () => setReportError('')

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={reportLoading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Buku Wajib Pajak" className="[&>div]:mb-0">
        <SectionCard title="Buku Wajib Pajak" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
          <table className="w-full table-fixed border-collapse">
            <tbody>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  <label htmlFor="buku-wp-nomor-polisi">Nomor Polisi</label>
                </th>
                <td className={cellClass}>
                  <input
                    id="buku-wp-nomor-polisi"
                    type="text"
                    value={nomorPolisi}
                    onChange={(event) => setNomorPolisi(event.target.value.toUpperCase())}
                    className={`${fieldClass} w-full max-w-[10rem] p-2`}
                  />
                </td>
              </tr>
              <tr>
                <th scope="row" className={labelClass}>
                  <label htmlFor="buku-wp-penandatangan">Penandatangan</label>
                </th>
                <td className={cellClass}>
                  <select
                    id="buku-wp-penandatangan"
                    value={penandatangan}
                    onChange={(event) => setPenandatangan(event.target.value)}
                    className={`${fieldClass} w-full max-w-[18rem] p-2`}
                  >
                    {penandatanganOptions.map((item) => (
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
