import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { jnsKendaraanApi, type JnsKendaraan } from '../../../Api/jnskendaraan'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { masterKecamatanApi, type MasterKecamatan } from '../../../Api/masterkecamatan'
import { masterKelurahanApi, type MasterKelurahan } from '../../../Api/masterkelurahan'
import { masterMerkApi, type MasterMerk } from '../../../Api/mastermerk'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

const laporanDefault = 'Blokir Kendaraan'

const bulanOptions = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
]

const tahunOptions = ['2026', '2025', '2024']

const buildPeriodeValue = (year: string) => year

const getMonthLabel = (monthValue: string) =>
  bulanOptions.find((item) => item.value === monthValue)?.label ?? monthValue

const formatTanggalIndonesia = (value: string) => {
  if (!value) return ''

  const parsedDate = new Date(value)
  if (!Number.isNaN(parsedDate.getTime())) {
    const year = parsedDate.getFullYear()
    const month = String(parsedDate.getMonth() + 1).padStart(2, '0')
    const day = String(parsedDate.getDate()).padStart(2, '0')
    return `${day}/${month}/${year}`
  }

  const cleaned = value.trim()
  const match = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return cleaned
  return `${match[3]}/${match[2]}/${match[1]}`
}

export const LaporanBlokirKendaraanPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const laporan = laporanDefault
  const now = new Date()
  const [reportLoading, setReportLoading] = useState(false)
  const [reportFormat, setReportFormat] = useState('pdf')
  const [selectedBulan, setSelectedBulan] = useState(String(now.getMonth() + 1).padStart(2, '0'))
  const [selectedTahun, setSelectedTahun] = useState(String(now.getFullYear()))
  const [kodeKendaraan, setKodeKendaraan] = useState('Semua')
  const [jenisRoda, setJenisRoda] = useState('')
  const [jenisKendaraanOptions, setJenisKendaraanOptions] = useState<JnsKendaraan[]>([])
  const [selectedJnsKendaraanId, setSelectedJnsKendaraanId] = useState('')
  const [merkOptions, setMerkOptions] = useState<MasterMerk[]>([])
  const [selectedMerkId, setSelectedMerkId] = useState('')
  const [kabKotaOptions, setKabKotaOptions] = useState<MasterKabKota[]>([])
  const [selectedKabKotaId, setSelectedKabKotaId] = useState('')
  const [kecamatanOptions, setKecamatanOptions] = useState<MasterKecamatan[]>([])
  const [selectedKecamatanId, setSelectedKecamatanId] = useState('')
  const [kelurahanOptions, setKelurahanOptions] = useState<MasterKelurahan[]>([])
  const [selectedKelurahanId, setSelectedKelurahanId] = useState('')
  const [selectedPenandatangan, setSelectedPenandatangan] = useState('Admin e-SAMSAT')
  const reportBaseUrl = joinUrl('http://127.0.0.1:8000/api/v1', '/report/datablokir/')
  const inputSurfaceClass = isDarkMode
    ? 'bg-slate-900 border-slate-500 text-slate-100'
    : 'bg-gray-100 border-gray-300 text-gray-700'

  const rowsFromResponse = (payload: unknown): Array<Record<string, unknown>> => {
    if (Array.isArray(payload)) {
      return payload.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    }

    if (typeof payload === 'object' && payload !== null) {
      const source = payload as { data?: unknown; items?: unknown }
      if (Array.isArray(source.data)) {
        return source.data.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      }
      if (Array.isArray(source.items)) {
        return source.items.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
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

  const formatTanggalCetak = () => {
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
    const day = now.getDate()
    const month = months[now.getMonth()] ?? ''
    const year = now.getFullYear()
    return `${day} ${month} ${year}`
  }

  const handleKabKotaChange = (value: string) => {
    setSelectedKabKotaId(value)
    setKecamatanOptions([])
    setSelectedKecamatanId('')
    setKelurahanOptions([])
    setSelectedKelurahanId('')
  }

  const handleKecamatanChange = (value: string) => {
    setSelectedKecamatanId(value)
    setKelurahanOptions([])
    setSelectedKelurahanId('')
  }

  const handleCetakData = async () => {
    setReportLoading(true)
    try {
      const reportQuery = new URLSearchParams()
      reportQuery.set('periode', buildPeriodeValue(selectedTahun))
      if (selectedJnsKendaraanId) {
        reportQuery.set('jnskendid', selectedJnsKendaraanId)
      }
      if (selectedKabKotaId) {
        reportQuery.set('idkabkota', selectedKabKotaId)
      }
      if (selectedKecamatanId) {
        reportQuery.set('idkecamatan', selectedKecamatanId)
      }
      if (selectedKelurahanId) {
        reportQuery.set('idkelurahan', selectedKelurahanId)
      }
      if (selectedMerkId) {
        reportQuery.set('idmerk', selectedMerkId)
      }
      if (kodeKendaraan && kodeKendaraan !== 'Semua') {
        reportQuery.set('kdranmor', kodeKendaraan)
      }
      if (jenisRoda) {
        reportQuery.set('jenisroda', jenisRoda)
      }

      const reportUrl = `${reportBaseUrl}?${reportQuery.toString()}`
      const response = await apiFetchJson<unknown>(reportUrl, { method: 'GET' })
      const rows = rowsFromResponse(response)

      const sortedRows = [...rows].sort((left, right) => {
        const leftKategori = getFirstValue(left, ['groupjeniskend', 'jnskendnm', 'jenis_kendaraan', 'jnskendaraan', 'kategori', 'kelompok'])
        const rightKategori = getFirstValue(right, ['groupjeniskend', 'jnskendnm', 'jenis_kendaraan', 'jnskendaraan', 'kategori', 'kelompok'])
        const kategoriCompare = leftKategori.localeCompare(rightKategori, 'id', { sensitivity: 'base' })
        if (kategoriCompare !== 0) return kategoriCompare

        const leftNopol = getFirstValue(left, ['nopolisi', 'nopol', 'no_polisi', 'noPolisi', 'kodepolisi'])
        const rightNopol = getFirstValue(right, ['nopolisi', 'nopol', 'no_polisi', 'noPolisi', 'kodepolisi'])
        return leftNopol.localeCompare(rightNopol, 'id', { sensitivity: 'base' })
      })

      let currentPreparedKategori = ''
      let currentPreparedNomor = 0
      const preparedRows = sortedRows.map((row) => {
        const nama = getFirstValue(row, ['namapemilik', 'nama_pemilik', 'nama'])
        const alamat = getFirstValue(row, ['alamat', 'alamat_pemilik', 'alamatpemilik'])
        const namaAlamat = [nama, alamat].filter(Boolean).join('\n')
        const merk = getFirstValue(row, ['merk'])
        const tahun = getFirstValue(row, ['tahun', 'thn_buat', 'tahun_buat'])
        const merkTahun = [merk, tahun].filter(Boolean).join('\n')
        const kategori = getFirstValue(row, ['groupjeniskend', 'jnskendnm', 'jenis_kendaraan', 'jnskendaraan', 'kategori', 'kelompok'])

        if (kategori !== currentPreparedKategori) {
          currentPreparedKategori = kategori
          currentPreparedNomor = 1
        } else {
          currentPreparedNomor += 1
        }

        return {
          no: String(currentPreparedNomor),
          nopol: getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'noPolisi', 'kodepolisi']),
          tnk: getFirstValue(row, ['tnk', 'tnkb', 'milik', 'kepemilikan']),
          namaAlamat,
          merkTahun,
          tipe: getFirstValue(row, ['tipekendaraan', 'tipe', 'type']),
          noRangka: getFirstValue(row, ['norangka', 'nomor_rangka', 'no_rangka']),
          noMesin: getFirstValue(row, ['nomesin', 'nomor_mesin', 'no_mesin']),
          warna: getFirstValue(row, ['warna']),
          stnkSd: formatTanggalIndonesia(getFirstValue(row, ['sdstnk', 'stnk_sd', 'stnksd', 'tgl_akhir_stnk'])),
          tanggalBlokir: formatTanggalIndonesia(getFirstValue(row, ['tanggalblokir', 'tanggal_blokir', 'tglblokir', 'tgl_blokir'])),
          kategori,
        }
      })

      const body: Array<
        Array<string> |
        Array<{
          content: string
          colSpan: number
          styles: { fontStyle: 'bold'; halign: 'left'; fillColor: [number, number, number] }
        }>
      > = []
      let currentKategori = ''

      preparedRows.forEach((row) => {
        if (row.kategori && row.kategori !== currentKategori) {
          currentKategori = row.kategori
          body.push([
            {
              content: currentKategori,
              colSpan: 11,
              styles: {
                fontStyle: 'bold',
                halign: 'left',
                fillColor: [240, 240, 240],
              },
            },
          ])
        }

        body.push([
          row.no,
          row.nopol,
          row.tnk,
          row.namaAlamat,
          row.merkTahun,
          row.tipe,
          row.noRangka,
          row.noMesin,
          row.warna,
          row.stnkSd,
          row.tanggalBlokir,
        ])
      })

      if (reportFormat === 'xlsx') {
        const excelRows = preparedRows.map((row) => ({
          No: row.no,
          'No.Polisi': row.nopol,
          TNK: row.tnk,
          'Nama / Alamat Pemilik': row.namaAlamat.replaceAll('\n', ' - '),
          'Merk / Tahun': row.merkTahun.replaceAll('\n', ' - '),
          'Tipe Kendaraan': row.tipe,
          'Nomor Rangka': row.noRangka,
          'Nomor Mesin': row.noMesin,
          Warna: row.warna,
          'STNK s/d': row.stnkSd,
          'Tanggal Blokir': row.tanggalBlokir,
        }))
        const worksheet = XLSX.utils.json_to_sheet(excelRows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Blokir Kendaraan')
        XLSX.writeFile(workbook, `RPT_BLOKIR_${buildPeriodeValue(selectedTahun)}.xlsx`)
        return
      }

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'pt',
        format: 'a4',
      })

      autoTable(doc, {
        startY: 92,
        head: [[
          'No.',
          'No.Polisi',
          'TNK',
          'Nama / Alamat Pemilik',
          'Merk\nTahun',
          'Tipe Kendaraan',
          'Nomor Rangka',
          'Nomor Mesin',
          'Warna',
          'STNK\ns/d',
          'Tanggal\nBlokir',
        ]],
        body,
        styles: {
          font: 'helvetica',
          fontSize: 5.7,
          cellPadding: 2,
          overflow: 'linebreak',
          lineWidth: 0.35,
          lineColor: [120, 120, 120],
          textColor: [30, 30, 30],
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [20, 20, 20],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          lineWidth: 0.45,
          lineColor: [80, 80, 80],
        },
        columnStyles: {
          0: { cellWidth: 22, halign: 'center' },
          1: { cellWidth: 44 },
          2: { cellWidth: 34, halign: 'center' },
          3: { cellWidth: 196 },
          4: { cellWidth: 52 },
          5: { cellWidth: 102 },
          6: { cellWidth: 88 },
          7: { cellWidth: 82 },
          8: { cellWidth: 50 },
          9: { cellWidth: 40, halign: 'center' },
          10: { cellWidth: 44, halign: 'center' },
        },
        margin: { left: 24, right: 24, top: 20, bottom: 24 },
      })

      const tableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
      let signaturePage = doc.getNumberOfPages()
      doc.setPage(signaturePage)

      const pageHeight = doc.internal.pageSize.getHeight()
      const signatureHeight = 120
      const signatureStartY = (tableState.lastAutoTable?.finalY ?? 92) + 18

      if (signatureStartY + signatureHeight > pageHeight - 24) {
        doc.addPage()
        signaturePage = doc.getNumberOfPages()
        doc.setPage(signaturePage)
      }

      const signatureY =
        signaturePage === doc.getNumberOfPages() && signatureStartY + signatureHeight <= pageHeight - 24
          ? Math.max(signatureStartY + 4, 132)
          : 132
      const signatureCenterX = 690

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.text(formatTanggalCetak(), signatureCenterX, signatureY, { align: 'center' })
      doc.text('Admin', signatureCenterX, signatureY + 14, { align: 'center' })

      doc.setFont('helvetica', 'bold')
      doc.text(selectedPenandatangan, signatureCenterX, signatureY + 66, { align: 'center' })

      doc.setFont('helvetica', 'normal')
      doc.text('NIP. 000000000000000000', signatureCenterX, signatureY + 80, { align: 'center' })

      const totalPages = doc.getNumberOfPages()
      const periodeLabel = `${getMonthLabel(selectedBulan).toUpperCase()} ${selectedTahun}`
      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page)

        if (page === 1) {
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)
          doc.text('PEMERINTAH PROVINSI MALUKU UTARA', 421, 20, { align: 'center' })
          doc.text('DAFTAR BLOKIR KENDARAAN RODA 4', 421, 31, { align: 'center' })
          doc.text('DI KOTA TERNATE', 421, 42, { align: 'center' })
          doc.text(`DATA PER ${periodeLabel}`, 421, 53, { align: 'center' })
        }

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.text(`Hal. ${page} / ${totalPages}`, 812, page === 1 ? 70 : 22, { align: 'right' })

        if (page === totalPages) {
          doc.setLineWidth(0.5)
          doc.line(24, 560, 818, 560)
        }
      }

      window.open(doc.output('bloburl'), '_blank')
    } catch {
      window.alert('Gagal mengambil report blokir kendaraan untuk dicetak.')
    } finally {
      setReportLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    const loadDropdownKendaraan = async () => {
      try {
        const [jenisKendaraanRes, merkRes] = await Promise.all([
          jnsKendaraanApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal }),
          masterMerkApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal }),
        ])

        setJenisKendaraanOptions(Array.isArray(jenisKendaraanRes.items) ? jenisKendaraanRes.items : [])
        setMerkOptions(Array.isArray(merkRes.items) ? merkRes.items : [])
      } catch {
        setJenisKendaraanOptions([])
        setMerkOptions([])
      }
    }

    void loadDropdownKendaraan()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    const loadKabKota = async () => {
      try {
        const response = await masterKabKotaApi.dropdown(
          { page: 1, limit: 200 },
          { signal: controller.signal },
        )
        setKabKotaOptions(Array.isArray(response.items) ? response.items : [])
      } catch {
        setKabKotaOptions([])
        setSelectedKabKotaId('')
      }
    }

    void loadKabKota()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const idkabkota = Number(selectedKabKotaId)

    if (!Number.isFinite(idkabkota) || idkabkota <= 0) {
      setKecamatanOptions([])
      setSelectedKecamatanId('')
      setKelurahanOptions([])
      setSelectedKelurahanId('')
      return () => controller.abort()
    }

    const loadKecamatan = async () => {
      try {
        const response = await masterKecamatanApi.dropdown(
          { page: 1, limit: 200, idkabkota },
          { signal: controller.signal },
        )
        const items = (Array.isArray(response.items) ? response.items : []).filter(
          (item) => Number(item.idkabkota) === idkabkota,
        )
        setKecamatanOptions(items)
        setSelectedKecamatanId((prev) => (prev && items.some((item) => String(item.idkecamatan) === prev) ? prev : ''))
      } catch {
        setKecamatanOptions([])
        setSelectedKecamatanId('')
      }
    }

    void loadKecamatan()
    return () => controller.abort()
  }, [selectedKabKotaId])

  useEffect(() => {
    const controller = new AbortController()
    const idkecamatan = Number(selectedKecamatanId)

    if (!Number.isFinite(idkecamatan) || idkecamatan <= 0) {
      setKelurahanOptions([])
      setSelectedKelurahanId('')
      return () => controller.abort()
    }

    const loadKelurahan = async () => {
      try {
        const response = await masterKelurahanApi.dropdown(
          { page: 1, limit: 200, idkecamatan },
          { signal: controller.signal },
        )
        const items = (Array.isArray(response.items) ? response.items : []).filter(
          (item) => Number(item.idkecamatan) === idkecamatan,
        )
        setKelurahanOptions(items)
        setSelectedKelurahanId((prev) => (prev && items.some((item) => String(item.idkelurahan) === prev) ? prev : ''))
      } catch {
        setKelurahanOptions([])
        setSelectedKelurahanId('')
      }
    }

    void loadKelurahan()
    return () => controller.abort()
  }, [selectedKecamatanId])

  return (
    <div className="w-full overflow-x-auto">
      <div
        className={`min-w-[860px] border rounded-md ${
          isDarkMode ? 'border-slate-600 bg-slate-800' : 'border-gray-300 bg-white'
        }`}
      >
        <div
          className={`px-3 py-1 text-center text-[13px] font-bold rounded-t-md ${
            isDarkMode ? 'bg-slate-700 text-slate-100' : 'bg-[#9dbbe8] text-[#12213d]'
          }`}
        >
          Daftar Induk
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Laporan
          </div>
          <div className="px-2 py-1.5">
            <div className="flex items-center gap-3">
              <div className={`w-[220px] h-6 px-2 flex items-center border rounded-sm text-xs ${inputSurfaceClass}`}>
                {laporan}
              </div>
            </div>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Periode
          </div>
          <div className="px-2 py-1.5 flex items-center gap-2">
            <select
              value={selectedBulan}
              onChange={(event) => setSelectedBulan(event.target.value)}
              className={`h-6 min-w-[104px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              {bulanOptions.map((bulan) => (
                <option key={bulan.value} value={bulan.value}>
                  {bulan.label}
                </option>
              ))}
            </select>
            <select
              value={selectedTahun}
              onChange={(event) => setSelectedTahun(event.target.value)}
              className={`h-6 min-w-[72px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              {tahunOptions.map((tahun) => (
                <option key={tahun} value={tahun}>
                  {tahun}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Kendaraan
          </div>
          <div className="px-2 py-1.5 space-y-1.5">
            <div className="flex items-center gap-2">
              <select
                value={kodeKendaraan}
                onChange={(event) => setKodeKendaraan(event.target.value)}
                className={`h-6 px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="Semua">Semua</option>
                <option value="H">H</option>
                <option value="K">K</option>
                <option value="M">M</option>
              </select>
              <select
                value={jenisRoda}
                onChange={(event) => setJenisRoda(event.target.value)}
                className={`h-6 px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="">Semua</option>
                <option value="Roda 4">Roda 4</option>
                <option value="Roda 2,3">Roda 2,3</option>
              </select>
              <select
                value={selectedJnsKendaraanId}
                onChange={(event) => setSelectedJnsKendaraanId(event.target.value)}
                className={`h-6 min-w-[190px] px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="">Semua</option>
                {jenisKendaraanOptions.length === 0 ? (
                  <option value="">Data jenis kendaraan tidak tersedia</option>
                ) : (
                  jenisKendaraanOptions.map((item) => (
                    <option key={item.jnskendid} value={item.jnskendid}>
                      {item.jnskendid} -- {item.jnskend}
                    </option>
                  ))
                )}
              </select>
            </div>
            <select
              value={selectedMerkId}
              onChange={(event) => setSelectedMerkId(event.target.value)}
              className={`h-6 min-w-[244px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="">Semua</option>
              {merkOptions.length === 0 ? (
                <option value="">Data merk tidak tersedia</option>
              ) : (
                merkOptions.map((item) => (
                  <option key={item.idmerk} value={String(item.idmerk)}>
                    {item.kdmerk ?? item.idmerk} . {item.nmmerk}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Wilayah
          </div>
          <div className="px-2 py-1.5 flex items-center gap-2">
            <select
              value={selectedKabKotaId}
              onChange={(event) => handleKabKotaChange(event.target.value)}
              className={`h-6 min-w-[120px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="">Semua</option>
              {kabKotaOptions.length === 0 ? (
                <option value="">Data kabupaten tidak tersedia</option>
              ) : (
                kabKotaOptions.map((item) => (
                  <option key={item.idkabkota} value={String(item.idkabkota)}>
                    {item.nmkabkota}
                  </option>
                ))
              )}
            </select>
            <select
              value={selectedKecamatanId}
              onChange={(event) => handleKecamatanChange(event.target.value)}
              disabled={!selectedKabKotaId}
              className={`h-6 min-w-[130px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="">Semua</option>
              {kecamatanOptions.length === 0 ? (
                <option value="">Data kecamatan tidak tersedia</option>
              ) : (
                kecamatanOptions.map((item) => (
                  <option key={item.idkecamatan} value={String(item.idkecamatan)}>
                    {item.nmkecamatan}
                  </option>
                ))
              )}
            </select>
            <select
              value={selectedKelurahanId}
              onChange={(event) => setSelectedKelurahanId(event.target.value)}
              disabled={!selectedKecamatanId}
              className={`h-6 min-w-[90px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="">Semua</option>
              {kelurahanOptions.length === 0 ? (
                <option value="">Data kelurahan tidak tersedia</option>
              ) : (
                kelurahanOptions.map((item) => (
                  <option key={item.idkelurahan} value={String(item.idkelurahan)}>
                    {item.nmkelurahan}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-y ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Penandatangan
          </div>
          <div className="px-2 py-1.5">
            <select
              value={selectedPenandatangan}
              onChange={(event) => setSelectedPenandatangan(event.target.value)}
              className={`h-6 min-w-[160px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option>Admin e-SAMSAT</option>
              <option>DITLANTAS</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end items-center gap-2 px-2 py-1.5">
          <select
            value={reportFormat}
            onChange={(event) => setReportFormat(event.target.value)}
            className={`h-6 px-1 border rounded-sm text-xs ${inputSurfaceClass}`}
          >
            <option value="pdf">pdf</option>
            <option value="xlsx">xlsx</option>
          </select>
          <button
            type="button"
            onClick={() => void handleCetakData()}
            disabled={reportLoading}
            className={`h-6 px-3 rounded-full border text-[11px] font-bold tracking-wide ${
              isDarkMode
                ? 'bg-slate-700 border-slate-500 text-slate-100'
                : 'bg-gradient-to-b from-white to-gray-200 border-gray-400 text-gray-700'
            } ${reportLoading ? 'opacity-60' : ''}`}
          >
            {reportLoading ? 'MEMPROSES...' : 'CETAK DATA'}
          </button>
        </div>
      </div>
    </div>
  )
}
