import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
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
const today = () => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())

export const LaporanSemuaTunggakanPage = () => {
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
    ]).then(([types, merk]) => { setVehicleTypes(types.items ?? []); setBrands(merk.items ?? []) }).catch(() => undefined)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void listInfoPemda({ signal: controller.signal }).then((items) => {
      const item = items.find((entry) => String(entry.pemda_id ?? entry.pemdaid ?? '').trim().toLowerCase() === 'nama_pemda')
      setPemdaName(item?.paramvalue == null ? '' : String(item.paramvalue).trim())
    }).catch(() => setPemdaName(''))
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const auth = getStoredAuth()
        if (!auth) return
        const me = await appUserMe({ token: auth.token, tokenType: auth.tokenType, signal: controller.signal })
        const idupt = me.idupt == null ? '' : String(me.idupt)
        setLoginUptId(idupt)
        if (!idupt) return
        const [upt, pegawai] = await Promise.all([
          masterUptApi.getById(auth, idupt, { signal: controller.signal }),
          masterPegawaiApi.dropdown(auth, { idupt, status: '1', pegawai_status: '1' }, { signal: controller.signal }),
        ])
        const sorted = [...pegawai].sort((a, b) => String(a.nama ?? '').localeCompare(String(b.nama ?? ''), 'id'))
        setSigners(sorted); setSigner(sorted[0]?.idpegawai == null ? '' : String(sorted[0].idpegawai))
        const kabkota = await masterKabKotaApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal })
        const filtered = upt?.idkabkota ? (kabkota.items ?? []).filter((item) => Number(item.idkabkota) === Number(upt.idkabkota)) : (kabkota.items ?? [])
        setCities(filtered); if (filtered.length === 1) setCityId(String(filtered[0].idkabkota))
      } catch { if (!controller.signal.aborted) { setSigners([]); setSigner('') } }
    })()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    setDistrictId(''); setVillageId(''); setVillages([])
    const id = Number(cityId); if (!id) { setDistricts([]); return }
    const controller = new AbortController()
    void masterKecamatanApi.list({ signal: controller.signal }).then((items) => setDistricts(items.filter((item) => Number(item.idkabkota) === id))).catch(() => setDistricts([]))
    return () => controller.abort()
  }, [cityId])

  useEffect(() => {
    setVillageId('')
    const id = Number(districtId); if (!id) { setVillages([]); return }
    const controller = new AbortController()
    void masterKelurahanApi.list({ signal: controller.signal }).then((items) => setVillages(items.filter((item) => Number(item.idkecamatan) === id))).catch(() => setVillages([]))
    return () => controller.abort()
  }, [districtId])

  const handlePrint = async () => {
    const auth = getStoredAuth()
    if (!auth) {
      setReportError('Sesi login tidak tersedia.')
      return
    }
    setLoading(true)
    try {
      const rows = rowsFromResponse(await reportApi.indukSemuaTunggakan<unknown>(auth, {
        p_idbuat: signer || undefined,
        p_idkabkota: 6,
        p_idkecamatan: districtId ? Number(districtId) : undefined,
        p_idkelurahan: villageId ? Number(villageId) : undefined,
        p_kdplat: vehicleCode === 'Semua' ? undefined : vehicleCode,
        p_idmerk: brandId ? Number(brandId) : undefined,
        p_roda: wheelType === 'Roda 4' ? 4 : wheelType === 'Roda 2,3' ? 2 : undefined,
        p_jnskendid: vehicleTypeId || undefined,
        p_bln: month === '0' ? 0 : Number(month),
        p_thn: year,
      }))
      const reportMeta = rows[0]
      const prepared = rows.flatMap((row, index) => Object.entries(row)
        .filter(([key, value]) => /^t\d\d$/i.test(key) && key.toLowerCase() !== 't14' && value !== null && value !== undefined && String(value).trim())
        .map(([key, value], yearIndex) => {
          const suffix = key.slice(1)
          const nilai = numberOf(row, [`n${suffix}`])
          return {
            No: index + yearIndex + 1,
            Tahun: String(value),
            Wilayah: valueOf(row, ['kota', 'wilayah', 'nmkabkota']) || 'Tidak diketahui',
            Fisik: numberOf(row, [`j${suffix}`]),
            'No.Polisi': '', TNK: '', 'Nama / Alamat Pemilik': '', 'No.Telp': '', 'Merk / Tahun': '', 'Tipe Kendaraan': '', 'Petugas Penagih': '',
            'Pokok PKB / BBN': nilai, 'Denda PKB / BBN': 0, SWDKLLJ: 0, 'Tagihan s/d': '-', 'Tanggal Surat': '-',
          }
        }))
      if (reportFormat === 'xlsx') {
        const sheet = XLSX.utils.json_to_sheet(prepared.map((row) => ({ Wilayah: row.Wilayah, Tahun: row.Tahun, Nilai: row['Pokok PKB / BBN'], Fisik: row.Fisik }))); const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, sheet, 'Semua Tunggakan'); XLSX.writeFile(workbook, `SEMUA_TUNGGAKAN_${year}.xlsx`)
      } else {
        const selectedYear = Number(year)
        const years = Array.from(new Set(prepared.map((row) => row.Tahun).filter((item) => item && Number(item) <= selectedYear))).sort((left, right) => Number(left) - Number(right))
        if (years.length === 0) years.push(year)
        const grouped = new Map<string, Map<string, { nilai: number; fisik: number }>>()
        prepared.forEach((row) => {
          const wilayah = row.Wilayah
          const tahun = row.Tahun || year
          const byYear = grouped.get(wilayah) ?? new Map<string, { nilai: number; fisik: number }>()
          const currentValue = byYear.get(tahun) ?? { nilai: 0, fisik: 0 }
          currentValue.nilai += row['Pokok PKB / BBN'] + row['Denda PKB / BBN'] + row.SWDKLLJ
          currentValue.fisik += row.Fisik
          byYear.set(tahun, currentValue); grouped.set(wilayah, byYear)
        })
        const boldCell = (content: string | number) => ({ content, styles: { fontStyle: 'bold', textColor: [0, 0, 0] } })
        const recapRows = Array.from(grouped.entries()).map(([wilayah, byYear]) => {
          const cells: Array<unknown> = [wilayah]
          let totalNilai = 0; let totalFisik = 0
          years.forEach((item) => { const value = byYear.get(item) ?? { nilai: 0, fisik: 0 }; cells.push(value.fisik || '-', value.nilai ? formatAmount(value.nilai) : '-'); totalNilai += value.nilai; totalFisik += value.fisik })
          cells.push(boldCell(totalFisik || '-'), boldCell(formatAmount(totalNilai)))
          return { cells, totalNilai, totalFisik }
        })
        const totalRow: Array<unknown> = [boldCell('JUMLAH')]
        let grandNilai = 0; let grandFisik = 0
        years.forEach((item) => { const nilai = recapRows.reduce((sum, row) => sum + (grouped.get(row.cells[0] as string)?.get(item)?.nilai ?? 0), 0); const fisik = recapRows.reduce((sum, row) => sum + (grouped.get(row.cells[0] as string)?.get(item)?.fisik ?? 0), 0); totalRow.push(boldCell(fisik || '-'), boldCell(formatAmount(nilai))); grandNilai += nilai; grandFisik += fisik })
        totalRow.push(boldCell(grandFisik || '-'), boldCell(formatAmount(grandNilai)))
        const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a3' })
        const titleX = 16
        const regionName = pemdaName || (REGION_NAME.includes('${') ? 'MALUKU UTARA' : REGION_NAME)
        const selectedJenis = vehicleTypes.find((item) => String(item.jnskendid) === vehicleTypeId)?.jnskend?.trim()
        const jenisTitle = selectedJenis || 'Semua Data Kendaraan'
        const monthTitle = month === '0' ? 'Semua Bulan' : (months[Number(month) - 1] ?? '')
        const titleLines = [
          `Pemerintah ${regionName}`,
          'Rekapitulasi Tunggakan Pajak Kendaraan',
          jenisTitle,
          `Data per ${monthTitle} ${year}`,
        ].map((line) => line.toUpperCase())
        doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'bold'); doc.setFontSize(7)
        titleLines.forEach((line, index) => doc.text(line, titleX, 20 + (index * 11)))
        const head = [
          [{ content: 'WILAYAH', rowSpan: 2 }, ...years.map((item) => ({ content: item, colSpan: 2 })), { content: 'TOTAL', colSpan: 2 }],
          [...years.flatMap(() => ['FISIK', 'NILAI']), 'FISIK', 'NILAI'],
        ]
        autoTable(doc, { startY: 68, head, body: [...recapRows.map((row) => row.cells), totalRow] as never[], theme: 'grid', styles: { font: 'helvetica', fontSize: 6.4, cellPadding: 2, overflow: 'linebreak', lineWidth: 0.2, textColor: [0, 0, 0], halign: 'right', valign: 'middle' }, headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', valign: 'middle' }, columnStyles: { 0: { cellWidth: 94, halign: 'left' } }, didParseCell: (data) => { if (data.section === 'body' && data.row.index === recapRows.length) { data.cell.styles.fontStyle = 'bold'; data.cell.styles.textColor = [0, 0, 0] } }, margin: { left: 20, right: 20, top: 68, bottom: 52 } })
        const table = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
        const footerY = Math.min((table.lastAutoTable?.finalY ?? 90) + 18, doc.internal.pageSize.getHeight() - 100)
        const footerX = 120
        const footerName = valueOf(reportMeta, ['nm']) || signers.find((item) => String(item.idpegawai) === signer)?.nama || '-'
        const footerRole = valueOf(reportMeta, ['jab']) || 'Bendahara Penerima'
        const footerNip = valueOf(reportMeta, ['nip'])
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text(today(), footerX, footerY, { align: 'center' }); doc.text(footerRole, footerX, footerY + 16, { align: 'center' }); doc.setFont('helvetica', 'bold'); doc.text(footerName, footerX, footerY + 66, { align: 'center' }); if (footerNip) { doc.setFont('helvetica', 'normal'); doc.text(`NIP. ${footerNip}`, footerX, footerY + 82, { align: 'center' }) }; window.open(doc.output('bloburl'), '_blank')
      }
    } catch {
      setReportError('Gagal mengambil report Semua Tunggakan.')
    } finally {
      setLoading(false)
    }
  }

  const closeReportError = () => setReportError('')

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={loading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label="Laporan Semua Tunggakan" className="[&>div]:mb-0">
        <SectionCard title="Semua tunggakan" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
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
                    value="Semua Tunggakan"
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
                      {Array.from({ length: current.getFullYear() - 1999 }, (_, index) => {
                        const optionYear = String(current.getFullYear() - index)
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
