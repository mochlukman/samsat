import { useEffect, useState, type FormEvent } from 'react'
import { ChevronLeft, Save } from 'lucide-react'
import { Link, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { getPegawaiList } from '../../../../Api/setoranpajak'
import { suratTagihanApi, type SuratTagihanDetailData } from '../../../../Api/surat-tagihan'
import { SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'

type Pegawai = { idpegawai: number; nama?: string | null }
type Status = { kdststagih: string; uraian: string }
const dateInput = (value?: string | null) => value?.slice(0, 10) ?? ''
const dateLabel = (value?: string | null) => dateInput(value).split('-').reverse().join('/') || '-'
const today = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date())
const employeeValue = (employees: Pegawai[], value: string) => employees.find(
  (employee) => String(employee.idpegawai) === value || employee.nama?.trim() === value.trim(),
)?.idpegawai.toString() ?? value

export const FormDataSuratTagihanEdit = () => {
  const { idpenagihan } = useParams<{ idpenagihan: string }>()
  // Remount when the record changes so unsaved fields never leak into another surat.
  return <SuratTagihanEditForm key={idpenagihan} id={Number(idpenagihan)} />
}

const SuratTagihanEditForm = ({ id }: { id: number }) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const location = useLocation()
  const navigate = useNavigate()
  const [data, setData] = useState<SuratTagihanDetailData | null>(null)
  const [statuses, setStatuses] = useState<Status[]>([])
  const [employees, setEmployees] = useState<Pegawai[]>([])
  const [status, setStatus] = useState('')
  const [statusDate, setStatusDate] = useState(today)
  const [letterDate, setLetterDate] = useState('')
  const [signer, setSigner] = useState('')
  const [officer, setOfficer] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const detailPath = `/transaksi/transaksi-surat-tagihan/detail/${id}`

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      try {
        if (!Number.isSafeInteger(id) || id <= 0) throw new Error('ID surat tagihan tidak valid.')
        const [detailResponse, statusResponse, employeeResponse] = await Promise.all([
          suratTagihanApi.detail(id, { signal: controller.signal }),
          suratTagihanApi.statuses({ signal: controller.signal }),
          getPegawaiList(),
        ])
        if (controller.signal.aborted) return
        const detail = detailResponse.data.surat_tagihan_details[0]
        if (!detail) throw new Error('Detail surat tagihan tidak ditemukan.')
        const employeeItems: Pegawai[] = Array.isArray(employeeResponse)
          ? employeeResponse : employeeResponse?.data ?? []
        if (!Array.isArray(employeeItems)) throw new Error('Data pilihan pegawai tidak valid.')
        const statusItems = statusResponse.data.flatMap((item) => item.kdststagih == null ? [] : [{
          kdststagih: item.kdststagih, uraian: item.uraian ?? item.kdststagih,
        }])
        setEmployees(employeeItems)
        setStatuses(statusItems)
        setStatus(statusItems.find((item) => item.kdststagih === detail.status || item.uraian === detail.status)?.kdststagih ?? detail.status)
        setLetterDate(dateInput(detail.tglbuat))
        setSigner(employeeValue(employeeItems, detail.penandatanganan))
        setOfficer(employeeValue(employeeItems, detail.petugas))
        setData(detailResponse.data)
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : 'Gagal memuat data surat tagihan.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [id, reload])

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || !data || fileError) return
    if (!status || !statusDate || !letterDate || !signer || !officer) {
      setError('Lengkapi status surat, tanggal, penandatanganan, dan petugas.'); return
    }
    if (statusDate < letterDate) {
      setError('Tanggal status harus sama dengan atau setelah tanggal surat.'); return
    }
    setSaving(true)
    setError(null)
    try {
      // PATCH stores employee IDs; detail returns names. Preserve an unmatched
      // existing employee by omitting it instead of replacing its ID with a name.
      await suratTagihanApi.update(data.surat_tagihan_header.idpenagihan ?? id, {
        status, tglsurat: `${letterDate}T00:00:00`, tglstatus: `${statusDate}T00:00:00`,
        penandatanganan: employees.some((item) => String(item.idpegawai) === signer) ? signer : undefined,
        petugas: employees.some((item) => String(item.idpegawai) === officer) ? officer : undefined,
        dokumen: file,
      })
      navigate(detailPath, { replace: true, state: location.state })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Gagal menyimpan surat tagihan.')
    } finally { setSaving(false) }
  }

  const fieldClass = `h-7 min-w-0 max-w-full rounded border px-2 text-xs disabled:opacity-60 ${isDarkMode ? 'border-slate-600 bg-slate-900 text-white' : 'border-gray-300 bg-white text-gray-900'}`
  const cellClass = `border-b px-3 py-1.5 text-left ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`
  const labelClass = `${cellClass} w-[17%] font-semibold ${isDarkMode ? 'bg-slate-900/40 text-gray-300' : 'bg-gray-50 text-gray-600'}`
  const backClass = `flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-bold transition-colors ${isDarkMode ? 'text-slate-300 hover:bg-slate-800 hover:text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-blue-600'}`
  const backLink = <Link to={detailPath} state={location.state} className={backClass}><ChevronLeft size={18} />KEMBALI</Link>

  if (loading) return <p role="status" className="p-6 text-center">Memuat data surat tagihan...</p>
  if (!data) return <div className="p-6 text-center">
    <p role="alert" className="text-red-500">{error}</p>
    <button type="button" className="my-3 text-blue-600 underline" onClick={() => {
      setError(null); setLoading(true); setReload((value) => value + 1)
    }}>Coba lagi</button>
    <div className="flex justify-center">{backLink}</div>
  </div>

  const header = data.surat_tagihan_header
  const detail = data.surat_tagihan_details[0]
  const vehicles = Array.isArray(header.vehicle_detail) ? header.vehicle_detail : [header.vehicle_detail]
  const employeeOptions = (value: string) => <>
    <option value="">- Pilih Pegawai -</option>
    {value && !employees.some((item) => String(item.idpegawai) === value) && <option value={value}>{value}</option>}
    {employees.map((item) => <option key={item.idpegawai} value={item.idpegawai}>{item.nama ?? item.idpegawai}</option>)}
  </>

  return <form onSubmit={(event) => void handleSave(event)} aria-busy={saving} className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-2 text-sm ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
    <SectionCard title="Edit Data Surat Tagihan" subtitle="Informasi kendaraan, pemilik, dan data surat tagihan" isDarkMode={isDarkMode} noPadding>
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-xs"><tbody>
        <tr><th scope="row" className={labelClass}>No. Polisi</th><td className={`${cellClass} font-bold`}>{header.nopol}</td><th scope="row" className={labelClass}>No. Lama</th><td className={cellClass}>{header.nopollama ?? '-'}</td></tr>
        <tr>
          <th scope="row" rowSpan={3} className={labelClass}>Data Kendaraan</th>
          <td rowSpan={3} className={cellClass}>{vehicles.map((vehicle, index) => <div key={index} className="space-y-1 py-1">
            <div>{[vehicle.jnskendid, vehicle.jnskend].filter(Boolean).join(' . ')} | {vehicle.cylinder} CC | Tahun {vehicle.thnbuat}</div>
            <div>{vehicle.warna} | {vehicle.bbm} | <span className="font-semibold">Kendaraan ke {vehicle.kendke}</span> | {vehicle.jnsguna}</div>
            <div>{vehicle.merk} | {vehicle.namatarif}</div>
          </div>)}</td>
          <th scope="row" className={labelClass}>Nama Pemilik</th><td className={cellClass}>{header.pemilik}</td>
        </tr>
        <tr><th scope="row" className={labelClass}>Alamat Pemilik</th><td className={cellClass}>{header.alamat}</td></tr>
        <tr><th scope="row" className={labelClass}>Kode Rekening</th><td className={cellClass}>{header.koderekening ?? '-'}</td></tr>
        <tr><th scope="row" className={labelClass}>Masa Pajak</th><td className={cellClass}>{dateLabel(detail.masaawal)} s.d. {dateLabel(detail.masaakhir)}</td><th scope="row" className={labelClass}>Status Bayar</th><td className={cellClass}>{header.statusbayar ?? '-'}</td></tr>
        <tr><th scope="row" className={labelClass}>Nomor Surat</th><td className={`${cellClass} font-bold`}>{header.idpenagihan ?? id}</td><th scope="row" className={labelClass}>Tanggal Buat</th><td className={cellClass}>{dateLabel(detail.tglbuat)}</td></tr>
        <tr><th scope="row" className={labelClass}>Total Tagihan</th><td className={cellClass}>Rp. {Number(detail.tagihan).toLocaleString('id-ID')}</td><th scope="row" className={labelClass}><label htmlFor="tanggal-surat">Tanggal Surat</label></th><td className={cellClass}><input id="tanggal-surat" type="date" required disabled={saving} value={letterDate} onChange={(event) => setLetterDate(event.target.value)} className={fieldClass} /></td></tr>
        <tr>
          <th scope="row" className={labelClass}><label htmlFor="status-surat">Status Surat</label></th><td className={cellClass}><select id="status-surat" required disabled={saving} value={status} onChange={(event) => setStatus(event.target.value)} className={`${fieldClass} w-full`}>
            <option value="">- Pilih Status Surat -</option>
            {status && !statuses.some((item) => item.kdststagih === status) && <option value={status}>{status}</option>}
            {statuses.map((item) => <option key={item.kdststagih} value={item.kdststagih}>{item.uraian}</option>)}
          </select></td>
          <th scope="row" className={labelClass}><label htmlFor="penandatanganan">Penandatanganan</label></th><td className={cellClass}><select id="penandatanganan" required disabled={saving} value={signer} onChange={(event) => setSigner(event.target.value)} className={`${fieldClass} w-full`}>{employeeOptions(signer)}</select></td>
        </tr>
        <tr><th scope="row" className={labelClass}><label htmlFor="tanggal-status">Tanggal Status</label></th><td className={cellClass}><input id="tanggal-status" type="date" required min={letterDate} disabled={saving} value={statusDate} onChange={(event) => setStatusDate(event.target.value)} className={fieldClass} /></td><th scope="row" className={labelClass}><label htmlFor="petugas">Nama Petugas</label></th><td className={cellClass}><select id="petugas" required disabled={saving} value={officer} onChange={(event) => setOfficer(event.target.value)} className={`${fieldClass} w-full`}>{employeeOptions(officer)}</select></td></tr>
        <tr>
          <th scope="row" className={labelClass}><label htmlFor="dokumen">Pilih File</label></th><td className={cellClass}>
            <input id="dokumen" type="file" accept=".jpg,.jpeg,.pdf,image/jpeg,application/pdf" disabled={saving} aria-describedby="dokumen-hint" onChange={(event) => {
              const selected = event.target.files?.[0] ?? null
              if (selected && (!selected.size || selected.size > 5 * 1024 * 1024)) {
                setFile(null); setFileError('Pilih file tidak kosong hingga 5 MB.'); event.target.value = ''; return
              }
              if (selected && (!/\.(jpe?g|pdf)$/i.test(selected.name) || (selected.type && !['image/jpeg', 'application/pdf'].includes(selected.type)))) {
                setFile(null); setFileError('Pilih file dengan format JPG atau PDF.'); event.target.value = ''; return
              }
              setFile(selected); setFileError(null)
            }} className="block w-full max-w-sm text-xs file:mr-2 file:rounded file:border file:border-gray-300 file:px-2 file:py-1" />
            <p id="dokumen-hint" className="mt-1 text-xs">Format JPG atau PDF, maksimal 5 MB.</p>
          </td>
          <th scope="row" className={labelClass}><label htmlFor="validasi-reward">Validasi Reward</label></th><td className={cellClass}><input id="validasi-reward" type="date" disabled value={dateInput(detail.tglreward)} className={fieldClass} /></td>
        </tr>
        <tr><td colSpan={2} className={cellClass}></td><th scope="row" className={labelClass}><label htmlFor="bayar-reward">Bayar Reward</label></th><td className={cellClass}><input id="bayar-reward" type="date" disabled value="" className={fieldClass} /></td></tr>
      </tbody></table></div>
    </SectionCard>
    {(error || fileError) && <p role="alert" className="text-right text-red-500">{fileError ?? error}</p>}
    <div className={`flex flex-wrap items-center justify-end gap-2 border-t px-2 py-2 ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
      <button type="submit" disabled={saving || Boolean(fileError)} className="inline-flex items-center gap-2 rounded-md bg-green-600 px-6 py-2 text-xs font-bold tracking-widest text-white shadow transition hover:bg-green-700 disabled:opacity-60"><Save size={16} />{saving ? 'MENYIMPAN...' : 'SIMPAN DATA'}</button>
      {!saving && backLink}
    </div>
  </form>
}
