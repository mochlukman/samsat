import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable, { type RowInput } from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { getStoredAuth } from '../../../Api/auth'
import { appUserMe } from '../../../Api/appuser'
import { listInfoPemda } from '../../../Api/infopemda'
import { reportApi } from '../../../Api/report'
import { jnsKendaraanApi, type JnsKendaraan } from '../../../Api/jnskendaraan'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { masterKecamatanApi, type MasterKecamatan } from '../../../Api/masterkecamatan'
import { masterKelurahanApi, type MasterKelurahan } from '../../../Api/masterkelurahan'
import { masterMerkApi, type MasterMerk } from '../../../Api/mastermerk'
import { masterPegawaiApi, type MasterPegawaiRead } from '../../../Api/masterpegawai'
import { masterUptApi } from '../../../Api/masterupt'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config'
import { AppDialog, SavingOverlay, SectionCard } from '../../../shared/ui'

type RawRow = Record<string, unknown>
type PreparedRow = {
  no: number; group: string; nopol: string; tnk: string; namaAlamat: string; telepon: string
  merkTahun: string; tipe: string; petugas: string; pokok: number; denda: number
  swdkllj: number; tagihanSd: string; tanggalSurat: string; jenis: string; merk: string
  lokasiKend: string; pemilik: string
}

const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const normalizeKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
const rowsFromResponse = (payload: unknown): RawRow[] => {
  if (Array.isArray(payload)) return payload.filter((item): item is RawRow => Boolean(item && typeof item === 'object'))
  if (!payload || typeof payload !== 'object') return []
  const source = payload as { data?: unknown; items?: unknown }
  const rows = Array.isArray(source.data) ? source.data : Array.isArray(source.items) ? source.items : [payload]
  return rows.filter((item): item is RawRow => Boolean(item && typeof item === 'object'))
}
const valueOf = (row: RawRow, keys: string[]) => {
  const entries = Object.entries(row)
  for (const key of keys) {
    const found = entries.find(([candidate]) => normalizeKey(candidate) === normalizeKey(key))
    if (found && found[1] !== null && found[1] !== undefined && String(found[1]).trim()) return String(found[1]).trim()
  }
  return ''
}
const numberOf = (row: RawRow, keys: string[]) => {
  const value = Number(valueOf(row, keys).replace(/\s/g, '').replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(value) ? value : 0
}
const formatAmount = (value: number) => value ? new Intl.NumberFormat('id-ID').format(value) : '-'
const formatDate = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value || '-'
}
const today = () => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())

export const LaporanDataSuratTeguranPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const current = new Date()
  const [loading, setLoading] = useState(false)
  const [reportError, setReportError] = useState('')
  const [reportFormat, setReportFormat] = useState('pdf')
  const [month, setMonth] = useState(String(current.getMonth() + 1))
  const [year, setYear] = useState(String(current.getFullYear()))
  const [vehicleCode, setVehicleCode] = useState('Semua')
  const [wheelType, setWheelType] = useState('')
  const [vehicleTypes, setVehicleTypes] = useState<JnsKendaraan[]>([])
  const [vehicleTypeId, setVehicleTypeId] = useState('')
  const [brands, setBrands] = useState<MasterMerk[]>([])
  const [brandId, setBrandId] = useState('')
  const [cities, setCities] = useState<MasterKabKota[]>([])
  const [cityId, setCityId] = useState('')
  const [districts, setDistricts] = useState<MasterKecamatan[]>([])
  const [districtId, setDistrictId] = useState('')
  const [villages, setVillages] = useState<MasterKelurahan[]>([])
  const [villageId, setVillageId] = useState('')
  const [loginUptId, setLoginUptId] = useState('')
  const [pemdaName, setPemdaName] = useState('')
  const [signers, setSigners] = useState<MasterPegawaiRead[]>([])
  const [signer, setSigner] = useState('')
  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const cellClass = 'px-3 py-2.5 text-left align-middle sm:px-4'
  const labelClass = `${cellClass} w-32 text-xs font-semibold sm:w-[15%] ${
    isDarkMode ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'
  }`
  const fieldClass = `min-w-0 rounded border outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-70 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'
  }`
  const controlClass = `${fieldClass} w-full p-2`

  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([
      jnsKendaraanApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal }),
      masterMerkApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal }),
    ]).then(([types, merk]) => {
      setVehicleTypes(types.items ?? []); setBrands(merk.items ?? [])
    }).catch(() => undefined)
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
        setSigners(sorted)
        setSigner(sorted[0]?.idpegawai === undefined ? '' : String(sorted[0].idpegawai))
        // Load kabkota dan filter sesuai UPT
        const kabkotaRes = await masterKabKotaApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal })
        if (upt?.idkabkota) {
          const filtered = (kabkotaRes.items ?? []).filter((c) => Number(c.idkabkota) === Number(upt.idkabkota))
          setCities(filtered)
          if (filtered.length > 0) setCityId(String(filtered[0].idkabkota))
        } else {
          setCities(kabkotaRes.items ?? [])
        }
      } catch {
        if (!controller.signal.aborted) { setSigners([]); setSigner('') }
      }
    }
    void loadLoginContext()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    setDistrictId(''); setVillageId(''); setVillages([])
    const idkabkota = Number(cityId)
    if (!idkabkota) { setDistricts([]); return }
    const controller = new AbortController()
    void masterKecamatanApi.list({ signal: controller.signal })
      .then((items) => setDistricts(items.filter((item) => Number(item.idkabkota) === idkabkota)))
      .catch(() => setDistricts([]))
    return () => controller.abort()
  }, [cityId])

  useEffect(() => {
    setVillageId('')
    const idkecamatan = Number(districtId)
    if (!idkecamatan) { setVillages([]); return }
    const controller = new AbortController()
    void masterKelurahanApi.list({ signal: controller.signal })
      .then((items) => setVillages(items.filter((item) => Number(item.idkecamatan) === idkecamatan)))
      .catch(() => setVillages([]))
    return () => controller.abort()
  }, [districtId])

  const prepareRows = (rows: RawRow[]): PreparedRow[] => rows.map((row, index) => {
    const rodakend = Number(valueOf(row, ['rodakend', 'roda', 'ket1']))
    const platId = valueOf(row, ['platid', 'PlatID', 'kdplat'])
    const tnkValue = platId === 'H' ? 'Pribadi' : platId === 'K' ? 'Umum' : 'Pemerintah'
    const name = valueOf(row, ['namabadan', 'namapemilik', 'nama_pemilik', 'nm_badan', 'nama'])
    const address = valueOf(row, ['vw_al_usaha', 'alamat', 'alamatpemilik', 'al_usaha'])
    const brand = valueOf(row, ['merk', 'nmmerk'])
    const madeYear = valueOf(row, ['thnbuat', 'tahun', 'tahun_buat'])
    const jenis = valueOf(row, ['det_jenis', 'detjenis', 'jnskendnm', 'jenis_kendaraan', 'jenis'])
    return {
      no: index + 1,
      group: rodakend === 4 ? 'Tunggakan Kendaraan Roda 4' : 'Tunggakan Kendaraan Roda 2 dan 3',
      nopol: valueOf(row, ['obyekbadanno', 'nopolisi', 'nopol', 'kodepolisi']),
      tnk: tnkValue,
      namaAlamat: [name, address].filter(Boolean).join('\n'),
      telepon: valueOf(row, ['telp', 'telepon', 'notelp', 'hp']) || '-',
      merkTahun: [brand, madeYear].filter(Boolean).join('\n'),
      tipe: valueOf(row, ['tipe', 'tipekendaraan', 'model']),
      petugas: valueOf(row, ['rangka', 'petugaspenagih', 'namapetugas', 'pegawai', 'namapegawai']),
      pokok: numberOf(row, ['pokok', 'pokokpkb', 'pkbpokok', 'ttp_skpd']),
      denda: numberOf(row, ['denda', 'dendapkb', 'pkbdenda', 'ttp_skpdt']),
      swdkllj: numberOf(row, ['swd', 'swdkllj', 'jasa_raharja']),
      tagihanSd: formatDate(valueOf(row, ['sdstnk', 'tagihansd', 'masaakhir', 'tglakhir'])),
      tanggalSurat: formatDate(valueOf(row, ['tgldaftar', 'tanggalsurat', 'tglsurat'])),
      jenis,
      merk: brand,
      lokasiKend: valueOf(row, ['lokasikend', 'lokasi_kendaraan', 'lokasi']),
      pemilik: valueOf(row, ['pemilik', 'nmpemilik', 'nama_pemilik']),
    }
  })

  const printReport = (prepared: PreparedRow[], jab: string) => {
    const roda4 = prepared.filter((row) => row.group === 'Tunggakan Kendaraan Roda 4')
      .sort((a, b) => a.nopol.localeCompare(b.nopol, 'id', { numeric: true }))
    const roda23 = prepared.filter((row) => row.group === 'Tunggakan Kendaraan Roda 2 dan 3')
      .sort((a, b) => a.nopol.localeCompare(b.nopol, 'id', { numeric: true }))

    roda4.forEach((row, index) => { row.no = index + 1 })
    roda23.forEach((row, index) => { row.no = index + 1 })

    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })

    const selectedJenis = vehicleTypes.find((item) => String(item.jnskendid) === vehicleTypeId)
    const selectedMerk = brands.find((item) => String(item.idmerk) === brandId)
    const jdJenis = selectedJenis?.jnskend?.trim() || ''
    const jdMerk = selectedMerk?.nmmerk?.trim() || ''
    const jdPlatLabel = vehicleCode === 'H'
      ? 'PRIBADI'
      : vehicleCode === 'K'
        ? 'UMUM'
        : vehicleCode === 'M'
          ? 'PEMERINTAH'
          : ''
    const jdPlat = jdPlatLabel ? ` - ${jdPlatLabel}` : ''
    const filterTitle = jdMerk
      ? (jdJenis ? `${jdJenis}  -  ${jdMerk}` : jdMerk)
      : jdJenis
    const selectedKabKotaName = cities.find(
      (item) => String(item.idkabkota) === cityId,
    )?.nmkabkota?.trim() || ''
    const reportTitle = (row: PreparedRow | undefined, roda: string) => {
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
        `DATA SURAT TEGURAN KENDARAAN RODA ${roda === '4' ? '4' : '2 dan 3'}${jdPlat}`,
        filterTitle,
        lokasiPemilik ? `DI ${lokasiPemilik}` : '',
      ].filter(Boolean).join('\n').toUpperCase()
    }

    const pageGroupInfo: Record<number, { showHeader: boolean; title: string }> = {}
    const pageTableStartY: Record<number, number> = {}

    const addTable = (groupRows: PreparedRow[], title: string, tableTitle: string, appendRows: RowInput[] = [], includeTotal = true) => {
      const pokok = groupRows.reduce((total, row) => total + row.pokok, 0)
      const denda = groupRows.reduce((total, row) => total + row.denda, 0)
      const swd = groupRows.reduce((total, row) => total + row.swdkllj, 0)

      const body: RowInput[] = groupRows.map((row) => [
        row.no, row.nopol, row.tnk, row.namaAlamat, row.telepon, row.merkTahun, row.tipe,
        row.petugas, formatAmount(row.pokok), formatAmount(row.denda), formatAmount(row.swdkllj),
        row.tagihanSd, row.tanggalSurat,
      ])
      if (includeTotal) {
        body.push([
          { content: title, colSpan: 8, styles: { fontStyle: 'bold', halign: 'right' } },
          { content: formatAmount(pokok), styles: { fontStyle: 'bold', halign: 'right' } },
          { content: formatAmount(denda), styles: { fontStyle: 'bold', halign: 'right' } },
          { content: formatAmount(swd), styles: { fontStyle: 'bold', halign: 'right' } },
          '',
          { content: formatAmount(pokok + denda + swd), styles: { fontStyle: 'bold', halign: 'center' } },
        ])
      }
      body.push(...appendRows)

      const tableStartPage = doc.getNumberOfPages()
      autoTable(doc, {
        startY: 85,
        head: [['No.', 'No.Polisi', 'TNK', 'Nama / Alamat Pemilik', 'No.Telp', 'Merk\nTahun', 'Tipe Kendaraan', 'Petugas Penagih', 'Pokok\nPKB / BBN', 'Denda\nPKB / BBN', 'SWDKLLJ', 'Tagihan\ns/d', 'Tanggal\nSurat']],
        body,
        theme: 'grid',
        styles: { font: 'helvetica', fontSize: 6.2, cellPadding: 2, overflow: 'linebreak', lineWidth: 0.2, lineColor: [140, 140, 140], textColor: [10, 10, 10], valign: 'top' },
        headStyles: { fillColor: [255, 255, 255], textColor: [20, 20, 20], fontStyle: 'bold', halign: 'center', valign: 'middle', lineWidth: 0.3, lineColor: [90, 90, 90] },
        columnStyles: { 0: { cellWidth: 22, halign: 'center' }, 1: { cellWidth: 42 }, 2: { cellWidth: 34, halign: 'center' }, 3: { cellWidth: 135 }, 4: { cellWidth: 54, halign: 'center' }, 5: { cellWidth: 45, halign: 'center' }, 6: { cellWidth: 92, halign: 'center' }, 7: { cellWidth: 92, halign: 'center' }, 8: { cellWidth: 52, halign: 'right' }, 9: { cellWidth: 52, halign: 'right' }, 10: { cellWidth: 52, halign: 'right' }, 11: { cellWidth: 39, halign: 'center' }, 12: { cellWidth: 39, halign: 'center' } },
        margin: { left: 24, right: 24, top: 38, bottom: 24 },
        didDrawPage: () => {
          const currentPage = doc.getCurrentPageInfo().pageNumber
          if (pageTableStartY[currentPage] === undefined) {
            pageTableStartY[currentPage] = currentPage === tableStartPage ? 85 : 38
          }
          if (!pageGroupInfo[currentPage]) {
            pageGroupInfo[currentPage] = {
              showHeader: currentPage === tableStartPage,
              title: groupRows[0] ? reportTitle(groupRows[0], groupRows[0].group.includes('Roda 4') ? '4' : '2 dan 3') : tableTitle,
            }
          }
        },
      })
    }

    if (!roda4.length && !roda23.length) {
      const emptyGroups = wheelType === '' ? ['4', '2 dan 3'] : [wheelType === 'Roda 4' ? '4' : '2 dan 3']
      emptyGroups.forEach((roda, index) => {
        if (index > 0) doc.addPage()
        addTable([], '', reportTitle(undefined, roda), [], false)
      })
    } else {

    // Hitung grand total summary
    const roda4Pokok = roda4.reduce((total, row) => total + row.pokok, 0)
    const roda4Denda = roda4.reduce((total, row) => total + row.denda, 0)
    const roda4Swd = roda4.reduce((total, row) => total + row.swdkllj, 0)

    const roda23Pokok = roda23.reduce((total, row) => total + row.pokok, 0)
    const roda23Denda = roda23.reduce((total, row) => total + row.denda, 0)
    const roda23Swd = roda23.reduce((total, row) => total + row.swdkllj, 0)

    const summaryRows: RowInput[] = []
    if (roda4.length || roda23.length) {
      const grandPokok = roda4Pokok + roda23Pokok
      const grandDenda = roda4Denda + roda23Denda
      const grandSwd = roda4Swd + roda23Swd
      const grandTotal = grandPokok + grandDenda + grandSwd
      summaryRows.push([
        { content: 'TOTAL TUNGGAKAN', colSpan: 8, styles: { fontStyle: 'bold', halign: 'right' } },
        { content: formatAmount(grandPokok), styles: { fontStyle: 'bold', halign: 'right' } },
        { content: formatAmount(grandDenda), styles: { fontStyle: 'bold', halign: 'right' } },
        { content: formatAmount(grandSwd), styles: { fontStyle: 'bold', halign: 'right' } },
        '',
        { content: formatAmount(grandTotal), styles: { fontStyle: 'bold', halign: 'center' } },
      ])
    }

    const isRoda4Last = roda4.length && !roda23.length

    // Tabel Roda 4
    if (roda4.length) addTable(roda4, 'Tunggakan Kendaraan Roda 4', 'DATA SURAT TEGURAN KENDARAAN RODA 4',
      isRoda4Last ? summaryRows : [])
    // Tabel Roda 2,3
    if (roda23.length) {
      if (roda4.length) doc.addPage()
      addTable(roda23, 'Tunggakan Kendaraan Roda 2 dan 3', 'DATA SURAT TEGURAN KENDARAAN RODA 2 DAN 3',
        summaryRows)
    }
    }

    // Signature pada halaman terakhir
    const table = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
    let signaturePage = doc.getNumberOfPages()
    let signatureY = (table.lastAutoTable?.finalY ?? 90) + 20
    if (signatureY + 60 > doc.internal.pageSize.getHeight() - 24) {
      doc.addPage()
      signaturePage = doc.getNumberOfPages()
      signatureY = 70
    }
    const pages = doc.getNumberOfPages()
    for (let page = 1; page <= pages; page += 1) {
      doc.setPage(page)
      const pageInfo = pageGroupInfo[page]
      if (pageInfo?.showHeader) {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8)
        const titleLines = pageInfo.title.split('\n')
        titleLines.forEach((line, index) => doc.text(line, 421, 24 + (index * 10.5), { align: 'center' }))
      }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5)
      doc.text(`Hal. ${page} / ${pages}`, 796, Math.max((pageTableStartY[page] ?? 38) - 10, 18), { align: 'right' })
      doc.setLineWidth(0.5)
      doc.line(24, 585, 796, 585)
    }
    doc.setPage(signaturePage); doc.setFontSize(7); doc.setFont('helvetica', 'normal')
    doc.text(today(), 708, signatureY, { align: 'center' })
    doc.text(jab, 708, signatureY + 12, { align: 'center' })
    const selectedSigner = signers.find((item) => String(item.idpegawai) === signer)
    doc.setFont('helvetica', 'bold')
    doc.text(selectedSigner?.nama || '-', 708, signatureY + 42, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.text(selectedSigner?.nip ? `NIP. ${selectedSigner.nip}` : '', 708, signatureY + 54, { align: 'center' })
    window.open(doc.output('bloburl'), '_blank')
  }

  const handlePrint = async () => {
    const auth = getStoredAuth()
    if (!auth) {
      setReportError('Sesi login tidak tersedia.')
      return
    }
    setLoading(true)
    try {
      const monthNumber = month === '0' ? 0 : Number(month)
      const response = await reportApi.indukTeguran<unknown>(auth, {
        p_idbuat: signer || undefined,
        p_idkabkota: 6,
        p_idkecamatan: districtId ? Number(districtId) : undefined,
        p_idkelurahan: villageId ? Number(villageId) : undefined,
        p_kdplat: vehicleCode === 'Semua' ? undefined : vehicleCode,
        p_idmerk: brandId ? Number(brandId) : undefined,
        p_roda: wheelType === 'Roda 4' ? 4 : wheelType === 'Roda 2,3' ? 2 : undefined,
        p_jnskendid: vehicleTypeId || undefined,
        p_bln: monthNumber,
        p_thn: year,
      })
      const rows = rowsFromResponse(response)
      const jab = rows.length > 0 ? valueOf(rows[0], ['jab', 'jabatan']) : 'Bendahara Penerima'
      const prepared = prepareRows(rows)
      if (reportFormat === 'xlsx') {
        const sheet = XLSX.utils.json_to_sheet(prepared.map((row) => ({ No: row.no, 'No.Polisi': row.nopol, TNK: row.tnk, 'Nama / Alamat Pemilik': row.namaAlamat.replaceAll('\n', ' - '), 'No.Telp': row.telepon, 'Merk / Tahun': row.merkTahun.replaceAll('\n', ' - '), 'Tipe Kendaraan': row.tipe, 'Petugas Penagih': row.petugas, 'Pokok PKB / BBN': row.pokok, 'Denda PKB / BBN': row.denda, SWDKLLJ: row.swdkllj, 'Tagihan s/d': row.tagihanSd, 'Tanggal Surat': row.tanggalSurat })))
        const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, sheet, 'Data Surat Teguran'); XLSX.writeFile(workbook, `DATA_SURAT_TEGURAN_${year}.xlsx`)
      } else printReport(prepared, jab)
    } catch {
      setReportError('Gagal mengambil report Data Surat Teguran.')
    } finally {
      setLoading(false)
    }
  }

  const closeReportError = () => setReportError('')

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={loading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Laporan Data Surat Teguran" className="[&>div]:mb-0">
        <SectionCard title="Surat teguran" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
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
                    value="Data Surat Teguran"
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
                      value={month}
                      onChange={(event) => setMonth(event.target.value)}
                      className={controlClass}
                    >
                      <option value="0">Semua bulan</option>
                      {months.map((label, index) => (
                        <option key={label} value={String(index + 1)}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Tahun"
                      value={year}
                      onChange={(event) => setYear(event.target.value)}
                      className={controlClass}
                    >
                      {[0, 1, 2].map((offset) => {
                        const optionYear = String(current.getFullYear() - offset)
                        return <option key={optionYear} value={optionYear}>{optionYear}</option>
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
                      value={vehicleCode}
                      onChange={(event) => setVehicleCode(event.target.value)}
                      className={controlClass}
                    >
                      <option value="Semua">Semua kode</option>
                      <option>H</option>
                      <option>K</option>
                      <option>M</option>
                    </select>
                    <select
                      aria-label="Jenis roda"
                      value={wheelType}
                      onChange={(event) => setWheelType(event.target.value)}
                      className={controlClass}
                    >
                      <option value="">Semua roda</option>
                      <option>Roda 4</option>
                      <option>Roda 2,3</option>
                    </select>
                    <select
                      aria-label="Jenis kendaraan"
                      value={vehicleTypeId}
                      onChange={(event) => setVehicleTypeId(event.target.value)}
                      className={controlClass}
                    >
                      <option value="">Semua jenis kendaraan</option>
                      {vehicleTypes.map((item) => (
                        <option key={item.jnskendid} value={item.jnskendid}>
                          {item.jnskendid} -- {item.jnskend}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Merk kendaraan"
                      value={brandId}
                      onChange={(event) => setBrandId(event.target.value)}
                      className={controlClass}
                    >
                      <option value="">Semua merk</option>
                      {brands.map((item) => (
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
                    {cities.length === 1 ? (
                      <input
                        type="text"
                        aria-label="Kabupaten atau kota"
                        value={cities[0].nmkabkota ?? ''}
                        readOnly
                        className={controlClass}
                      />
                    ) : (
                      <select
                        aria-label="Kabupaten atau kota"
                        value={cityId}
                        onChange={(event) => setCityId(event.target.value)}
                        className={controlClass}
                      >
                        <option value="">Semua kabupaten/kota</option>
                        {cities.map((item) => (
                          <option key={item.idkabkota} value={String(item.idkabkota)}>
                            {item.nmkabkota}
                          </option>
                        ))}
                      </select>
                    )}
                    <select
                      aria-label="Kecamatan"
                      value={districtId}
                      onChange={(event) => setDistrictId(event.target.value)}
                      disabled={!cityId}
                      className={controlClass}
                    >
                      <option value="">Semua kecamatan</option>
                      {districts.map((item) => (
                        <option key={item.idkecamatan} value={String(item.idkecamatan)}>
                          {item.nmkecamatan}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Kelurahan"
                      value={villageId}
                      onChange={(event) => setVillageId(event.target.value)}
                      disabled={!districtId}
                      className={controlClass}
                    >
                      <option value="">Semua kelurahan</option>
                      {villages.map((item) => (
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
              onClick={() => void handlePrint()}
              disabled={loading}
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

