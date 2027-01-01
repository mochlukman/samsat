import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Download, Send, Search, History } from 'lucide-react'
import { apiV1Url } from '../../../Api/api'
import { apiFetchJson } from '../../../Api/http'
import { SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type Option = { id: number; nama: string }
type Region = Option & { kode: string; bendahara: Option[]; kirim: boolean }
type Options = { wilayah: Region[]; admin: boolean }
type Payment = {
  nopol: string; skp: number; nama: string; golongan: string; merk: string
  cc: number; pokok: number; denda: number
}
type Preview = { samsat: string; jumlah_kirim: number; rows: Payment[] }
type Edit = {
  tanggal: string; nopol: string; skp: number; tglpenetapan: string
  awal: number; pokok: number; denda_awal: number; denda: number
  tgl_awal: string; tgl_edit: string; petugas: string
}
type Result = { berhasil: number; ulang: number; gagal: number; terputus: boolean }

const url = (path: string) => apiV1Url('report/jasa-raharja/' + path)
const money = (amount: number) => Number(amount ?? 0).toLocaleString('id-ID')
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jayapura' })
const date = (value: string) => value ? value.slice(0, 10).split('-').reverse().join('/') : '—'

export function JasaRaharjaPage() {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [options, setOptions] = useState<Options>()
  const [area, setArea] = useState('')
  const [day, setDay] = useState(today)
  const [bend, setBend] = useState('')
  const [preview, setPreview] = useState<Preview>()
  const [edits, setEdits] = useState<Edit[]>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const region = options?.wilayah.find(r => String(r.id) === area)
  const query = new URLSearchParams({ tanggal: day, idkabkota: area })
  if (bend) query.set('idbend', bend)

  useEffect(() => {
    const controller = new AbortController()
    apiFetchJson<Options>(url('options'), { signal: controller.signal }).then(data => {
      setOptions(data)
      setArea(String(data.wilayah[0]?.id ?? ''))
      if (!data.wilayah.length) setError('Wilayah akun belum tersedia.')
    }).catch(e => {
      if (!controller.signal.aborted) setError(e.message)
    })
    return () => controller.abort()
  }, [])

  function reset() {
    setPreview(undefined)
    setEdits(undefined)
    setMessage('')
    setError('')
  }

  async function run(action: 'preview' | 'download' | 'kirim' | 'history') {
    if (action === 'kirim' && !window.confirm(
      `Kirim ${preview?.jumlah_kirim} SKP untuk ${region?.nama} tanggal ${date(day)} ke Jasa Raharja?`
    )) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (action === 'history') {
        reset()
        setEdits(await apiFetchJson<Edit[]>(url('history?idkabkota=' + area)))
      } else if (action === 'preview') {
        reset()
        setPreview(await apiFetchJson<Preview>(url('preview?' + query)))
      } else if (action === 'download') {
        const file = await apiFetchJson<{ filename: string; content: string }>(url('download?' + query))
        const link = document.createElement('a')
        link.href = URL.createObjectURL(new Blob([file.content], { type: 'text/csv' }))
        link.download = file.filename
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      } else {
        const result = await apiFetchJson<Result>(url('kirim?' + query), { method: 'POST' })
        setMessage(`${result.berhasil} berhasil (termasuk ${result.ulang} kirim ulang), ${result.gagal} belum berhasil.` +
          (result.terputus ? ' Koneksi terputus. Periksa status di JR sebelum mengirim lagi.' : ''))
        setPreview(undefined)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Permintaan gagal.')
    } finally {
      setBusy(false)
    }
  }

  const headers = edits
    ? ['Tanggal edit', 'Nopol', 'SKP', 'Tanggal SKP', 'Pokok awal', 'Pokok edit', 'Denda awal', 'Denda edit', 'Tgl. denda awal', 'Tgl. denda edit', 'Petugas']
    : ['Nopol', 'SKP', 'Pemilik', 'Gol. JR', 'Merk', 'CC', 'Pokok', 'Denda', 'Total']
  const rows = edits
    ? edits.map(r => [date(r.tanggal), r.nopol, r.skp, date(r.tglpenetapan), money(r.awal), money(r.pokok),
        money(r.denda_awal), money(r.denda), date(r.tgl_awal), date(r.tgl_edit), r.petugas])
    : preview?.rows.map(r => [r.nopol, r.skp, r.nama, r.golongan, r.merk, r.cc,
        money(r.pokok), money(r.denda), money(Number(r.pokok) + Number(r.denda))])
  const total = preview?.rows.reduce((sum, r) => sum + Number(r.pokok) + Number(r.denda), 0) ?? 0
  const field = 'mt-1 block w-full rounded-lg border border-slate-400/50 bg-transparent px-3 py-2'
  const button = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 font-medium disabled:opacity-50'
  return (
    <SectionCard title="Jasa Raharja" subtitle="Laporan pembayaran harian" isDarkMode={isDarkMode}>
      <div className="space-y-5 text-sm" style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}>
        <fieldset disabled={busy || !options} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <label>Wilayah
              <select className={field} value={area} disabled={!options?.admin}
                onChange={e => { reset(); setArea(e.target.value); setBend('') }}>
                {options?.wilayah.map(r => <option key={r.id} value={r.id}>{r.kode} · {r.nama}</option>)}
              </select>
            </label>
            <label>Tanggal bayar
              <input className={field} type="date" max={today()} value={day}
                onChange={e => { reset(); setDay(e.target.value) }} />
            </label>
            <label>Bendahara
              <select className={field} value={bend} onChange={e => { reset(); setBend(e.target.value) }}>
                <option value="">Semua Data</option>
                {region?.bendahara.map(b => <option key={b.id} value={b.id}>{b.nama}</option>)}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={button + ' bg-blue-600 text-white'} disabled={!area || !day || day > today()} onClick={() => run('preview')}>
              <Search size={16} /> Tampilkan
            </button>
            {options?.admin && <button className={button + ' border'} disabled={!area} onClick={() => run('history')}>
              <History size={16} /> Riwayat edit wilayah
            </button>}
            {preview && <>
              <button className={button + ' bg-emerald-700 text-white'} disabled={!rows?.length} onClick={() => run('download')}>
                <Download size={16} /> Unduh CSV
              </button>
              <button className={button + ' border'} disabled={!region?.kirim || !preview.jumlah_kirim} onClick={() => run('kirim')}>
                <Send size={16} /> Kirim data ({preview.jumlah_kirim} SKP)
              </button>
            </>}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-red-500">{error}</p>}
        <p role="status">{busy ? 'Memproses data…' : message}</p>
        {preview && <div>
          <strong>Samsat {preview.samsat} · {rows?.length} kendaraan · Rp {money(total)}</strong>
          {!region?.kirim && <p className="mt-1 opacity-75">Pengiriman ke Jasa Raharja belum dikonfigurasi untuk wilayah ini.</p>}
        </div>}
        {edits && <strong>Riwayat perubahan penetapan · Semua tanggal dan bendahara</strong>}
        {rows && (rows.length ? <div className="max-h-[55vh] overflow-auto rounded-lg border border-slate-400/30">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className={isDarkMode ? 'sticky top-0 bg-slate-800' : 'sticky top-0 bg-slate-100'}>
              <tr>{headers.map(h => <th key={h} className="px-3 py-3">{h}</th>)}</tr>
            </thead>
            <tbody>{rows.map((row, i) => <tr key={i} className="border-t border-slate-400/20">
              {row.map((cell, j) => <td key={j} className="px-3 py-2">{cell ?? '—'}</td>)}
            </tr>)}</tbody>
          </table>
        </div> : <p>Tidak ada data untuk pilihan ini.</p>)}
      </div>
    </SectionCard>
  )
}
