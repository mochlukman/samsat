import { useEffect, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link, useLocation, useOutletContext, useParams } from 'react-router-dom'
import { getPegawaiList } from '../../../../Api/setoranpajak'
import { masterFlowApi, type MasterFlowDTO } from '../../../../Api/masterflow'
import { suratTagihanApi, type SuratTagihanCreateResponseData, type SuratTagihanTaxpayerDetailDTO } from '../../../../Api/surat-tagihan'
import type { CalculateResponseData } from '../../../../Api/hitungtarif'
import { SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'
import { REGION_NAME } from '../../../../shared/config/env'
import { createSuratTagihanPdf } from './surat-tagihan-pdf'
import * as XLSX from 'xlsx'

type Pegawai = { idpegawai: number; nama?: string | null; nip?: string | null }
type OutputFormat = 'pdf' | 'xlsx' | 'docx'
const dateInput = (value?: string | null) => value?.slice(0, 10) ?? ''
const amount = (value: number | string | null | undefined) => Number(value ?? 0).toLocaleString('id-ID')
const dateLabel = (value: string) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('id-ID') : '-'
const getData = <T,>(value: any): T => value?.data ?? value
const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char)

export const FormDataSuratTagihan = () => {
  const { idwp: idwpParam } = useParams<{ idwp: string }>()
  const idwp = Number(idwpParam)
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const location = useLocation()
  const [header, setHeader] = useState<SuratTagihanTaxpayerDetailDTO | null>(null)
  const [flows, setFlows] = useState<MasterFlowDTO[]>([])
  const [pegawai, setPegawai] = useState<Pegawai[]>([])
  const [flowCode, setFlowCode] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [yearCount, setYearCount] = useState(1)
  const [calculationDate, setCalculationDate] = useState('')
  const [calculation, setCalculation] = useState<CalculateResponseData | null>(null)
  const [petugasId, setPetugasId] = useState('')
  const [signerId, setSignerId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('pdf')
  const [newTagihanId, setNewTagihanId] = useState<number | null>(null)
  const [createdResponse, setCreatedResponse] = useState<SuratTagihanCreateResponseData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      try {
        setLoading(true)
        const [vehicleResult, flowResult, pegawaiResult] = await Promise.all([
          suratTagihanApi.vehicleDetail(idwp, { signal: controller.signal }),
          masterFlowApi.getAll({ signal: controller.signal }),
          getPegawaiList(),
        ])
        if (controller.signal.aborted) return
        const vehicle = vehicleResult.data
        const flowItems = (getData<MasterFlowDTO[]>(flowResult) ?? []).filter((item) => item.status == null || item.status === '1')
        const employees = getData<Pegawai[]>(pegawaiResult) ?? []
        const start = dateInput(vehicle.masa_pajak?.awalskp)
        const end = dateInput(vehicle.masa_pajak?.akhirskp)
        const years = Math.min(20, Math.max(1, vehicle.masa_pajak?.yearcount ?? 1))
        setHeader(vehicle)
        setFlows(flowItems)
        setPegawai(Array.isArray(employees) ? employees : [])
        setStartDate(start)
        setEndDate(end)
        setYearCount(years)
        setCalculationDate(dateInput(vehicle.masaakhir))
        setFlowCode(flowItems.find((item) => item.nmflow === 'Daftar Ulang')?.kdflow ?? flowItems[0]?.kdflow ?? '')
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : 'Gagal memuat data surat tagihan.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    if (Number.isSafeInteger(idwp) && idwp > 0) void load()
    else { setError('ID wajib pajak tidak valid.'); setLoading(false) }
    return () => controller.abort()
  }, [idwp])

  const selectedPetugas = pegawai.find((item) => String(item.idpegawai) === petugasId)
  const selectedSigner = pegawai.find((item) => String(item.idpegawai) === signerId)
  const fieldClass = `h-7 min-w-0 rounded border px-2 text-xs ${isDarkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-gray-300 bg-white text-gray-900'}`
  const cellClass = `border-b px-3 py-1.5 ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`
  const labelClass = `${cellClass} w-[17%] font-semibold ${isDarkMode ? 'bg-slate-900/40 text-gray-300' : 'bg-gray-50 text-gray-600'}`
  const handleYearChange = (value: number) => {
    setYearCount(value)
    if (!startDate) return
    const next = new Date(`${startDate}T00:00:00`)
    next.setFullYear(next.getFullYear() + value)
    setEndDate(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`)
    setCalculation(null)
  }

  const amountRows: Array<[string, number | string | undefined, string, number | string | undefined]> = [
    ['Pokok PKB', calculation?.pokok_pkb, 'Denda PKB', calculation?.denda_pkb],
    ['Pokok BBN-KB', calculation?.pokok_bbnkb, 'Denda BBN-KB', calculation?.denda_bbnkb],
    ['Pokok SWDKLLJ', calculation?.pokok_swdkllj, 'Denda SWDKLLJ', calculation?.denda_swdkllj],
    ['JUMLAH POKOK', calculation?.jumlah_pokok, 'JUMLAH DENDA', calculation?.jumlah_denda],
    ['', undefined, 'Jumlah Tagihan', calculation?.jumlah_tagihan],
  ]

  const handleCalculate = async () => {
    if (!flowCode || !startDate || !endDate || !calculationDate) { setError('Pilih flow, masa pajak, dan tanggal hitung terlebih dahulu.'); return }
    setError(null); setSaving(true)
    try {
      const response = await suratTagihanApi.calculateTariff(idwp, { kdflow: flowCode, yearcount: yearCount, calculation_date: calculationDate })
      setStartDate(dateInput(response.data.masa_pajak.awalskp))
      setEndDate(dateInput(response.data.masa_pajak.akhirskp))
      setCalculation(response.data)
      setPetugasId(''); setSignerId('')
    } catch (calculateError) {
      setError(calculateError instanceof Error ? calculateError.message : 'Gagal menghitung tagihan.')
    } finally { setSaving(false) }
  }

  const handleSaveAndPrint = async () => {
    if (!calculation || !selectedPetugas || !selectedSigner) { setError('Pilih petugas dan penandatangan terlebih dahulu.'); return }
    const printWindow = outputFormat === 'pdf' ? window.open('about:blank', '_blank') : null
    if (outputFormat === 'pdf' && !printWindow) { setError('Browser memblokir jendela cetak. Izinkan pop-up untuk membuka PDF.'); return }
    if (printWindow) {
      printWindow.document.title = 'Menyiapkan Surat Tagihan'
      printWindow.document.body.innerHTML = '<p style="font-family:Arial,sans-serif;padding:24px">Menyiapkan PDF surat tagihan...</p>'
    }
    setError(null); setSaving(true)
    try {
      let printable = createdResponse
      if (!printable) {
        const created = await suratTagihanApi.create({
          idwp, kdflow: flowCode, yearcount: yearCount, masawal: startDate, masaakhir: endDate, tglhitung: calculationDate,
          pokokpkb: calculation.pokok_pkb, pokokbbn: calculation.pokok_bbnkb, pokokswd: calculation.pokok_swdkllj,
          dendapkb: calculation.denda_pkb, dendabbn: calculation.denda_bbnkb, dendaswd: calculation.denda_swdkllj,
          idpetugas: selectedPetugas.idpegawai, idpenandatanganan: selectedSigner.idpegawai,
        })
        printable = created.data
        setCreatedResponse(printable)
      }
      let savedTagihanId = newTagihanId ?? printable.idpenagihan
      if (!Number.isSafeInteger(savedTagihanId) || Number(savedTagihanId) <= 0) {
        try {
          const listResponse = await suratTagihanApi.list({
            search_key: 'objekbadanno', search_value: printable.objekbadanno, page: 1, limit: 100,
          })
          const normalizedPlate = printable.objekbadanno.trim().toUpperCase()
          savedTagihanId = listResponse.data.items.find(
            (item) => item.nopol.trim().toUpperCase() === normalizedPlate,
          )?.idpenagihan
        } catch {
          // The POST and print output remain successful if the optional detail lookup fails.
        }
      }
      if (Number.isSafeInteger(savedTagihanId) && Number(savedTagihanId) > 0) {
        setNewTagihanId(Number(savedTagihanId))
      }
      const rows: Array<[string, string]> = [
        ['Nomor Polisi', printable.objekbadanno], ['Pemilik', printable.namabadan], ['Alamat', printable.alamat], ['Telepon', printable.telepon],
        ['Merk / Type', printable.merktype], ['Masa Pajak', printable.masapajak], ['PKB', `Rp. ${amount(printable.pokokpkb)}`],
        ['Denda PKB', `Rp. ${amount(printable.dendapkb)}`], ['SWDKLLJ', `Rp. ${amount(printable.pokokswd)}`],
        ['Denda SWDKLLJ', `Rp. ${amount(printable.dendaswd)}`], ['TOTAL', `Rp. ${amount(printable.total)}`],
        ['Petugas Penagih', printable.nama_petugas], ['Penandatangan', printable.nama_penandatanganan], ['NIP', printable.nip_penandatangan],
      ]
      const filename = `Surat-Tagihan-${printable.objekbadanno.replace(/\s+/g, '-')}`
      if (outputFormat === 'pdf' && printWindow) {
        const pdfBlob = await createSuratTagihanPdf(printable)
        printWindow.location.href = URL.createObjectURL(pdfBlob)
      } else if (outputFormat === 'xlsx') {
        const worksheet = XLSX.utils.aoa_to_sheet([['SURAT TAGIHAN'], ...rows, ['UPT', printable.namaupt]])
        worksheet['!cols'] = [{ wch: 24 }, { wch: 58 }]
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Surat Tagihan')
        XLSX.writeFile(workbook, `${filename}.xlsx`)
      } else {
        const table = rows.map(([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`).join('')
        const body = `<html><meta charset="utf-8"><body><h3 style="text-align:center">PEMERINTAH PROVINSI ${escapeHtml(REGION_NAME.toLocaleUpperCase('id-ID'))}</h3><h4 style="text-align:center">${escapeHtml(printable.namaupt.toLocaleUpperCase('id-ID'))}</h4><hr><h3 style="text-align:center">SURAT TAGIHAN</h3><table>${table}</table></body></html>`
        const docBlob = new Blob([body], { type: 'application/msword;charset=utf-8' })
        const anchor = document.createElement('a')
        anchor.href = URL.createObjectURL(docBlob)
        anchor.download = `${filename}.doc`
        anchor.click()
        window.setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
      }
      if (!Number.isSafeInteger(savedTagihanId) || Number(savedTagihanId) <= 0) {
        setError('Surat tagihan berhasil disimpan dan dicetak, tetapi ID detail belum dapat ditemukan. Tombol Kembali akan membuka detail kendaraan.')
      }
    } catch (saveError) {
      printWindow?.close()
      setError(saveError instanceof Error ? saveError.message : 'Gagal menyimpan atau mencetak surat tagihan.')
    } finally { setSaving(false) }
  }

  if (loading) return <p role="status" className="p-6 text-center">Memuat data surat tagihan...</p>
  if (!header) return <div className="p-6 text-center"><p role="alert" className="text-red-500">{error ?? 'Data wajib pajak tidak ditemukan.'}</p><Link className="mt-3 inline-block text-blue-600 underline" to="/transaksi/transaksi-surat-tagihan" state={location.state}>Kembali</Link></div>
  const vehicle = Array.isArray(header.vehicle_detail) ? header.vehicle_detail[0] : header.vehicle_detail

  return <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-2 text-sm ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
    <div className="flex justify-center"><select aria-label="Jenis flow" disabled={Boolean(createdResponse)} value={flowCode} onChange={(event) => { setFlowCode(event.target.value); setCalculation(null) }} className={`${fieldClass} h-7 min-w-[220px] py-0 text-xs text-red-600 disabled:opacity-70`}>{flows.map((flow) => <option key={flow.kdflow} value={flow.kdflow}>{flow.nmflow}</option>)}</select></div>
    <SectionCard title="Data Surat Tagihan" isDarkMode={isDarkMode} noPadding>
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-xs"><tbody>
        <tr><th className={labelClass}>No. Polisi</th><td className={`${cellClass} font-bold`} colSpan={3}>{header.nopol}</td><th className={labelClass}></th><td className={cellClass}></td></tr>
        <tr><th className={labelClass}>Data Kendaraan</th><td className={cellClass} colSpan={2}>{[vehicle.jnskendid, vehicle.jnskend].filter(Boolean).join(' . ')} | {vehicle.cylinder} CC | Tahun {vehicle.thnbuat}<br/>{vehicle.warna} | {vehicle.bbm} | Kendaraan ke {vehicle.kendke}<br/>{vehicle.merk} | {vehicle.namatarif}</td><th className={labelClass}>Nama Pemilik</th><td className={cellClass} colSpan={2}>{header.pemilik}</td></tr>
        <tr><th className={labelClass}>Alamat Pemilik</th><td className={cellClass} colSpan={2}>{header.alamat}</td><th className={labelClass}>Kode Rekening</th><td className={cellClass} colSpan={2}>{header.koderekening ?? '-'}</td></tr>
        <tr><th className={labelClass}>Akhir Pajak</th><td className={cellClass} colSpan={2}>{dateLabel(dateInput(header.masaakhir))}</td><th className={labelClass}>Status Bayar</th><td className={cellClass} colSpan={2}>{header.statusbayar ?? '-'}</td></tr>
        <tr><th className={labelClass}>Masa Pajak</th><td className={cellClass} colSpan={2}><div className="flex flex-wrap items-center gap-2"><input aria-label="Masa pajak awal" disabled={Boolean(createdResponse)} type="date" value={startDate} readOnly className={fieldClass}/><span>s.d.</span><input aria-label="Masa pajak akhir" disabled={Boolean(createdResponse)} type="date" value={endDate} readOnly className={fieldClass}/><select aria-label="Lama masa pajak" disabled={Boolean(createdResponse)} value={yearCount} onChange={(e) => handleYearChange(Number(e.target.value))} className={fieldClass}>{Array.from({ length: 20 }, (_, i) => i + 1).map((year) => <option key={year} value={year}>{year} {year === 1 ? 'tahun' : 'tahun'}</option>)}</select></div></td><th className={labelClass}>Tanggal Hitung</th><td className={cellClass} colSpan={2}><input aria-label="Tanggal hitung" type="date" disabled={Boolean(createdResponse)} value={calculationDate} onChange={(e) => { setCalculationDate(e.target.value); setCalculation(null) }} className={fieldClass}/></td></tr>
        <tr><th className={`${cellClass} text-center`} colSpan={3}>Pokok</th><th className={`${cellClass} text-center`} colSpan={3}>Denda</th></tr>
        {amountRows.map(([leftLabel, leftValue, rightLabel, rightValue], index) => <tr key={index}><th className={`${labelClass} ${leftLabel.includes('JUMLAH') ? 'text-red-600' : ''}`}>{leftLabel}</th><td className={`${cellClass} text-right ${leftLabel.includes('JUMLAH') ? 'text-red-600' : ''}`}>{leftValue == null ? '' : amount(leftValue)}</td><td className={cellClass}></td><th className={`${labelClass} ${rightLabel.includes('JUMLAH') ? 'text-red-600' : ''}`}>{rightLabel}</th><td className={`${cellClass} text-right ${rightLabel.includes('JUMLAH') ? 'text-red-600' : ''}`}>{rightValue == null ? '0' : amount(rightValue)}</td><td className={cellClass}></td></tr>)}
        {calculation && <tr><th className={labelClass}>Petugas</th><td className={cellClass} colSpan={2}><select disabled={Boolean(createdResponse)} value={petugasId} onChange={(e) => setPetugasId(e.target.value)} className={`${fieldClass} min-w-[240px]`}><option value="">- Petugas -</option>{pegawai.map((p) => <option key={p.idpegawai} value={p.idpegawai}>{p.nama ?? p.idpegawai}</option>)}</select></td><th className={labelClass}>Penandatangan</th><td className={cellClass} colSpan={2}><select disabled={Boolean(createdResponse)} value={signerId} onChange={(e) => setSignerId(e.target.value)} className={`${fieldClass} min-w-[240px]`}><option value="">- Penandatangan -</option>{pegawai.map((p) => <option key={p.idpegawai} value={p.idpegawai}>{p.nama ?? p.idpegawai}</option>)}</select></td></tr>}
      </tbody></table></div>
    </SectionCard>
    {error && <p role="alert" className="text-right text-red-500">{error}</p>}
    <div className={`flex flex-wrap items-center justify-end gap-2 border-t px-2 py-2 ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
      <div className="flex items-center justify-end gap-2">
        {calculation && <select aria-label="Format cetak" value={outputFormat} onChange={(event) => setOutputFormat(event.target.value as OutputFormat)} className={`${fieldClass} h-7 w-28 px-2 py-0 text-xs`}>
          <option value="pdf">pdf</option><option value="xlsx">Excel (.xlsx)</option><option value="docx">Word (.doc)</option>
        </select>}
        <button type="button" disabled={saving} onClick={() => void (calculation ? handleSaveAndPrint() : handleCalculate())} className="rounded-md bg-green-600 px-6 py-2 text-xs font-bold tracking-widest text-white shadow transition hover:bg-green-700 disabled:opacity-60">{saving ? 'MEMPROSES...' : calculation ? 'CETAK DATA' : 'LANJUTKAN'}</button>
        <Link to={newTagihanId ? `/transaksi/transaksi-surat-tagihan/detail/${newTagihanId}` : `/transaksi/transaksi-surat-tagihan/detail-baru/${idwp}`} state={location.state} className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-bold transition-colors ${isDarkMode ? 'text-slate-300 hover:bg-slate-800 hover:text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-blue-600'}`}><ChevronLeft size={18}/>KEMBALI</Link>
      </div>
    </div>
  </div>
}
