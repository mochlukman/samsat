import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { API_V1_BASE_URL } from '../../../Api/api'
import { jnsKendaraanApi, type JnsKendaraan } from '../../../Api/jnskendaraan'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { masterKecamatanApi, type MasterKecamatan } from '../../../Api/masterkecamatan'
import { masterKelurahanApi, type MasterKelurahan } from '../../../Api/masterkelurahan'
import { masterMerkApi, type MasterMerk } from '../../../Api/mastermerk'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

const laporanDefault = 'Tanggal Akhir Pajak.'

const getTodayDateValue = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const LaporanAkhirPajakPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const laporan = laporanDefault
  const periodeInputRef = useRef<HTMLInputElement | null>(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [reportFormat, setReportFormat] = useState('pdf')
  const [selectedPeriode, setSelectedPeriode] = useState(getTodayDateValue)
  const [kodeKendaraan, setKodeKendaraan] = useState('')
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
  const [selectedPenandatangan, setSelectedPenandatangan] = useState('Astuty Djamin')
  const reportBaseUrl = joinUrl(API_V1_BASE_URL, 'report/akhirpajak/')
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

  const getFirstValue = (
    row: Record<string, unknown>,
    keys: string[],
  ): string => {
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
      'JANUARI',
      'FEBRUARI',
      'MARET',
      'APRIL',
      'MEI',
      'JUNI',
      'JULI',
      'AGUSTUS',
      'SEPTEMBER',
      'OKTOBER',
      'NOVEMBER',
      'DESEMBER',
    ]
    const now = new Date()
    const day = now.getDate()
    const month = months[now.getMonth()] ?? ''
    const year = now.getFullYear()
    return `${day} ${month} ${year}`
  }

  const formatPeriodeDisplay = (value: string) => {
    if (!value) return ''
    const [year, month, day] = value.split('-')
    if (!year || !month || !day) return value
    return `${day}/${month}/${year}`
  }

  const formatPeriodeFileName = (value: string) => {
    if (!value) return 'periode'
    return value.replaceAll('-', '')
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
      if (selectedPeriode) {
        reportQuery.set('akhirskp', selectedPeriode)
      }
      if (jenisRoda) {
        reportQuery.set('roda', jenisRoda)
      }
      if (selectedJnsKendaraanId) {
        reportQuery.set('jnskendid', selectedJnsKendaraanId)
      }
      if (selectedKabKotaId) {
        reportQuery.set('idkabkota', selectedKabKotaId)
      }

      const reportUrl = reportQuery.size > 0 ? `${reportBaseUrl}?${reportQuery.toString()}` : reportBaseUrl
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

        const rodaGroup = getFirstValue(row, ['jenisroda', 'roda', 'jumlah_roda'])
        const jenisGroup = getFirstValue(row, ['jnskendnm', 'jenis_kendaraan', 'jnskendaraan', 'kategori', 'kelompok'])
        return {
          no: String(currentPreparedNomor),
          nopol: getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'noPolisi', 'kodepolisi']),
          tnk: getFirstValue(row, ['tnk', 'tnkb', 'milik', 'kepemilikan']),
          namaAlamat,
          nobpkb: getFirstValue(row, ['nobpkb', 'no_bpkb', 'bpkb']),
          merkTahun,
          tipe: getFirstValue(row, ['tipekendaraan', 'tipe', 'type']),
          noRangka: getFirstValue(row, ['norangka', 'nomor_rangka', 'no_rangka']),
          noMesin: getFirstValue(row, ['nomesin', 'nomor_mesin', 'no_mesin']),
          warna: getFirstValue(row, ['warna']),
          stnkSd: getFirstValue(row, ['sdstnk', 'stnk_sd', 'stnksd', 'tgl_akhir_stnk']),
          tanggalSkp: getFirstValue(row, ['tglskp', 'tanggal_skp', 'tgl_skp', 'tanggalakhirpajak', 'tgl_akhir_pajak']),
          kategori,
          rodaGroup: rodaGroup || 'Roda Tidak Diketahui',
          jenisGroup: jenisGroup || 'Jenis Tidak Diketahui',
        }
      })

      type PreparedRow = (typeof preparedRows)[number]

      const rodaOrder: string[] = []
      const rodaMap = new Map<
        string,
        { jenisOrder: string[]; jenisMap: Map<string, PreparedRow[]> }
      >()

      preparedRows.forEach((row) => {
        const rodaKey = row.rodaGroup || 'Roda Tidak Diketahui'
        if (!rodaMap.has(rodaKey)) {
          rodaOrder.push(rodaKey)
          rodaMap.set(rodaKey, { jenisOrder: [], jenisMap: new Map() })
        }
        const rodaGroups = rodaMap.get(rodaKey)!
        const jenisKey = row.kategori ?? ''
        if (!rodaGroups.jenisMap.has(jenisKey)) {
          rodaGroups.jenisOrder.push(jenisKey)
          rodaGroups.jenisMap.set(jenisKey, [])
        }
        rodaGroups.jenisMap.get(jenisKey)!.push(row)
      })

      const buildBodyFromRows = (rows: PreparedRow[], sectionTitle: string) => {
        const tableRows = []

        if (sectionTitle) {
          tableRows.push([
            {
              content: sectionTitle,
              colSpan: 12,
              styles: {
                fontStyle: 'bold' as const,
                halign: 'left' as const,
                fillColor: [224, 224, 224] as [number, number, number],
              },
            },
          ])
        }

        rows.forEach((row) => {
          tableRows.push([
            row.no,
            row.nopol,
            row.tnk,
            row.namaAlamat,
            row.nobpkb,
            row.merkTahun,
            row.tipe,
            row.noRangka,
            row.noMesin,
            row.warna,
            row.stnkSd,
            row.tanggalSkp,
          ])
        })

        if (rows.length === 0) {
          tableRows.push(['', '', '', '', '', '', '', '', '', '', '', ''])
        }

        return tableRows
      }

      const pages: Array<{
        roda: string
        jenis: string
        rows: PreparedRow[]
        hasWheelHeader: boolean
      }> = []

      rodaOrder.forEach((rodaKey) => {
        const rodaGroups = rodaMap.get(rodaKey)
        if (!rodaGroups) return
        rodaGroups.jenisOrder.forEach((jenis, index) => {
          pages.push({
            roda: rodaKey,
            jenis,
            rows: rodaGroups.jenisMap.get(jenis) ?? [],
            hasWheelHeader: index === 0,
          })
        })
      })

      if (pages.length === 0) {
        pages.push({
          roda: 'Roda Tidak Diketahui',
          jenis: '',
          rows: [],
          hasWheelHeader: true,
        })
      }

      if (reportFormat === 'xlsx') {
        const excelRows = preparedRows.map((row) => ({
          No: row.no,
          'No.Polisi': row.nopol,
          TNK: row.tnk,
          'Nama / Alamat Pemilik': row.namaAlamat.replaceAll('\n', ' - '),
          'No.BPKB': row.nobpkb,
          'Merk / Tahun': row.merkTahun.replaceAll('\n', ' - '),
          'Tipe Kendaraan': row.tipe,
          'Nomor Rangka': row.noRangka,
          'Nomor Mesin': row.noMesin,
          Warna: row.warna,
          'STNK s/d - Tanggal SKP': [row.stnkSd, row.tanggalSkp].filter(Boolean).join(' | '),
        }))
        const worksheet = XLSX.utils.json_to_sheet(excelRows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Daftar Induk')
        XLSX.writeFile(workbook, `RPT_INDUK_${formatPeriodeFileName(selectedPeriode)}.xlsx`)
        return
      }

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'pt',
        format: 'a4',
      })

      const pageGroupInfo: Record<
        number,
        {
          roda: string
          jenis: string
          showWheelHeader: boolean
          tableStartPage: number
          tableStartY: number
        }
      > = {}

      const head = [[
        'No.',
        'No.Polisi',
        'TNK',
        'Nama / Alamat Pemilik',
        'No.BPKB',
        'Merk\nTahun',
        'Tipe Kendaraan',
        'Nomor Rangka',
        'Nomor Mesin',
        'Warna',
        'STNK\ns/d',
        'Tanggal\nSKP',
      ]]
      const tableStartY = 40
      const tableMargin = { left: 24, right: 24, bottom: 24 }
      let shouldAddPage = false

      pages.forEach((pageData) => {
        if (shouldAddPage) {
          doc.addPage()
        }
        const startY = pageData.hasWheelHeader ? 70 : tableStartY
        const marginTop = pageData.hasWheelHeader ? 10 : 16
        const tableStartPage = doc.getNumberOfPages()
        autoTable(doc, {
          startY,
          head,
          body: buildBodyFromRows(pageData.rows, pageData.jenis),
          styles: {
            font: 'helvetica',
            fontSize: 6.2,
            cellPadding: 2,
            overflow: 'linebreak',
            lineWidth: 0.2,
            lineColor: [140, 140, 140],
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [20, 20, 20],
            fontStyle: 'bold',
            halign: 'center',
            valign: 'middle',
            lineWidth: 0.3,
            lineColor: [90, 90, 90],
          },
          columnStyles: {
            0: { cellWidth: 22, halign: 'center' },
            1: { cellWidth: 50 },
            2: { cellWidth: 34 },
            3: { cellWidth: 170 },
            4: { cellWidth: 50 },
            5: { cellWidth: 50 },
            6: { cellWidth: 98 },
            7: { cellWidth: 78 },
            8: { cellWidth: 78 },
            9: { cellWidth: 56 },
            10: { cellWidth: 52, halign: 'center' },
            11: { cellWidth: 52, halign: 'center' },
          },
          margin: { ...tableMargin, top: marginTop },
          didDrawPage: () => {
            const currentPage = doc.getCurrentPageInfo().pageNumber
            if (!pageGroupInfo[currentPage]) {
              pageGroupInfo[currentPage] = {
                roda: pageData.roda,
                jenis: pageData.jenis,
                showWheelHeader: pageData.hasWheelHeader && currentPage === tableStartPage,
                tableStartPage,
                tableStartY: startY,
              }
            }
          },
        })
        shouldAddPage = true
      })

      const tableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
      let signaturePage = doc.getNumberOfPages()
      doc.setPage(signaturePage)

      const pageHeight = doc.internal.pageSize.getHeight()
      const signatureHeight = 92
      const signatureStartY = (tableState.lastAutoTable?.finalY ?? 92) + 24

      if (signatureStartY + signatureHeight > pageHeight - 24) {
        doc.addPage()
        signaturePage = doc.getNumberOfPages()
        doc.setPage(signaturePage)
      }

      const signatureY =
        signaturePage === doc.getNumberOfPages() && signatureStartY + signatureHeight <= pageHeight - 24
          ? signatureStartY
          : 70
      const blockWidth = 140
      const marginRight = 40
      const signatureBlockCenter = doc.internal.pageSize.getWidth() - marginRight - blockWidth / 2

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.2)
      doc.text(`Ternate, ${formatTanggalCetak()}`, signatureBlockCenter, signatureY, { align: 'center' })
      doc.text(selectedPenandatangan, signatureBlockCenter, signatureY + 14, { align: 'center' })
      doc.text('', signatureBlockCenter, signatureY + 26, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6.2)
      doc.text('Admin e-SAMSAT', signatureBlockCenter, signatureY + 50, { align: 'center' })
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.2)
      doc.text('NIP. 00000000000000000000', signatureBlockCenter, signatureY + 62, { align: 'center' })

      const totalPages = doc.getNumberOfPages()
      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page)
        const pageInfo = pageGroupInfo[page]

        const shouldDrawWheelHeader = Boolean(pageInfo?.showWheelHeader)
        if (shouldDrawWheelHeader) {
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)
          doc.text('PEMERINTAH PROVINSI MALUKU UTARA', 421, 20, { align: 'center' })
          doc.text(`DAFTAR AKHIR MASA PAJAK KENDARAAN RODA ${pageInfo?.roda ?? ''}`, 421, 31, {
            align: 'center',
          })
          doc.text('DI KOTA TERNATE', 421, 42, { align: 'center' })
          doc.text(`TANGGAL ${formatTanggalCetak()}`, 421, 53, { align: 'center' })
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(8)
        }
        const tableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }

        const referenceStartY =
          pageInfo?.tableStartY ??
          tableState.lastAutoTable?.finalY ??
          0
        const pageNumberY = Math.max(referenceStartY - 12, 24)
        doc.text(`Hal. ${page} / ${totalPages}`, 812, pageNumberY, { align: 'right' })

        doc.setLineWidth(0.5)
        doc.line(24, 585, 818, 585)
      }

      window.open(doc.output('bloburl'), '_blank')
    } catch {
      window.alert('Gagal mengambil report untuk dicetak.')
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

        const nextJenisKendaraan = Array.isArray(jenisKendaraanRes.items) ? jenisKendaraanRes.items : []
        const nextMerks = Array.isArray(merkRes.items) ? merkRes.items : []

        setJenisKendaraanOptions(nextJenisKendaraan)
        setMerkOptions(nextMerks)

        setSelectedJnsKendaraanId((prev) => prev)
        setSelectedMerkId((prev) => prev)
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
        const items = Array.isArray(response.items) ? response.items : []
        setKabKotaOptions(items)
        setSelectedKabKotaId((prev) => prev)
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
        setSelectedKecamatanId((prev) => {
          if (prev && items.some((item) => String(item.idkecamatan) === prev)) return prev
          return ''
        })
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
        setSelectedKelurahanId((prev) => {
          if (prev && items.some((item) => String(item.idkelurahan) === prev)) return prev
          return ''
        })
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
        className={`min-w-[860px] border rounded-md ${isDarkMode ? 'border-slate-600 bg-slate-800' : 'border-gray-300 bg-white'
          }`}
      >
        <div
          className={`px-3 py-1 text-center text-[13px] font-bold rounded-t-md ${isDarkMode ? 'bg-slate-700 text-slate-100' : 'bg-[#9dbbe8] text-[#12213d]'
            }`}
        >
          Daftar Induk
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'
            }`}
        >
          <div
            className={`px-3 py-2 border-r ${isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
              }`}
          >
            Laporan
          </div>
          <div className="px-2 py-1.5">
            <div className="flex items-center gap-3">
              <div
                className={`w-[220px] h-6 px-2 flex items-center border rounded-sm text-xs ${inputSurfaceClass
                  }`}
              >
                {laporan}
              </div>
            </div>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'
            }`}
        >
          <div
            className={`px-3 py-2 border-r ${isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
              }`}
          >
            Periode
          </div>
          <div className="px-2 py-1.5 flex items-center gap-2">
            <div className="relative inline-flex items-center">
              <input
                type="text"
                readOnly
                value={formatPeriodeDisplay(selectedPeriode)}
                className={`h-6 w-[106px] px-2 pr-7 border rounded-none text-xs ${inputSurfaceClass}`}
              />
              <input
                ref={periodeInputRef}
                type="date"
                value={selectedPeriode}
                onChange={(event) => setSelectedPeriode(event.target.value)}
                className="pointer-events-none absolute right-0 top-0 h-0 w-0 opacity-0"
                tabIndex={-1}
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => periodeInputRef.current?.showPicker?.()}
                className={`absolute right-0 top-0 flex h-6 w-6 items-center justify-center border rounded-none ${isDarkMode
                    ? 'border-slate-500 bg-slate-700 text-slate-100'
                    : 'border-gray-300 bg-gray-100 text-gray-700'
                  }`}
                aria-label="Pilih periode"
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-none stroke-current" aria-hidden="true">
                  <rect x="2" y="3" width="12" height="11" rx="1" strokeWidth="1.2" />
                  <path d="M5 2v3M11 2v3M2 6.5h12" strokeWidth="1.2" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'
            }`}
        >
          <div
            className={`px-3 py-2 border-r ${isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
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
                <option value="">Semua</option>
                <option>H</option>
                <option>K</option>
                <option>M</option>
              </select>
              <select
                value={jenisRoda}
                onChange={(event) => setJenisRoda(event.target.value)}
                className={`h-6 px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="">Semua</option>
                <option value="4">Roda 4</option>
                <option value="2">Roda 2,3</option>
              </select>
              <select
                value={selectedJnsKendaraanId}
                onChange={(event) => setSelectedJnsKendaraanId(event.target.value)}
                className={`h-6 min-w-[160px] px-1 border rounded-sm ${inputSurfaceClass}`}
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
              className={`h-6 min-w-[140px] px-1 border rounded-sm ${inputSurfaceClass}`}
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
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'
            }`}
        >
          <div
            className={`px-3 py-2 border-r ${isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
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
          className={`grid grid-cols-[180px_1fr] text-xs border-y ${isDarkMode ? 'border-slate-600' : 'border-gray-300'
            }`}
        >
          <div
            className={`px-3 py-2 border-r ${isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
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
              <option>Astuty Djamin</option>
              <option>Rahmat Hidayat</option>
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
            className={`h-6 px-3 rounded-full border text-[11px] font-bold tracking-wide ${isDarkMode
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

