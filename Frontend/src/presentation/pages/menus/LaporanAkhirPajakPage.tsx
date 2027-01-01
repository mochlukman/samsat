import { PeriodeInduk, WilayahInduk } from './FilterDaftarInduk'
import { useFilterDaftarInduk } from './useFilterDaftarInduk'
import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { getStoredAuth } from '../../../Api/auth'
import { listInfoPemda } from '../../../Api/infopemda'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { API_V1_BASE_URL } from '../../../Api/api'
import { jnsKendaraanApi, type JnsKendaraan } from '../../../Api/jnskendaraan'
import { masterMerkApi, type MasterMerk } from '../../../Api/mastermerk'
import { masterPegawaiApi, type MasterPegawaiRead } from '../../../Api/masterpegawai'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config/env'
import { AppDialog, SavingOverlay, SectionCard } from '../../../shared/ui'

export const LaporanAkhirPajakPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState('')
  const [reportFormat, setReportFormat] = useState('pdf')
  const [kodeKendaraan, setKodeKendaraan] = useState('')
  const [jenisRoda, setJenisRoda] = useState('')
  const [jenisKendaraanOptions, setJenisKendaraanOptions] = useState<JnsKendaraan[]>([])
  const [selectedJnsKendaraanId, setSelectedJnsKendaraanId] = useState('')
  const [merkOptions, setMerkOptions] = useState<MasterMerk[]>([])
  const [selectedMerkId, setSelectedMerkId] = useState('')
  const filter = useFilterDaftarInduk()
  const { kabKotaOptions, selectedKabKotaId, selectedKecamatanId, selectedKelurahanId } = filter
  const [pemdaName, setPemdaName] = useState('')
  const [, setCapitalCity] = useState('')
  const [signers, setSigners] = useState<MasterPegawaiRead[]>([])
  const [signer, setSigner] = useState('')
  const reportBaseUrl = joinUrl(API_V1_BASE_URL, 'report/akhirpajak/')
  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const cellClass = 'px-3 py-2.5 text-left align-middle sm:px-4'
  const labelClass = `${cellClass} w-32 text-xs font-semibold sm:w-[15%] ${
    isDarkMode ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'
  }`
  const fieldClass = `min-w-0 rounded border outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-70 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'
  }`
  const controlClass = `${fieldClass} w-full p-2`

  const rowsFromResponse = (payload: unknown): Array<Record<string, unknown>> => {
    if (Array.isArray(payload)) {
      return payload.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    }

    if (typeof payload === 'object' && payload !== null) {
      const source = payload as { data?: unknown; items?: unknown; result?: unknown }
      for (const candidate of [source.data, source.items, source.result]) {
        const nestedRows = rowsFromResponse(candidate)
        if (nestedRows.length > 0) return nestedRows
      }
      return [payload as Record<string, unknown>]
    }

    return []
  }

  const getFirstValue = (
    row: Record<string, unknown>,
    keys: string[],
  ): string => {
    const normalizedRow = new Map(
      Object.entries(row).map(([key, value]) => [key.toLowerCase().replaceAll('_', ''), value]),
    )
    for (const key of keys) {
      const value = row[key] ?? normalizedRow.get(key.toLowerCase().replaceAll('_', ''))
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

  const formatTanggalLaporan = (value: string) => {
    if (!value) return ''
    const datePart = value.slice(0, 10)
    const [year, month, day] = datePart.split('-')
    return year && month && day ? `${day}/${month}/${year}` : value
  }

  const properCase = (value: string) => value
    .toLocaleLowerCase('id-ID')
    .replace(/(^|[\s/-])([a-zà-ÿ])/g, (_, prefix: string, character: string) => `${prefix}${character.toLocaleUpperCase('id-ID')}`)


  const normalizeRodaGroup = (value: string) => {
    const normalized = value.trim().toLowerCase()
    if (normalized === '4' || normalized.includes('roda 4')) return '4'
    if (normalized === '2' || normalized === '3' || normalized.includes('roda 2') || normalized.includes('roda 3')) {
      return '2 dan 3'
    }
    return value.trim()
  }

  const handleCetakData = async () => {
    setReportLoading(true)
    try {
      const reportQuery = new URLSearchParams()
      reportQuery.set('p_thn', filter.selectedTahun)
      reportQuery.set('p_bln', String(Number(filter.selectedBulan)))
      if (signer) reportQuery.set('p_idbuat', signer)
      if (selectedKabKotaId) reportQuery.set('p_idkabkota', selectedKabKotaId)
      if (selectedKecamatanId) reportQuery.set('p_idkecamatan', selectedKecamatanId)
      if (selectedKelurahanId) reportQuery.set('p_idkelurahan', selectedKelurahanId)
      if (kodeKendaraan && kodeKendaraan !== 'Semua') reportQuery.set('p_kdplat', kodeKendaraan)
      if (selectedMerkId) reportQuery.set('p_idmerk', selectedMerkId)
      if (jenisRoda === 'Roda 4') reportQuery.set('p_roda', '4')
      else if (jenisRoda === 'Roda 2,3') reportQuery.set('p_roda', '2')
      if (selectedJnsKendaraanId) reportQuery.set('p_jnskendid', selectedJnsKendaraanId)

      const reportUrl = `${reportBaseUrl}?${reportQuery.toString()}`
      const response = await apiFetchJson<unknown>(reportUrl, { method: 'GET' })
      const rows = rowsFromResponse(response)
      const getDetJenis = (row: Record<string, unknown>) =>
        getFirstValue(row, ['det_jenis', 'detjenis', 'groupjeniskend', 'jnskendnm', 'jenis_kendaraan', 'jnskendaraan', 'kategori', 'kelompok'])
      const getRoda = (row: Record<string, unknown>) =>
        getFirstValue(row, ['roda', 'rodakend', 'jumlahroda', 'jumlah_roda', 'jmlroda', 'jml_roda', 'jenisroda', 'ket1'])
      const rodaSortRank = (value: string) => {
        const normalized = normalizeRodaGroup(value)
        if (normalized === '4') return 0
        if (normalized === '2 dan 3') return 1
        return 2
      }
      const sortedRows = [...rows].sort((left, right) => {
        const leftRoda = normalizeRodaGroup(getRoda(left))
        const rightRoda = normalizeRodaGroup(getRoda(right))
        const rodaCompare = rodaSortRank(leftRoda) - rodaSortRank(rightRoda)
        if (rodaCompare !== 0) return rodaCompare

        const leftKategori = getDetJenis(left)
        const rightKategori = getDetJenis(right)
        const kategoriCompare = leftKategori.localeCompare(rightKategori, 'id', { sensitivity: 'base' })
        if (kategoriCompare !== 0) return kategoriCompare

        const leftNopol = getFirstValue(left, ['obyekbadanno', 'obyek_badan_no', 'nopolisi', 'nopol', 'no_polisi', 'nomor_polisi', 'nomorpolisi', 'kodepolisi'])
        const rightNopol = getFirstValue(right, ['obyekbadanno', 'obyek_badan_no', 'nopolisi', 'nopol', 'no_polisi', 'nomor_polisi', 'nomorpolisi', 'kodepolisi'])
        return leftNopol.localeCompare(rightNopol, 'id', { sensitivity: 'base' })
      })

      let currentPreparedGroup = ''
      let currentPreparedNomor = 0
      const preparedRows = sortedRows.map((row) => {
        const nama = getFirstValue(row, ['det_nama', 'detnama', 'namabadan', 'namapemilik', 'nama_pemilik', 'nama', 'pemilik', 'namawp'])
        const alamat = getFirstValue(row, ['vw_al_usaha', 'vwalusaha', 'alamat', 'alamat_pemilik', 'alamatpemilik', 'alamatwp'])
        const namaAlamat = [nama, properCase(alamat)].filter(Boolean).join('\n')
        const merk = getFirstValue(row, ['merk', 'nmmerk', 'nama_merk'])
        const tahun = getFirstValue(row, ['tahun', 'thn_buat', 'tahun_buat', 'thnbuat', 'tahunpembuatan'])
        const merkTahun = [properCase(merk), tahun].filter(Boolean).join('\n')
        const kategori = getDetJenis(row)

        const rodaGroup = normalizeRodaGroup(getRoda(row)) || 'Roda Tidak Diketahui'
        const groupKey = `${rodaGroup}|${kategori}`
        if (groupKey !== currentPreparedGroup) {
          currentPreparedGroup = groupKey
          currentPreparedNomor = 1
        } else {
          currentPreparedNomor += 1
        }

        const jenisGroup = kategori
        const platId = getFirstValue(row, ['platid', 'plat_id']).toUpperCase()
        const tnk = platId === 'H' ? 'Pribadi' : platId === 'K' ? 'Umum' : 'Pemerintah'
        return {
          no: String(currentPreparedNomor),
          nopol: getFirstValue(row, ['obyekbadanno', 'obyek_badan_no', 'nopolisi', 'nopol', 'no_polisi', 'nomor_polisi', 'nomorpolisi', 'kodepolisi', 'plat_nomor', 'objekbadanno']),
          tnk,
          namaAlamat,
          nobpkb: getFirstValue(row, ['nobpkb', 'no_bpkb', 'nomorbpkb', 'bpkb']),
          merkTahun,
          tipe: getFirstValue(row, ['tipekendaraan', 'tipe_kendaraan', 'tipe', 'type']),
          noRangka: getFirstValue(row, ['norangka', 'nomor_rangka', 'no_rangka', 'rangka']),
          noMesin: getFirstValue(row, ['nomesin', 'nomor_mesin', 'no_mesin', 'mesin']),
          warna: properCase(getFirstValue(row, ['warna', 'warna_kendaraan'])),
          stnkSd: formatTanggalLaporan(getFirstValue(row, ['sdstnk', 'stnk_sd', 'stnksd', 'tglstnk', 'tgl_akhir_stnk', 'masaakhir'])),
          tanggalSkp: formatTanggalLaporan(getFirstValue(row, ['tglskp', 'tanggal_skp', 'tgl_skp', 'pajaksd', 'pajak_sd', 'akhirskp', 'tanggalakhirpajak', 'tgl_akhir_pajak', 'tglakhirpajak'])),
          titleLocation: getFirstValue(row, ['lokasikend', 'lokasi_kend', 'lokasikendaraan']),
          titlePemilik: getFirstValue(row, ['pemilik']),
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

      const formatSectionTitle = (value: string) => {
        const normalized = value.trim()
        if (!normalized) return 'Kendaraan'
        return /^kendaraan\b/i.test(normalized) ? normalized : `Kendaraan ${normalized}`
      }

      const buildBodyFromRows = (rows: PreparedRow[], sectionTitle: string) => {
        const tableRows = []

        if (sectionTitle) {
          tableRows.push([
            {
              content: formatSectionTitle(sectionTitle),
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
        if (jenisRoda === '') {
          pages.push(
            { roda: '4', jenis: '', rows: [], hasWheelHeader: true },
            { roda: '2 dan 3', jenis: '', rows: [], hasWheelHeader: true },
          )
        } else {
          pages.push({
            roda: jenisRoda === 'Roda 4' ? '4' : '2 dan 3',
            jenis: '',
            rows: [],
            hasWheelHeader: true,
          })
        }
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
        XLSX.writeFile(workbook, `RPT_INDUK_${filter.periodeFile}.xlsx`)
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
          titleData?: {
            lokasiKend: string
            pemilik: string
          }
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
      const tableTopMargin = 38
      const pageTableStartY: Record<number, number> = {}
      let shouldAddPage = false

      pages.forEach((pageData) => {
        if (shouldAddPage) {
          doc.addPage()
        }
        const startY = pageData.hasWheelHeader ? 85 : tableStartY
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
          margin: { ...tableMargin, top: tableTopMargin },
          didDrawPage: () => {
            const currentPage = doc.getCurrentPageInfo().pageNumber
            if (pageTableStartY[currentPage] === undefined) {
              pageTableStartY[currentPage] = currentPage === tableStartPage ? startY : tableTopMargin
            }
            if (!pageGroupInfo[currentPage]) {
              pageGroupInfo[currentPage] = {
                roda: pageData.roda,
                jenis: pageData.jenis,
                showWheelHeader: pageData.hasWheelHeader && currentPage === tableStartPage,
                tableStartPage,
                tableStartY: startY,
                titleData: pageData.rows[0]
                  ? { lokasiKend: pageData.rows[0].titleLocation, pemilik: pageData.rows[0].titlePemilik }
                  : undefined,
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

      const selectedSigner = signers.find((item) => String(item.idpegawai) === signer)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.2)
      doc.text(formatTanggalCetak(), signatureBlockCenter, signatureY, { align: 'center' })
      doc.text(selectedSigner?.nama || '-', signatureBlockCenter, signatureY + 14, { align: 'center' })
      doc.text('', signatureBlockCenter, signatureY + 26, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6.2)
      doc.text('Admin e-SAMSAT', signatureBlockCenter, signatureY + 50, { align: 'center' })
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.2)
      doc.text(selectedSigner?.nip ? `NIP. ${selectedSigner.nip}` : '', signatureBlockCenter, signatureY + 62, { align: 'center' })

      const totalPages = doc.getNumberOfPages()
      const selectedKabKotaName = kabKotaOptions.find(
        (item) => String(item.idkabkota) === selectedKabKotaId,
      )?.nmkabkota?.trim() || ''
      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page)
        const pageInfo = pageGroupInfo[page]

        const shouldDrawWheelHeader = Boolean(pageInfo?.showWheelHeader)
        if (shouldDrawWheelHeader) {
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)

          const rodaLabel = jenisRoda === 'Roda 4'
            ? 'RODA 4'
            : jenisRoda === 'Roda 2,3'
              ? 'RODA 2 DAN 3'
              : pageInfo?.roda === '4' || pageInfo?.roda === 'Roda 4'
                ? 'RODA 4'
                : 'RODA 2 DAN 3'
          const kodeKendaraanLabel = kodeKendaraan === 'H'
            ? 'PRIBADI'
            : kodeKendaraan === 'K'
              ? 'UMUM'
              : kodeKendaraan === 'M'
                ? 'PEMERINTAH'
                : ''
          const rodaTitle = `DAFTAR AKHIR MASA PAJAK KENDARAAN ${rodaLabel}${kodeKendaraanLabel ? ` - ${kodeKendaraanLabel}` : ''}`
          const titleLocation = pageInfo?.titleData?.lokasiKend.trim() || selectedKabKotaName
          const titlePemilik = pageInfo?.titleData?.pemilik.trim() || ''
          const pemdaTitle = (pemdaName || REGION_NAME).trim().toUpperCase()
          const pemdaLabel = /^(PROVINSI|KOTA|KABUPATEN)\b/.test(pemdaTitle) ? pemdaTitle : `PROVINSI ${pemdaTitle}`
          const locationLines = [
            titleLocation ? `DI ${titleLocation.toUpperCase()}` : '',
            titlePemilik ? titlePemilik.toUpperCase() : '',
          ].filter((line, index, lines) => {
            if (!line) return false
            const normalizedLine = line.replace(/^DI\s+/, '').trim()
            return lines.findIndex((item) => item.replace(/^DI\s+/, '').trim() === normalizedLine) === index
          })
          const titleLines = [
            `PEMERINTAH ${pemdaLabel}`,
            rodaTitle,
            ...locationLines,
            `PERIODE ${filter.periodeLabel.toUpperCase()}`,
          ]

          // Draw all title lines centered
          const titleStartY = 20
          const lineSpacing = 10.5
          titleLines.forEach((line, idx) => {
            doc.text(line, 421, titleStartY + idx * lineSpacing, { align: 'center' })
          })

          doc.setFont('helvetica', 'normal')
          doc.setFontSize(8)
        }
        const pageNumberY = Math.max((pageTableStartY[page] ?? tableTopMargin) - 10, 18)
        doc.text(`Hal. ${page} / ${totalPages}`, 812, pageNumberY, { align: 'right' })

        doc.setLineWidth(0.5)
        doc.line(24, 585, 818, 585)
      }

      window.open(doc.output('bloburl'), '_blank')
    } catch {
      setReportError('Gagal mengambil report untuk dicetak.')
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
    const loadInfoPemda = async () => {
      try {
        const items = await listInfoPemda({ signal: controller.signal })
        const findValue = (key: string) => {
          const item = items.find((entry) => String(entry.pemda_id ?? entry.pemdaid ?? '').trim().toLowerCase() === key)
          return item?.paramvalue === null || item?.paramvalue === undefined ? '' : String(item.paramvalue).trim()
        }
        setPemdaName(findValue('nama_pemda'))
        setCapitalCity(findValue('ibukota'))
      } catch {
        if (!controller.signal.aborted) { setPemdaName(''); setCapitalCity('') }
      }
    }
    void loadInfoPemda()
    return () => controller.abort()
  }, [])

  const { loginUptId } = filter
  useEffect(() => {
    const auth = getStoredAuth()
    if (!auth || !loginUptId) return
    const controller = new AbortController()
    void masterPegawaiApi.dropdown(auth, { idupt: loginUptId, status: '1', pegawai_status: '1' }, { signal: controller.signal })
      .then(pegawai => {
        if (controller.signal.aborted) return
        const sorted = [...pegawai].sort((a, b) => String(a.nama ?? '').localeCompare(String(b.nama ?? ''), 'id'))
        setSigners(sorted)
        setSigner(sorted[0]?.idpegawai === undefined ? '' : String(sorted[0].idpegawai))
      })
      .catch(() => { if (!controller.signal.aborted) setSigners([]) })
    return () => controller.abort()
  }, [loginUptId])

  const closeReportError = () => setReportError('')

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={reportLoading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Laporan Akhir Pajak" className="[&>div]:mb-0">
        <SectionCard title="Akhir masa pajak" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
          <table className="w-full table-fixed border-collapse">
            <tbody>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Laporan
                </th>
                <td className={cellClass}>
                  <input
                    type="text"
                    aria-label="Laporan"
                    value="Tanggal Akhir Pajak"
                    readOnly
                    className={`${controlClass} max-w-md font-semibold`}
                  />
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Periode
                </th>
                <td className={cellClass}>
                  <PeriodeInduk filter={filter} controlClass={controlClass} />
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Kendaraan
                </th>
                <td className={cellClass}>
                  <div className="grid max-w-3xl gap-2 sm:grid-cols-2 xl:grid-cols-[7.5rem_8rem_minmax(0,1fr)_minmax(0,1fr)]">
                    <select
                      aria-label="Kode kendaraan"
                      value={kodeKendaraan}
                      onChange={(event) => setKodeKendaraan(event.target.value)}
                      className={controlClass}
                    >
                      <option value="">Semua kode</option>
                      <option>H</option>
                      <option>K</option>
                      <option>M</option>
                    </select>
                    <select
                      aria-label="Jenis roda"
                      value={jenisRoda}
                      onChange={(event) => setJenisRoda(event.target.value)}
                      className={controlClass}
                    >
                      <option value="">Semua roda</option>
                      <option>Roda 4</option>
                      <option>Roda 2,3</option>
                    </select>
                    <select
                      aria-label="Jenis kendaraan"
                      value={selectedJnsKendaraanId}
                      onChange={(event) => setSelectedJnsKendaraanId(event.target.value)}
                      className={controlClass}
                    >
                      <option value="">Semua jenis kendaraan</option>
                      {jenisKendaraanOptions.map((item) => (
                        <option key={item.jnskendid} value={item.jnskendid}>
                          {item.jnskendid} -- {item.jnskend}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Merk kendaraan"
                      value={selectedMerkId}
                      onChange={(event) => setSelectedMerkId(event.target.value)}
                      className={controlClass}
                    >
                      <option value="">Semua merk</option>
                      {merkOptions.map((item) => (
                        <option key={item.idmerk} value={String(item.idmerk)}>
                          {item.kdmerk ?? item.idmerk} . {item.nmmerk}
                        </option>
                      ))}
                    </select>
                  </div>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Wilayah
                </th>
                <td className={cellClass}>
                  <WilayahInduk filter={filter} controlClass={controlClass} />
                </td>
              </tr>
              <tr>
                <th scope="row" className={labelClass}>
                  Penandatangan
                </th>
                <td className={cellClass}>
                  <select
                    aria-label="Penandatangan"
                    value={signer}
                    onChange={(event) => setSigner(event.target.value)}
                    disabled={!loginUptId}
                    className={`${controlClass} max-w-[16rem]`}
                  >
                    <option value="">- Penandatangan -</option>
                    {signers.map((item) => (
                      <option key={item.idpegawai} value={item.idpegawai}>
                        {item.nama ?? item.idpegawai}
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
              disabled={reportLoading || !!filter.status}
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
