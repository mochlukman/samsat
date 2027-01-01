import { ChevronLeft, Printer } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import { appUserMe, getStoredAuth } from '../../../../Api/appuser'
import { listMasterKabKota } from '../../../../Api/masterkabkota'
import { masterUptApi, type MasterUptRead } from '../../../../Api/masterupt'
import { getPegawaiList, type SetoranPajakPegawai } from '../../../../Api/setoranpajak'
import { suratTagihanApi, type SuratTagihanCetakLaporanParams } from '../../../../Api/surat-tagihan'
import { SavingOverlay, SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'
import {
  buildLaporanPdf, buildSuratTagihanReport, exportSuratTagihanOffice, laporanFilename,
  previousMonth, type LaporanOutputFormat,
} from './exportSuratTagihanLaporan'

type WilayahOption = { idkabkota: number; label: string; idupt?: number }

const listUpt = async (auth: NonNullable<ReturnType<typeof getStoredAuth>>, signal: AbortSignal) => {
  const rows: MasterUptRead[] = []
  const limit = 200
  for (let page = 1; ; page += 1) {
    const items = await masterUptApi.list(auth, { page, limit }, { signal })
    rows.push(...items)
    if (items.length < limit) return rows
  }
}

export const FormCetakLaporan = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const { state } = useLocation()
  const [tipe, setTipe] = useState<SuratTagihanCetakLaporanParams['tipe']>('rekap')
  const [isPaid, setIsPaid] = useState(false)
  const [wilayah, setWilayah] = useState<WilayahOption[]>([])
  const [wilayahId, setWilayahId] = useState('')
  const [dates, setDates] = useState(() => previousMonth())
  const [pegawai, setPegawai] = useState<SetoranPajakPegawai[]>([])
  const [signerId, setSignerId] = useState('')
  const [format, setFormat] = useState<LaporanOutputFormat>('pdf')
  const [loading, setLoading] = useState(true)
  const [printing, setPrinting] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [printError, setPrintError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const printRequest = useRef<AbortController | null>(null)

  useEffect(() => () => printRequest.current?.abort(), [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const load = async () => {
      try {
        const auth = getStoredAuth()
        if (!auth) throw new Error('Sesi pengguna tidak tersedia.')
        const [me, kabkota, employees, upt] = await Promise.all([
          appUserMe(auth), listMasterKabKota({ signal }), getPegawaiList({ signal }), listUpt(auth, signal),
        ])
        if (signal.aborted) return
        const options = kabkota.map((region) => {
          const regionalUpt = upt.filter((unit) => unit.idkabkota === region.idkabkota)
          const unit = regionalUpt.find((item) => item.idupt === me.idupt)
            ?? regionalUpt.find((item) => item.upt_type?.trim() === 'D')
            ?? regionalUpt[0]
          return { idkabkota: region.idkabkota, label: region.akronim || region.nmkabkota, idupt: unit?.idupt }
        })
        const userRegion = options.find((option) => option.idkabkota === me.idkabkota
          || (me.idkabkota == null && option.idupt === me.idupt))
        setWilayah(options)
        setWilayahId(userRegion?.idupt == null ? '' : String(userRegion.idkabkota))
        setPegawai(employees.data)
      } catch (error) {
        if (!signal.aborted) setLoadError(error instanceof Error ? error.message : 'Gagal memuat pilihan laporan.')
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [attempt])

  const handlePrint = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (printRequest.current || loading || loadError) return
    const region = wilayah.find((option) => String(option.idkabkota) === wilayahId)
    const signer = pegawai.find((person) => String(person.idpegawai) === signerId)
    if (!region?.idupt || !signer || !dates.start || !dates.end || dates.start > dates.end) {
      setPrintError('Pilih wilayah, penandatanganan, dan rentang tanggal surat yang valid.')
      return
    }
    setPrintError(null)
    const popup = format === 'pdf' ? window.open('about:blank', '_blank') : null
    if (format === 'pdf' && !popup) {
      setPrintError('Izinkan pop-up untuk membuka PDF di tab baru.')
      return
    }
    if (popup) {
      popup.opener = null
      popup.document.title = 'Menyiapkan Laporan Surat Tagihan'
      popup.document.body.textContent = 'Menyiapkan PDF laporan surat tagihan...'
    }
    const controller = new AbortController()
    printRequest.current = controller
    setPrinting(true)
    try {
      const params = {
        tipe, is_paid: isPaid, idwilayah: region.idupt, idpenandatangan: signer.idpegawai,
        tglsurat_start: dates.start, tglsurat_end: dates.end,
      }
      const { data } = await suratTagihanApi.cetakLaporan(params, { signal: controller.signal })
      if (controller.signal.aborted) return
      const report = buildSuratTagihanReport(data, signer)
      if (format === 'pdf') {
        const blob = await buildLaporanPdf(report, laporanFilename(params))
        if (!controller.signal.aborted && popup && !popup.closed) {
          const url = URL.createObjectURL(blob)
          popup.location.replace(url)
          window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
        }
      } else {
        await exportSuratTagihanOffice(report, params, format)
      }
    } catch (error) {
      popup?.close()
      if (!controller.signal.aborted) {
        setPrintError(error instanceof Error ? error.message : 'Gagal mencetak laporan surat tagihan.')
      }
    } finally {
      printRequest.current = null
      if (controller.signal.aborted) popup?.close()
      else setPrinting(false)
    }
  }

  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const labelClass = `px-4 py-2.5 text-xs font-semibold sm:w-44 ${isDarkMode ? 'bg-slate-900/30 text-gray-300' : 'bg-gray-50 text-gray-600'}`
  const rowClass = `grid border-b sm:grid-cols-[11rem_1fr] ${borderClass}`
  const fieldClass = `h-9 min-w-0 rounded border px-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-gray-900'
  }`

  return (
    <div className="-mt-3">
      <SavingOverlay open={printing} isDarkMode={isDarkMode} label="Memproses cetak..." />
      <SectionCard title="Cetak Daftar Surat Tagihan" isDarkMode={isDarkMode} noPadding>
        <form onSubmit={handlePrint} aria-busy={loading || printing}>
          <fieldset disabled={loading || printing || Boolean(loadError)} className="min-w-0">
            <div className={rowClass}>
              <label htmlFor="laporan-tipe" className={labelClass}>Laporan</label>
              <div className="flex flex-wrap items-center gap-3 px-4 py-2">
                <select id="laporan-tipe" name="tipe" value={tipe} className={`${fieldClass} w-36`}
                  onChange={(event) => setTipe(event.target.value as typeof tipe)}>
                  <option value="rekap">Rekap</option>
                  <option value="rincian">Rinci</option>
                  <option value="reward">Reward</option>
                </select>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" name="is_paid" className="size-4 accent-blue-600" checked={isPaid}
                    onChange={(event) => setIsPaid(event.target.checked)} />
                  Terbayar
                </label>
              </div>
            </div>
            <div className={rowClass}>
              <label htmlFor="laporan-wilayah" className={labelClass}>Wilayah</label>
              <div className="px-4 py-2">
                <select id="laporan-wilayah" required value={wilayahId} className={`${fieldClass} w-full max-w-xs`}
                  onChange={(event) => setWilayahId(event.target.value)}>
                  <option value="">Pilih wilayah</option>
                  {wilayah.map((option) => (
                    <option key={option.idkabkota} value={option.idkabkota} disabled={option.idupt == null}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className={rowClass}>
              <label htmlFor="laporan-tanggal-awal" className={labelClass}>Tanggal Surat</label>
              <div className="flex flex-wrap items-center gap-2 px-4 py-2">
                <input type="date" id="laporan-tanggal-awal" name="tglsurat_start" aria-label="Tanggal surat awal"
                  required max={dates.end || undefined} value={dates.start} className={fieldClass}
                  style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                  onChange={(event) => setDates({ ...dates, start: event.target.value })} />
                <span>s.d.</span>
                <input type="date" name="tglsurat_end" aria-label="Tanggal surat akhir"
                  required min={dates.start || undefined} value={dates.end} className={fieldClass}
                  style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                  onChange={(event) => setDates({ ...dates, end: event.target.value })} />
              </div>
            </div>
            <div className={rowClass}>
              <label htmlFor="laporan-penandatangan" className={labelClass}>Penandatanganan</label>
              <div className="px-4 py-2">
                <select id="laporan-penandatangan" name="idpenandatangan" required value={signerId}
                  className={`${fieldClass} w-full max-w-xs`} onChange={(event) => setSignerId(event.target.value)}>
                  <option value="">{!loading && pegawai.length === 0 ? 'Pegawai tidak tersedia' : 'Pilih penandatangan'}</option>
                  {pegawai.map((item) => (
                    <option key={item.idpegawai} value={item.idpegawai}>{item.nama || item.nip || item.idpegawai}</option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>

          {loading && <p role="status" className="px-4 pt-3 text-sm">Memuat pilihan laporan...</p>}
          {(loadError || printError) && (
            <div role="alert" className={`px-4 pt-3 text-sm ${isDarkMode ? 'text-rose-300' : 'text-rose-700'}`}>
              {loadError || printError}
              {loadError && (
                <button type="button" className="ml-2 font-semibold underline" onClick={() => {
                  setLoadError(null)
                  setLoading(true)
                  setAttempt((value) => value + 1)
                }}>Coba lagi</button>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-3">
            <select aria-label="Format cetak" value={format} disabled={printing} className={fieldClass}
              onChange={(event) => setFormat(event.target.value as LaporanOutputFormat)}>
              <option value="pdf">PDF</option>
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="docx">Word (.docx)</option>
            </select>
            <button type="submit" disabled={loading || printing || Boolean(loadError) || pegawai.length === 0}
              className="inline-flex items-center gap-2 rounded-md bg-green-600 px-5 py-2 text-xs font-bold text-white hover:bg-green-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 disabled:opacity-60">
              <Printer size={16} aria-hidden="true" />
              CETAK DATA
            </button>
            <Link to=".." relative="path" state={state}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-2 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${
                isDarkMode ? 'text-slate-300 hover:bg-slate-700' : 'text-gray-600 hover:bg-gray-100'
              }`}>
              <ChevronLeft size={16} aria-hidden="true" />
              KEMBALI
            </Link>
          </div>
        </form>
      </SectionCard>
    </div>
  )
}
