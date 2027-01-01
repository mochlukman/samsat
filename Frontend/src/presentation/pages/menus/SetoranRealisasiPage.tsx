import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { appUserMe, getStoredAuth } from '../../../Api/appuser'
import { listInfoPemda } from '../../../Api/infopemda'
import { masterPegawaiApi, type MasterPegawaiRead } from '../../../Api/masterpegawai'
import { masterUptApi, type MasterUptRead } from '../../../Api/masterupt'
import { reportApi } from '../../../Api/report'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config'

const monthOptions = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const currentDate = new Date()

const years = Array.from({ length: currentDate.getFullYear() - 1999 }, (_, index) => String(currentDate.getFullYear() - index))

const reportRows = (payload: unknown): Array<Record<string, unknown>> => {
  if (Array.isArray(payload)) return payload.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
  if (typeof payload !== 'object' || payload === null) return []
  const record = payload as Record<string, unknown>
  for (const key of ['data', 'items', 'results', 'rows', 'records']) {
    const rows = reportRows(record[key])
    if (rows.length > 0) return rows
  }
  return [record]
}

const getNumericValue = (row: Record<string, unknown>, key: string) => {
  const value = Number(row[key])
  return Number.isFinite(value) ? value : 0
}

const formatReportNumber = (value: number) =>
  value === 0 ? '-' : new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value)

const formatReportPercent = (value: number) =>
  value === 0 ? '-' : `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value)}%`

const getReportRowNumber = (row: Record<string, unknown>) => {
  const head = String(row.head ?? '')
  const rekening = String(row.rek ?? '')
  if (head === 'S' || rekening.length === 12) return rekening.slice(-3, -1)
  if (head === 'D') return ''
  if (rekening === '4.1.1.01.' || rekening === '4.1.4.07.') return '(1)'
  if (rekening === '4.1.1.03.') return '(2)'
  if (rekening === '4.1.1.') return 'A'
  if (rekening === '4.1.4.') return 'B'
  return ''
}

const formatLongDate = (date: Date) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)

const reportTitleByType: Record<string, string> = {
  S: 'PENERIMAAN PROVINSI DAN OPSEN',
  P: 'PENERIMAAN PROVINSI',
  K: 'PENERIMAAN OPSEN',
}

export const SetoranRealisasiPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[currentDate.getMonth()])
  const [selectedYear, setSelectedYear] = useState(String(currentDate.getFullYear()))
  const [perWilayahRegistrasi, setPerWilayahRegistrasi] = useState(false)
  const [format, setFormat] = useState('pdf')
  const [jenisPenerimaan, setJenisPenerimaan] = useState('S')
  const [uptOptions, setUptOptions] = useState<MasterUptRead[]>([])
  const [canViewAll, setCanViewAll] = useState(false)
  const [selectedUptId, setSelectedUptId] = useState('')
  const [pegawaiOptions, setPegawaiOptions] = useState<MasterPegawaiRead[]>([])
  const [selectedPegawaiId, setSelectedPegawaiId] = useState('')
  const [pemdaName, setPemdaName] = useState('')
  const [capitalCity, setCapitalCity] = useState('')
  const [reportLoading, setReportLoading] = useState(false)

  const inputSurfaceClass = isDarkMode
    ? 'rounded border border-slate-700 bg-slate-900 text-white outline-none focus:ring-2 focus:ring-blue-500'
    : 'rounded border border-gray-300 bg-white text-black outline-none focus:ring-2 focus:ring-blue-500'
  const sideLabelClass = isDarkMode
    ? 'border-slate-700 bg-slate-900/30 text-gray-400'
    : 'border-gray-200 bg-gray-50 text-gray-500'

  useEffect(() => {
    const controller = new AbortController()
    const loadInfoPemda = async () => {
      try {
        const items = await listInfoPemda({ signal: controller.signal })
        const findValue = (key: string) => {
          const item = items.find(
            (entry) => String(entry.pemda_id ?? entry.pemdaid ?? '').trim().toLowerCase() === key,
          )
          return item?.paramvalue === null || item?.paramvalue === undefined
            ? ''
            : String(item.paramvalue).trim()
        }
        setPemdaName(findValue('nama_pemda'))
        setCapitalCity(findValue('ibukota'))
      } catch {
        if (!controller.signal.aborted) {
          setPemdaName('')
          setCapitalCity('')
        }
      }
    }
    void loadInfoPemda()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const loadMasterData = async () => {
      const auth = getStoredAuth()
      if (!auth) return

      try {
        const [uptRows, pegawaiRows, me] = await Promise.all([
          masterUptApi.list(auth, { limit: 200 }, { signal: controller.signal }),
          masterPegawaiApi.dropdown(auth, { status: '1' }, { signal: controller.signal }),
          appUserMe({
            token: auth.token,
            tokenType: auth.tokenType,
            signal: controller.signal,
          }).catch(() => null),
        ])
        const loginUptId = me?.idupt == null ? '' : String(me.idupt).trim()
        const central = ['administrator', 'bapenda'].includes(me?.kdgroup?.trim().toLowerCase() ?? '')
        setCanViewAll(central)
        const filteredUptRows = uptRows
          .filter((item) => central ? Number(item.idparent) === 2 : String(item.idupt) === loginUptId)
          .sort((a, b) =>
            String(a.kdupt ?? '').localeCompare(String(b.kdupt ?? ''), 'id', { numeric: true }),
          )
        setUptOptions(filteredUptRows)
        setSelectedUptId(
          filteredUptRows.some((item) => String(item.idupt) === loginUptId)
            ? loginUptId
            : '',
        )
        const sortedPegawai = [...pegawaiRows].sort((a, b) => String(a.nama ?? '').localeCompare(String(b.nama ?? ''), 'id'))
        setPegawaiOptions(sortedPegawai)
        setSelectedPegawaiId(sortedPegawai[0]?.idpegawai === undefined ? '' : String(sortedPegawai[0].idpegawai))
      } catch {
        if (!controller.signal.aborted) {
          setUptOptions([])
          setPegawaiOptions([])
        }
      }
    }
    void loadMasterData()
    return () => controller.abort()
  }, [])

  const handleCetakData = async () => {
    if (!selectedPegawaiId) {
      window.alert('Pilih Penandatangan terlebih dahulu.')
      return
    }

    const auth = getStoredAuth()
    if (!auth) {
      window.alert('Belum login (token tidak ditemukan).')
      return
    }

    setReportLoading(true)
    try {
      const reportParams = {
        p_idtahu: `${jenisPenerimaan}${selectedPegawaiId}`,
        p_bln1: 1,
        p_bln2: monthOptions.indexOf(selectedMonth) + 1,
        p_thn: Number(selectedYear),
        p_alamat: selectedUptId,
      }
      const response = perWilayahRegistrasi
        ? await reportApi.realisasiPendapatanWilayah(auth, reportParams)
        : await reportApi.realisasiPendapatan(auth, reportParams)

      if (format === 'xlsx') {
        const workbook = XLSX.utils.book_new()
        const worksheet = XLSX.utils.json_to_sheet(reportRows(response))
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Realisasi Pendapatan')
        XLSX.writeFile(workbook, `realisasi-pendapatan-${selectedMonth}-${selectedYear}.xlsx`)
      } else {
        const rows = reportRows(response)
        const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'legal' })
        const pageWidth = doc.internal.pageSize.getWidth()
        const pageHeight = doc.internal.pageSize.getHeight()
        const signer = pegawaiOptions.find((item) => String(item.idpegawai) === selectedPegawaiId)
        const firstRow = rows[0] ?? {}
        const reportDate = `${selectedMonth.toUpperCase()} ${selectedYear}`
        const title = reportTitleByType[jenisPenerimaan] ?? reportTitleByType.S
        const reportPemdaName = pemdaName || `Provinsi ${REGION_NAME}`
        const regionLine = selectedUptId ? String(firstRow.kota ?? '') : ''
        const selectedMonthNumber = monthOptions.indexOf(selectedMonth) + 1
        const quarterIndex = Math.floor((selectedMonthNumber - 1) / 3)
        const quarterMonths = monthOptions
          .slice(quarterIndex * 3, quarterIndex * 3 + 3)
          .map((month) => month.toUpperCase())
        const quarterRoman = ['I', 'II', 'III', 'IV'][quarterIndex] ?? 'I'
        const tableStartY = perWilayahRegistrasi
          ? regionLine ? 82 : 70
          : regionLine ? 100 : 88

        const drawHeader = () => {
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(9)
          doc.text(`PEMERINTAH ${reportPemdaName.trim().toUpperCase()}`, pageWidth / 2, 25, { align: 'center' })
          doc.text(
            perWilayahRegistrasi
              ? 'PENERIMAAN BERDASARKAN WILAYAH REGISTRASI KENDARAAN'
              : 'REALISASI PENDAPATAN PKB DAN BBN-KB',
            pageWidth / 2,
            38,
            { align: 'center' },
          )
          let headerY = 51
          if (regionLine) {
            doc.text(regionLine.toUpperCase(), pageWidth / 2, headerY, { align: 'center' })
            headerY += 13
          }
          if (perWilayahRegistrasi) {
            doc.text(`TRIWULAN ${quarterRoman}  -  TAHUN ${selectedYear}`, pageWidth / 2, headerY, { align: 'center' })
          } else {
            doc.text(`PERIODE  :  ${reportDate}`, pageWidth / 2, headerY, { align: 'center' })
            doc.text(title, pageWidth / 2, headerY + 22, { align: 'center' })
          }
        }

        const body = rows.length > 0
          ? rows.map((row) => {
            const sourceTarget = getNumericValue(row, 'trg')
            const target = perWilayahRegistrasi || jenisPenerimaan === 'P' ? sourceTarget : 0
            const previous = getNumericValue(row, 'sdseb')
            const current = getNumericValue(row, 'ini')
            const cumulative = getNumericValue(row, 'sdini')
            const previousPhysical = getNumericValue(row, 'jseb')
            const currentPhysical = getNumericValue(row, 'jini')
            const cumulativePhysical = perWilayahRegistrasi
              ? getNumericValue(row, 'jsdi')
              : previousPhysical + currentPhysical
            const percentage = (perWilayahRegistrasi || jenisPenerimaan === 'P') && sourceTarget !== 0
              ? cumulative / sourceTarget * 100
              : 0
            const remainder = perWilayahRegistrasi || jenisPenerimaan === 'P'
              ? sourceTarget - cumulative
              : 0
            return [
              getReportRowNumber(row),
              String(row.rek ?? '') === 'X' ? '' : String(row.rek ?? ''),
              String(row.nmrek ?? '').trim(),
              formatReportNumber(target),
              formatReportNumber(previous),
              formatReportNumber(previousPhysical),
              formatReportNumber(current),
              formatReportNumber(currentPhysical),
              formatReportNumber(cumulative),
              formatReportNumber(cumulativePhysical),
              formatReportPercent(percentage),
              formatReportNumber(remainder),
            ]
          })
          : [['', '', 'Tidak ada data', '', '', '', '', '', '', '', '', '']]

        autoTable(doc, {
          startY: tableStartY,
          margin: { top: 22, left: 18, right: 18, bottom: 24 },
          tableWidth: 912.55,
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 7.2,
            cellPadding: { top: 2.4, right: 2, bottom: 2.4, left: 2 },
            textColor: [0, 0, 0],
            lineColor: [110, 110, 110],
            lineWidth: 0.3,
            valign: 'middle',
          },
          headStyles: {
            fontStyle: 'bold',
            halign: 'center',
            valign: 'middle',
            fillColor: [217, 217, 217],
            minCellHeight: 11,
          },
          columnStyles: {
            0: { cellWidth: 20.65, halign: 'center' },
            1: { cellWidth: 59.6 },
            2: { cellWidth: perWilayahRegistrasi ? 238.15 : 247.5 },
            3: { cellWidth: perWilayahRegistrasi ? 86.8 : 77.45, halign: 'right' },
            4: { cellWidth: 86.8, halign: 'right' },
            5: { cellWidth: 38.65, halign: 'right' },
            6: { cellWidth: 86.8, halign: 'right' },
            7: { cellWidth: 38.45, halign: 'right' },
            8: { cellWidth: 86.8, halign: 'right' },
            9: { cellWidth: 38.45, halign: 'right' },
            10: { cellWidth: 44.6, halign: 'right' },
            11: { cellWidth: 86.8, halign: 'right' },
          },
          head: [
            [
              { content: 'NO', rowSpan: 2 },
              { content: 'REKENING', rowSpan: 2 },
              { content: 'JENIS PENERIMAAN', rowSpan: 2 },
              { content: `TARGET ${selectedYear}`, rowSpan: 2 },
              { content: 'NILAI / FISIK REALISASI PENERIMAAN', colSpan: 6 },
              { content: 'PERSEN', rowSpan: 2 },
              { content: 'S I S A', rowSpan: 2 },
            ],
            [
              { content: perWilayahRegistrasi ? quarterMonths[0] : 'S/D BULAN LALU', colSpan: 2 },
              { content: perWilayahRegistrasi ? quarterMonths[1] : 'BULAN INI', colSpan: 2 },
              { content: perWilayahRegistrasi ? quarterMonths[2] : 'S/D BULAN INI', colSpan: 2 },
            ],
            [
              '1', '2', '3', '4',
              { content: '5', colSpan: 2 },
              { content: '6', colSpan: 2 },
              { content: '7', colSpan: 2 },
              '8', '9',
            ],
          ],
          body,
          didParseCell: (data) => {
            if (data.section !== 'body') return
            const sourceRow = rows[data.row.index]
            if (sourceRow && String(sourceRow.head ?? '') !== 'D') {
              data.cell.styles.fontStyle = 'bold'
            }
          },
          didDrawPage: (data) => {
            if (data.pageNumber === 1) drawHeader()
          },
        })

        let finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? tableStartY
        if (finalY + 105 > pageHeight - 20) {
          doc.addPage()
          finalY = 22
        }
        const signatureX = 18 + 912.55 - 128
        const signatureY = finalY + 24
        const signatureCity = selectedUptId
          ? String(firstRow.ibu ?? firstRow.kota ?? '')
          : capitalCity || String(firstRow.kota ?? firstRow.ibu ?? '')
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.5)
        doc.text(`${signatureCity}, ${formatLongDate(new Date())}`, signatureX, signatureY, { align: 'center' })
        doc.text(String(firstRow.jab ?? signer?.jabatan ?? ''), signatureX, signatureY + 12, { align: 'center' })
        doc.setFont('helvetica', 'bold')
        doc.text(String(firstRow.nama ?? signer?.nama ?? '-'), signatureX, signatureY + 58, { align: 'center' })
        doc.setLineWidth(0.35)
        doc.line(signatureX - 60, signatureY + 60, signatureX + 60, signatureY + 60)
        doc.setFont('helvetica', 'normal')
        const rank = String(firstRow.pkt ?? signer?.pangkat ?? '')
        if (rank) doc.text(rank, signatureX, signatureY + 72, { align: 'center' })
        const nip = String(firstRow.nip ?? signer?.nip ?? '')
        if (nip) doc.text(`NIP. ${nip}`, signatureX, signatureY + 84, { align: 'center' })

        const totalPages = doc.getNumberOfPages()
        for (let page = 1; page <= totalPages; page += 1) {
          doc.setPage(page)
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7.5)
          doc.text(
            `Hal. ${page} / ${totalPages}`,
            18 + 912.55,
            page === 1 ? tableStartY - 8 : 14,
            { align: 'right' },
          )
        }

        window.open(doc.output('bloburl'), '_blank')
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Gagal mengambil laporan realisasi pendapatan.')
    } finally {
      setReportLoading(false)
    }
  }

  return (
    <div className="w-full overflow-x-auto">
      <div className={`report-form relative overflow-hidden rounded-xl border ${isDarkMode ? 'border-slate-700 bg-slate-800' : 'border-gray-200 bg-white'}`}>
        <div className={`border-b px-4 py-3 text-center ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
          <select value={jenisPenerimaan} onChange={(event) => setJenisPenerimaan(event.target.value)} className={`h-10 min-w-[220px] px-3 text-sm ${inputSurfaceClass}`} aria-label="Jenis penerimaan">
            <option value="S">Provinsi dan Opsen</option>
            <option value="P">Penerimaan Provinsi</option>
            <option value="K">Penerimaan Opsen</option>
          </select>
        </div>

        <div className={`grid grid-cols-[200px_1fr] border-b ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
          <div className={`border-r px-4 py-2.5 text-xs font-semibold ${sideLabelClass}`}>Periode</div>
          <div className="flex items-center gap-3 px-4 py-2.5">
            <select value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} className={`h-10 min-w-[130px] px-3 text-sm ${inputSurfaceClass}`} aria-label="Bulan periode">
              {monthOptions.map((month) => <option key={month} value={month}>{month}</option>)}
            </select>
            <select value={selectedYear} onChange={(event) => setSelectedYear(event.target.value)} className={`h-10 min-w-[88px] px-3 text-sm ${inputSurfaceClass}`} aria-label="Tahun periode">
              {years.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
            <label className={`inline-flex items-center gap-2 ${isDarkMode ? 'text-slate-100' : 'text-black'}`}>
              <input type="checkbox" checked={perWilayahRegistrasi} onChange={(event) => setPerWilayahRegistrasi(event.target.checked)} className="h-4 w-4" />
              <span>per Wilayah Registrasi</span>
            </label>
          </div>
        </div>

        <div className={`grid grid-cols-[200px_1fr] border-b ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
          <div className={`border-r px-4 py-2.5 text-xs font-semibold ${sideLabelClass}`}>Wilayah</div>
          <div className="px-4 py-2.5">
            <select value={selectedUptId} onChange={(event) => setSelectedUptId(event.target.value)} disabled={!canViewAll} className={`h-10 min-w-[450px] px-3 text-sm disabled:cursor-not-allowed disabled:opacity-70 ${inputSurfaceClass}`} aria-label="Wilayah">
              {canViewAll && <option value="">Semua Wilayah</option>}
              {uptOptions.map((item) => <option key={item.idupt} value={item.idupt}>{item.nmupt ?? item.kdupt ?? item.idupt}</option>)}
            </select>
          </div>
        </div>

        <div className={`grid grid-cols-[200px_1fr] border-b ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
          <div className={`border-r px-4 py-2.5 text-xs font-semibold ${sideLabelClass}`}>Penandatangan</div>
          <div className="px-4 py-2.5">
            <select value={selectedPegawaiId} onChange={(event) => setSelectedPegawaiId(event.target.value)} className={`h-10 min-w-[220px] px-3 text-sm ${inputSurfaceClass}`} aria-label="Penandatangan">
              <option value="">- Penandatangan -</option>
              {pegawaiOptions.map((item) => <option key={item.idpegawai} value={item.idpegawai}>{item.nama ?? `Pegawai ${item.idpegawai}`}</option>)}
            </select>
          </div>
        </div>

        <div className={`flex items-center justify-end gap-2 border-t px-4 py-3 ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
          <select value={format} onChange={(event) => setFormat(event.target.value)} className={`h-10 w-[112px] px-3 text-sm ${inputSurfaceClass}`} aria-label="Format laporan">
            <option value="pdf">pdf</option>
            <option value="xlsx">xlsx</option>
          </select>
          <button type="button" onClick={() => void handleCetakData()} disabled={reportLoading || (!canViewAll && !selectedUptId)} className={`inline-flex min-h-10 min-w-[170px] items-center justify-center gap-2 rounded-md px-8 py-2 text-xs font-bold tracking-widest text-white shadow-lg transition ${isDarkMode ? 'bg-green-600 hover:bg-green-500' : 'bg-green-600 hover:bg-green-700'} ${reportLoading ? 'cursor-wait opacity-75' : ''}`}>
            {reportLoading ? 'MEMPROSES...' : 'CETAK DATA'}
          </button>
        </div>
      </div>
    </div>
  )
}
