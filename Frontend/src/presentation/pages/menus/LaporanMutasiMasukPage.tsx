import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { getStoredAuth } from '../../../Api/auth'
import { appUserMe } from '../../../Api/appuser'
import { listInfoPemda } from '../../../Api/infopemda'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { API_V1_BASE_URL } from '../../../Api/api'
import { jnsKendaraanApi, type JnsKendaraan } from '../../../Api/jnskendaraan'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { masterKecamatanApi, type MasterKecamatan } from '../../../Api/masterkecamatan'
import { masterKelurahanApi, type MasterKelurahan } from '../../../Api/masterkelurahan'
import { masterMerkApi, type MasterMerk } from '../../../Api/mastermerk'
import { masterPegawaiApi, type MasterPegawaiRead } from '../../../Api/masterpegawai'
import { masterUptApi, type MasterUptRead } from '../../../Api/masterupt'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config/env'
import { AppDialog, SavingOverlay, SectionCard } from '../../../shared/ui'

const buildPeriodeValue = (year: string) => year

const MONTHS = [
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

const properCase = (value: string) => value.toLocaleLowerCase('id-ID').replace(/(^|[\s\-/])([a-z])/g, (_, separator: string, letter: string) => `${separator}${letter.toLocaleUpperCase('id-ID')}`)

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

export const LaporanMutasiMasukPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const now = new Date()
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState('')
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
  const [loginUptId, setLoginUptId] = useState('')
  const [loginUpt, setLoginUpt] = useState<MasterUptRead | null>(null)
  const [pemdaName, setPemdaName] = useState('')
  const [signers, setSigners] = useState<MasterPegawaiRead[]>([])
  const [signer, setSigner] = useState('')
  const reportBaseUrl = joinUrl(API_V1_BASE_URL, '/report/mutasimasuk/')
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
      if (signer) reportQuery.set('p_idbuat', signer)
      if (loginUpt?.idkabkota) reportQuery.set('p_idkabkota', String(loginUpt.idkabkota))
      if (selectedKecamatanId) reportQuery.set('p_idkecamatan', selectedKecamatanId)
      if (selectedKelurahanId) reportQuery.set('p_idkelurahan', selectedKelurahanId)
      if (kodeKendaraan && kodeKendaraan !== 'Semua') reportQuery.set('p_kdplat', kodeKendaraan)
      if (selectedMerkId) reportQuery.set('p_idmerk', selectedMerkId)
      if (jenisRoda === 'Roda 4') reportQuery.set('p_roda', '4')
      else if (jenisRoda === 'Roda 2,3') reportQuery.set('p_roda', '2')
      if (selectedJnsKendaraanId) reportQuery.set('p_jnskendid', selectedJnsKendaraanId)
      reportQuery.set('p_bln', selectedBulan === '0' ? '0' : String(Number(selectedBulan)))
      reportQuery.set('p_thn', selectedTahun)

      const reportUrl = `${reportBaseUrl}?${reportQuery.toString()}`
      const response = await apiFetchJson<unknown>(reportUrl, { method: 'GET' })
      const rows = rowsFromResponse(response)

      const sortedRows = [...rows].sort((left, right) => {
        const leftRoda = getFirstValue(left, ['jenisroda', 'roda', 'jumlah_roda'])
        const rightRoda = getFirstValue(right, ['jenisroda', 'roda', 'jumlah_roda'])
        const rodaCompare = (leftRoda === '4' ? 0 : 1) - (rightRoda === '4' ? 0 : 1)
        if (rodaCompare !== 0) return rodaCompare

        const leftJenis = getFirstValue(left, ['jnskendnm', 'jenis_kendaraan', 'jnskendaraan', 'kategori', 'kelompok'])
        const rightJenis = getFirstValue(right, ['jnskendnm', 'jenis_kendaraan', 'jnskendaraan', 'kategori', 'kelompok'])
        const jenisCompare = leftJenis.localeCompare(rightJenis, 'id', { sensitivity: 'base' })
        if (jenisCompare !== 0) return jenisCompare

        const leftNopol = getFirstValue(left, ['nopolisi', 'nopol', 'obyekbadanno', 'no_polisi', 'noPolisi', 'kodepolisi'])
        const rightNopol = getFirstValue(right, ['nopolisi', 'nopol', 'obyekbadanno', 'no_polisi', 'noPolisi', 'kodepolisi'])
        return leftNopol.localeCompare(rightNopol, 'id', { sensitivity: 'base' })
      })

      const preparedRows = sortedRows.map((row, index) => {
        const nama = getFirstValue(row, ['det_nama', 'namabadan', 'namapemilik', 'nama_pemilik', 'nama', 'pemilik'])
        const alamat = getFirstValue(row, ['alamat', 'vw_al_usaha', 'alamat_pemilik', 'alamatpemilik'])
        const namaAlamat = [nama, alamat].filter(Boolean).join('\n')
        const merk = properCase(getFirstValue(row, ['merk', 'nmmerk']))
        const tahun = getFirstValue(row, ['tahun', 'thnbuat', 'thn_buat', 'tahun_buat'])
        const merkTahun = [merk, tahun].filter(Boolean).join('\n')
        const rodakend = getFirstValue(row, ['rodakend', 'jenisroda', 'roda', 'jumlah_roda'])
        const rodaGroup = rodakend === '4' ? '4' : rodakend ? '2 dan 3' : ''
        const jenisGroup = getFirstValue(row, ['jnskendnm', 'det_jenis', 'jenis_kendaraan', 'jnskendaraan', 'kategori', 'kelompok']) || 'Jenis Tidak Diketahui'

        return {
          no: String(index + 1),
          nopol: getFirstValue(row, ['nopolisi', 'nopol', 'obyekbadanno', 'no_polisi', 'noPolisi', 'kodepolisi']),
          nopolLama: getFirstValue(row, ['nopoleks', 'nopollama', 'no_polisi_lama', 'nopol_lama']),
          tnk: (() => {
            const platId = getFirstValue(row, ['platid', 'PlatID', 'kdplat'])
            return platId === 'H' ? 'Pribadi' : platId === 'K' ? 'Umum' : platId ? 'Pemerintah' : getFirstValue(row, ['tnk', 'tnkb', 'milik', 'kepemilikan'])
          })(),
          namaAlamat,
          merkTahun,
          tipe: getFirstValue(row, ['tipe', 'tipekendaraan', 'type']),
          noRangka: getFirstValue(row, ['norangka', 'rangka', 'nomor_rangka', 'no_rangka']),
          noMesin: getFirstValue(row, ['nomesin', 'mesin', 'nomor_mesin', 'no_mesin']),
          warna: getFirstValue(row, ['warna']),
          tanggalMasuk: formatTanggalIndonesia(getFirstValue(row, ['dateupdHist', 'dateupdhist', 'tanggalmasuk', 'tgldaftar', 'tanggal_masuk', 'tgl_masuk'])),
          lokasiKend: getFirstValue(row, ['lokasikend', 'lokasi_kend']),
          pemilik: getFirstValue(row, ['pemilik']),
          kategori: jenisGroup,
          rodaGroup,
          jenisGroup,
          index,
        }
      })

      type PreparedRow = (typeof preparedRows)[number]
      const rodaOrder: string[] = []
      const rodaMap = new Map<string, { jenisOrder: string[]; jenisMap: Map<string, PreparedRow[]> }>()

      preparedRows.forEach((row) => {
        const rodaKey = row.rodaGroup
        if (!rodaMap.has(rodaKey)) {
          rodaOrder.push(rodaKey)
          rodaMap.set(rodaKey, { jenisOrder: [], jenisMap: new Map() })
        }
        const rodaGroups = rodaMap.get(rodaKey)!
        const jenisKey = row.jenisGroup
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
              content: sectionTitle ? `Kendaraan ${sectionTitle}` : '',
              colSpan: 11,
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
            row.merkTahun,
            row.tipe,
            row.noRangka,
            row.noMesin,
            row.warna,
            row.tanggalMasuk,
            row.nopolLama,
          ])
        })
        if (rows.length === 0) {
          tableRows.push(['', '', '', '', '', '', '', '', '', '', ''])
        }
        return tableRows
      }

      const pages: Array<{ roda: string; jenis: string; rows: PreparedRow[]; hasWheelHeader: boolean }> = []
      rodaOrder.forEach((rodaKey) => {
        const rodaGroups = rodaMap.get(rodaKey)!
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
          'Merk / Tahun': row.merkTahun.replaceAll('\n', ' - '),
          'Tipe Kendaraan': row.tipe,
          'Nomor Rangka': row.noRangka,
          'Nomor Mesin': row.noMesin,
          Warna: row.warna,
          'Tanggal Masuk': row.tanggalMasuk,
          'No.Polisi Lama': row.nopolLama,
        }))
        const worksheet = XLSX.utils.json_to_sheet(excelRows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Mutasi Masuk')
        XLSX.writeFile(workbook, `RPT_MUTASI_MASUK_${buildPeriodeValue(selectedTahun)}.xlsx`)
        return
      }

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'pt',
        format: 'a4',
      })

      const selectedJenis = jenisKendaraanOptions.find((item) => String(item.jnskendid) === selectedJnsKendaraanId)
      const selectedMerk = merkOptions.find((item) => String(item.idmerk) === selectedMerkId)
      const reportMonth = selectedBulan === '0' ? 'tahun' : MONTHS[Number(selectedBulan) - 1] ?? ''
      const jdJenis = selectedJenis?.jnskend || ''
      const jdMerk = selectedMerk?.nmmerk || ''
      const jdPlatLabel = kodeKendaraan === 'H'
        ? 'PRIBADI'
        : kodeKendaraan === 'K'
          ? 'UMUM'
          : kodeKendaraan === 'M'
            ? 'PEMERINTAH'
            : ''
      const jdPlat = jdPlatLabel ? ` - ${jdPlatLabel}` : ''
      const filterTitle = jdMerk === ''
        ? (jdJenis === '' ? '' : `${jdJenis}\n`)
        : (jdJenis === '' ? '' : `${jdJenis}  -  ${jdMerk}`)
      const selectedKabKotaName = kabKotaOptions.find(
        (item) => String(item.idkabkota) === selectedKabKotaId,
      )?.nmkabkota?.trim() || ''
      const reportTitle = (row: (typeof preparedRows)[number] | undefined, roda: string) => {
        const lokasi = row?.lokasiKend.trim() || selectedKabKotaName
        const pemilik = row?.pemilik.trim() || ''
        const lokasiPemilik = [lokasi, pemilik]
          .filter((value, index, values) => {
            if (!value) return false
            const normalized = value.replace(/^di\s+/i, '').trim().toLowerCase()
            return values.findIndex((item) => (
              item.replace(/^di\s+/i, '').trim().toLowerCase() === normalized
            )) === index
          })
          .join('\n')
        return [
          `PEMERINTAH ${pemdaName || REGION_NAME}`,
          `DAFTAR MUTASI MASUK KENDARAAN RODA ${roda === '4' ? '4' : '2 dan 3'}${jdPlat}`,
          filterTitle,
          lokasiPemilik ? `di ${lokasiPemilik}` : '',
          `PERIODE   :  ${reportMonth} ${selectedTahun}`,
        ].filter(Boolean).join('\n').toUpperCase()
      }

      const pageGroupInfo: Record<number, { roda: string; jenis: string; showWheelHeader: boolean; tableStartY: number; title: string }> = {}
      const pageTableStartY: Record<number, number> = {}
      const head = [[
        'No.',
        'No.Polisi',
        'TNK',
        'Nama / Alamat Pemilik',
        'Merk\nTahun',
        'Tipe Kendaraan',
        'Nomor Rangka',
        'Nomor Mesin',
        'Warna',
        'Tanggal\nMasuk',
        'Nopol\nLama',
      ]]
      const tableMargin = { left: 24, right: 24, bottom: 24 }
      const tableTopMargin = 38
      let shouldAddPage = false

      pages.forEach((pageData) => {
        if (shouldAddPage) doc.addPage()
        const tableStartY = 40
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
            4: { cellWidth: 58 },
            5: { cellWidth: 98 },
            6: { cellWidth: 90 },
            7: { cellWidth: 90 },
            8: { cellWidth: 56 },
            9: { cellWidth: 52, halign: 'center' },
            10: { cellWidth: 52, halign: 'center' },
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
                tableStartY: startY,
                title: reportTitle(pageData.rows[0], pageData.roda),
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
      const signatureCenterX = doc.internal.pageSize.getWidth() - marginRight - blockWidth / 2
      const selectedSigner = signers.find((item) => String(item.idpegawai) === signer)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.2)
      doc.text(formatTanggalCetak(), signatureCenterX, signatureY, { align: 'center' })
      doc.text(selectedSigner?.nama || '-', signatureCenterX, signatureY + 14, { align: 'center' })
      doc.text('', signatureCenterX, signatureY + 26, { align: 'center' })
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6.2)
      doc.text('Admin e-SAMSAT', signatureCenterX, signatureY + 50, { align: 'center' })
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.2)
      doc.text(selectedSigner?.nip ? `NIP. ${selectedSigner.nip}` : '', signatureCenterX, signatureY + 62, { align: 'center' })

      const totalPages = doc.getNumberOfPages()
      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page)
        const pageInfo = pageGroupInfo[page]

        const shouldDrawWheelHeader = Boolean(pageInfo?.showWheelHeader)
        if (shouldDrawWheelHeader) {
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)
          const titleLines = (pageInfo?.title || '').split('\n')
          const titleStartY = 20
          const lineSpacing = 10.5
          titleLines.forEach((line, index) => doc.text(line, 421, titleStartY + index * lineSpacing, { align: 'center' }))
        }
        const pageNumberY = Math.max((pageTableStartY[page] ?? 16) - 10, 18)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(6.2)
        const tableRightX = 796
        doc.text(`Hal. ${page} / ${totalPages}`, tableRightX, pageNumberY, { align: 'right' })
        doc.setLineWidth(0.5)
        doc.line(24, 585, tableRightX, 585)
      }

      window.open(doc.output('bloburl'), '_blank')
    } catch {
      setReportError('Gagal mengambil report mutasi masuk untuk dicetak.')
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
    const loadInfoPemda = async () => {
      try {
        const items = await listInfoPemda({ signal: controller.signal })
        const findValue = (key: string) => {
          const item = items.find((entry) => String(entry.pemda_id ?? entry.pemdaid ?? '').trim().toLowerCase() === key)
          return item?.paramvalue === null || item?.paramvalue === undefined ? '' : String(item.paramvalue).trim()
        }
        setPemdaName(findValue('nama_pemda'))
      } catch {
        if (!controller.signal.aborted) setPemdaName('')
      }
    }
    void loadInfoPemda()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const loadLoginContext = async () => {
      try {
        const auth = getStoredAuth()
        if (!auth) return
        const me = await appUserMe({ token: auth.token, tokenType: auth.tokenType, signal: controller.signal })
        const idupt = me.idupt === null || me.idupt === undefined ? '' : String(me.idupt)
        setLoginUptId(idupt)
        if (!idupt) return
        const [upt, pegawai] = await Promise.all([
          masterUptApi.getById(auth, idupt, { signal: controller.signal }),
          masterPegawaiApi.dropdown(auth, { idupt, status: '1', pegawai_status: '1' }, { signal: controller.signal }),
        ])
        const sorted = [...pegawai].sort((a, b) => String(a.nama ?? '').localeCompare(String(b.nama ?? ''), 'id'))
        setLoginUpt(upt)
        setSigners(sorted)
        setSigner(sorted[0]?.idpegawai === undefined ? '' : String(sorted[0].idpegawai))
        const kabkotaRes = await masterKabKotaApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal })
        if (upt?.idkabkota) {
          const filtered = (kabkotaRes.items ?? []).filter((c) => Number(c.idkabkota) === Number(upt.idkabkota))
          setKabKotaOptions(filtered)
          if (filtered.length > 0) setSelectedKabKotaId(String(filtered[0].idkabkota))
        } else {
          setKabKotaOptions(kabkotaRes.items ?? [])
        }
      } catch {
        if (!controller.signal.aborted) { setLoginUpt(null); setSigners([]); setSigner('') }
      }
    }
    void loadLoginContext()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    setSelectedKecamatanId(''); setSelectedKelurahanId(''); setKelurahanOptions([])
    const idkabkota = Number(selectedKabKotaId)
    if (!Number.isFinite(idkabkota) || idkabkota <= 0) { setKecamatanOptions([]); return }
    const controller = new AbortController()
    void masterKecamatanApi.list({ signal: controller.signal })
      .then((items) => setKecamatanOptions(items.filter((item) => Number(item.idkabkota) === idkabkota)))
      .catch(() => setKecamatanOptions([]))
    return () => controller.abort()
  }, [selectedKabKotaId])

  useEffect(() => {
    setSelectedKelurahanId('')
    const idkecamatan = Number(selectedKecamatanId)
    if (!Number.isFinite(idkecamatan) || idkecamatan <= 0) { setKelurahanOptions([]); return }
    const controller = new AbortController()
    void masterKelurahanApi.list({ signal: controller.signal })
      .then((items) => setKelurahanOptions(items.filter((item) => Number(item.idkecamatan) === idkecamatan)))
      .catch(() => setKelurahanOptions([]))
    return () => controller.abort()
  }, [selectedKecamatanId])

  const closeReportError = () => setReportError('')

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={reportLoading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Laporan Mutasi Masuk" className="[&>div]:mb-0">
        <SectionCard title="Mutasi masuk" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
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
                    value="Data Mutasi Masuk"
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
                  <div className="grid max-w-[16rem] gap-2 sm:grid-cols-[minmax(0,1fr)_6rem]">
                    <select
                      aria-label="Bulan"
                      value={selectedBulan}
                      onChange={(event) => setSelectedBulan(event.target.value)}
                      className={controlClass}
                    >
                      <option value="0">Semua bulan</option>
                      {MONTHS.map((month, index) => (
                        <option key={month} value={String(index + 1).padStart(2, '0')}>
                          {month}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Tahun"
                      value={selectedTahun}
                      onChange={(event) => setSelectedTahun(event.target.value)}
                      className={controlClass}
                    >
                      {[0, 1, 2].map((offset) => {
                        const year = String(now.getFullYear() - offset)
                        return <option key={year} value={year}>{year}</option>
                      })}
                    </select>
                  </div>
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
                      <option value="Semua">Semua kode</option>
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
                  <div className="grid max-w-3xl gap-2 md:grid-cols-3">
                    {kabKotaOptions.length === 1 ? (
                      <input
                        type="text"
                        aria-label="Kabupaten atau kota"
                        value={kabKotaOptions[0].nmkabkota ?? ''}
                        readOnly
                        className={controlClass}
                      />
                    ) : (
                      <select
                        aria-label="Kabupaten atau kota"
                        value={selectedKabKotaId}
                        onChange={(event) => handleKabKotaChange(event.target.value)}
                        className={controlClass}
                      >
                        <option value="">Semua kabupaten/kota</option>
                        {kabKotaOptions.map((item) => (
                          <option key={item.idkabkota} value={String(item.idkabkota)}>
                            {item.nmkabkota}
                          </option>
                        ))}
                      </select>
                    )}
                    <select
                      aria-label="Kecamatan"
                      value={selectedKecamatanId}
                      onChange={(event) => handleKecamatanChange(event.target.value)}
                      disabled={!selectedKabKotaId}
                      className={controlClass}
                    >
                      <option value="">Semua kecamatan</option>
                      {kecamatanOptions.length === 0 && <option disabled>Data kecamatan tidak tersedia</option>}
                      {kecamatanOptions.map((item) => (
                        <option key={item.idkecamatan} value={String(item.idkecamatan)}>
                          {item.nmkecamatan}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Kelurahan"
                      value={selectedKelurahanId}
                      onChange={(event) => setSelectedKelurahanId(event.target.value)}
                      disabled={!selectedKecamatanId}
                      className={controlClass}
                    >
                      <option value="">Semua kelurahan</option>
                      {kelurahanOptions.length === 0 && <option disabled>Data kelurahan tidak tersedia</option>}
                      {kelurahanOptions.map((item) => (
                        <option key={item.idkelurahan} value={String(item.idkelurahan)}>
                          {item.nmkelurahan}
                        </option>
                      ))}
                    </select>
                  </div>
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
