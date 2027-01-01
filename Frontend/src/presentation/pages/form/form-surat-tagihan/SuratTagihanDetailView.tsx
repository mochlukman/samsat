import { useEffect, useState } from 'react'
import { ArrowLeft, Pencil, Plus, Printer } from 'lucide-react'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import { SectionCard } from '../../../../shared/ui'
import {
  suratTagihanApi,
  type SuratTagihanDTO,
  type SuratTagihanTaxpayerDetailDTO,
} from '../../../../Api/surat-tagihan'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'
import { createSuratTagihanPdf } from './surat-tagihan-pdf'

const formatDate = (value?: string | null) => {
  if (!value) return '-'
  const parts = value.slice(0, 10).split('-')
  return parts.length === 3 ? parts.reverse().join('/') : value
}

const formatAmount = (value: number | string) => {
  const amount = Number(value)
  return Number.isFinite(amount)
    ? amount.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : value
}

export const SuratTagihanDetailView = ({ id, existing = false }: { id?: string; existing?: boolean }) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const location = useLocation()
  const [result, setResult] = useState<{
    header: SuratTagihanTaxpayerDetailDTO
    details: SuratTagihanDTO[]
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const [isPrinting, setIsPrinting] = useState(false)
  const [printError, setPrintError] = useState<string | null>(null)

  const handlePrint = async () => {
    if (isPrinting) return
    setPrintError(null)
    // Open synchronously with the click so popup blockers allow the PDF tab.
    const printWindow = window.open('about:blank', '_blank')
    if (!printWindow) {
      setPrintError('Browser memblokir tab cetak. Izinkan pop-up untuk membuka PDF surat tagihan.')
      return
    }
    printWindow.opener = null
    printWindow.document.title = 'Menyiapkan Surat Tagihan'
    printWindow.document.body.textContent = 'Menyiapkan PDF surat tagihan...'
    setIsPrinting(true)
    try {
      const response = await suratTagihanApi.cetak(result?.header.idpenagihan ?? Number(id))
      const blob = await createSuratTagihanPdf(response.data)
      if (!printWindow.closed) {
        const url = URL.createObjectURL(blob)
        printWindow.location.replace(url)
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
      }
    } catch (error) {
      printWindow.close()
      setPrintError(error instanceof Error ? error.message : 'Gagal mencetak surat tagihan.')
    } finally { setIsPrinting(false) }
  }

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      try {
        const recordId = Number(id)
        if (!Number.isSafeInteger(recordId) || recordId <= 0) {
          throw new Error('ID data surat tagihan tidak valid.')
        }
        if (existing) {
          const response = await suratTagihanApi.detail(recordId, { signal: controller.signal })
          if (controller.signal.aborted) return
          setResult({ header: response.data.surat_tagihan_header, details: response.data.surat_tagihan_details })
        } else {
          const response = await suratTagihanApi.vehicleDetail(recordId, { signal: controller.signal })
          if (controller.signal.aborted) return
          setResult({ header: response.data, details: [] })
        }
      } catch (loadError) {
        if (controller.signal.aborted) return
        setError(loadError instanceof Error ? loadError.message : 'Gagal memuat detail surat tagihan.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [id, existing, reload])

  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const cellClass = `border-b px-4 py-2.5 text-left align-middle ${borderClass}`
  const labelClass = `${cellClass} w-[15%] text-xs font-semibold ${isDarkMode ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'}`
  const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500'
  const actionClass = `inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
    isDarkMode ? 'border-slate-600 bg-slate-700 text-gray-300' : 'border-gray-200 bg-white text-gray-600'
  }`
  const header = result?.header
  const vehicles = header ? (Array.isArray(header.vehicle_detail) ? header.vehicle_detail : [header.vehicle_detail]) : []

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <section aria-label="Data Surat Tagihan" aria-busy={isLoading} className="[&>div]:mb-0">
        <SectionCard title="Data Surat Tagihan" subtitle="Informasi kendaraan dan pemilik wajib pajak" isDarkMode={isDarkMode} noPadding>
        {isLoading ? <p role="status" className="p-6 text-center">Memuat data...</p> : error ? (
          <div className="p-6 text-center">
            <p role="alert" className="text-red-500">{error}</p>
            <button type="button" className="mt-2 text-blue-600 underline" onClick={() => {
              setIsLoading(true)
              setError(null)
              setResult(null)
              setReload((previous) => previous + 1)
            }}>Coba lagi</button>
          </div>
        ) : header ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <tbody>
                <tr>
                  <th scope="row" className={labelClass}>No. Polisi</th>
                  <td className={`${cellClass} w-[35%] font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{header.nopol}</td>
                  <th scope="row" className={labelClass}>No. Lama</th>
                  <td className={`${cellClass} w-[35%] font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{header.nopollama}</td>
                </tr>
                <tr>
                  <th scope="row" rowSpan={3} className={labelClass}>Data Kendaraan</th>
                  <td rowSpan={3} className={`border-b align-middle ${borderClass}`}>
                    {vehicles.map((vehicle, index) => (
                      <div key={index} className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
                        <div className="px-4 py-2.5">{[vehicle.jnskendid, vehicle.jnskend].filter(Boolean).join(' . ')} | {vehicle.cylinder} CC | Tahun {vehicle.thnbuat}</div>
                        <div className="px-4 py-2.5">{vehicle.warna} | {vehicle.bbm} | <span className="font-semibold">Kendaraan ke {vehicle.kendke}</span> | {vehicle.jnsguna}</div>
                        <div className="px-4 py-2.5">{[vehicle.merk, vehicle.namatarif].filter(Boolean).join(' | ')}</div>
                      </div>
                    ))}
                  </td>
                  <th scope="row" className={labelClass}>Nama Pemilik</th>
                  <td className={cellClass}>{header.pemilik}</td>
                </tr>
                <tr><th scope="row" className={labelClass}>Alamat Pemilik</th><td className={cellClass}>{header.alamat}</td></tr>
                <tr><th scope="row" className={labelClass}>Kode Rekening</th><td className={cellClass}>{header.koderekening ?? ''}</td></tr>
                <tr>
                  <th scope="row" className={labelClass}>Akhir Pajak</th><td className={cellClass}>{formatDate(header.masaakhir)}</td>
                  <th scope="row" className={labelClass}>Status Bayar</th><td className={cellClass}>{header.statusbayar ?? ''}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}
        </SectionCard>
      </section>

      {existing && result && !isLoading && !error && (
        <section aria-label="Detail Surat Tagihan" className="[&>div]:mb-0">
          <SectionCard title="Detail Surat Tagihan" subtitle="Daftar surat tagihan kendaraan" isDarkMode={isDarkMode} noPadding>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse whitespace-nowrap text-xs">
              <thead className={`text-xs font-bold uppercase ${isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'}`}>
                <tr>{['No.', 'Awal', 'Akhir', 'Tgl Surat', 'Penandatanganan', 'Petugas', 'Tagihan', 'Tgl Buat', 'Aksi', 'Status'].map((label) => (
                  <th key={label} scope="col" className={cellClass}>{label}</th>
                ))}</tr>
              </thead>
              <tbody>
                {result.details.length === 0 ? (
                  <tr><td colSpan={10} className={`${cellClass} py-6 text-center`}>Belum ada detail surat tagihan.</td></tr>
                ) : result.details.map((detail, index) => (
                  <tr key={`${detail.no}-${index}`} className={`transition-colors ${isDarkMode ? 'hover:bg-slate-700' : 'hover:bg-gray-50'}`}>
                    <td className={cellClass}>{detail.no}</td>
                    <td className={cellClass}>{formatDate(detail.masaawal)}</td>
                    <td className={cellClass}>{formatDate(detail.masaakhir)}</td>
                    <td className={cellClass}>{formatDate(detail.tglteguran)}</td>
                    <td className={cellClass}>{detail.penandatanganan}</td>
                    <td className={cellClass}>{detail.petugas}</td>
                    <td className={`${cellClass} text-right`}>{formatAmount(detail.tagihan)}</td>
                    <td className={cellClass}>{formatDate(detail.tglbuat)}</td>
                    <td className={cellClass}>
                      <div className="flex gap-2">
                        <Link to={`/transaksi/transaksi-surat-tagihan/detail/${header?.idpenagihan ?? id}/edit`} state={location.state} className={actionClass}><Pencil size={14} />Edit</Link>
                        <button type="button" disabled={isPrinting} onClick={() => void handlePrint()} className={actionClass}><Printer size={14} />{isPrinting ? 'Menyiapkan...' : 'Cetak'}</button>
                      </div>
                    </td>
                    <td className={cellClass}>{detail.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </SectionCard>
        </section>
      )}

      {printError && <p role="alert" className="text-right text-red-500">{printError}</p>}
      <div className="mb-6 flex flex-wrap justify-end gap-2">
        <Link to="/transaksi/transaksi-surat-tagihan" state={location.state} className={`${buttonClass} border ${
          isDarkMode ? 'border-slate-600 bg-slate-700 text-gray-200 hover:bg-slate-600' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
        }`}><ArrowLeft size={16} />Kembali</Link>
        {!existing && id && <Link to={`/transaksi/transaksi-surat-tagihan/detail-baru/${id}/form`} state={location.state} className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}><Plus size={16} />Data Baru</Link>}
      </div>
    </div>
  )
}
