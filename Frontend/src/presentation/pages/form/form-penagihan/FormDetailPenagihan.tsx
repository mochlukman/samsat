import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { penagihan, type Detail, type Surat, type Pegawai } from '../../../../Api/penagihan'
import { SectionCard } from '../../../../shared/ui'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'
import { tanggal, jenis, letterPdf } from '../../menus/penagihanPdf'

const today = () => new Date().toLocaleDateString('sv-SE')
const blank = (data: Detail): Surat => ({
  jenis: 'P',
  tanggal: today(),
  nomor: '',
  nourut: (data.surat[0]?.nourut ?? 0) + 1,
})
const message = (e: unknown) => (e instanceof Error ? e.message : 'Permintaan gagal.')
const primary =
  'rounded-md bg-blue-600 px-4 py-2 font-bold transition-colors text-white hover:bg-blue-700 disabled:opacity-50'
const link = 'font-semibold text-blue-500 hover:underline disabled:opacity-50'

type FormDetailPenagihanProps = {
  initialData: Detail
  signerId: string
  onSignerChange: (id: string) => void
  onBack: () => void
}

export const FormDetailPenagihan = ({
  initialData,
  signerId,
  onSignerChange,
  onBack,
}: FormDetailPenagihanProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [data, setData] = useState(initialData)
  const [letter, setLetter] = useState(() => blank(initialData))
  const [employees, setEmployees] = useState<Pegawai[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [staffError, setStaffError] = useState('')
  const input = `min-w-0 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
    isDarkMode ? 'border-slate-600 bg-slate-900 text-white [color-scheme:dark]' : 'border-gray-300 bg-gray-50 text-gray-700'
  }`
  const r = data.skp
  const writable = r.unpaid && !r.nonaktif && (data.create || data.edit || data.delete)
  const needsEmployees = !!(data.canPrint && data.surat.length)

  useEffect(() => {
    if (!needsEmployees) return
    const controller = new AbortController()
    penagihan
      .employees(controller.signal)
      .then((rows) => {
        setEmployees(rows)
        setStaffError('')
      })
      .catch((e) => {
        if (!controller.signal.aborted) setStaffError(message(e))
      })
    return () => controller.abort()
  }, [needsEmployees])

  async function change(s: Surat, remove = false) {
    if (remove && !window.confirm('Hapus surat ' + s.nomor + '?')) return
    setBusy(true)
    setError('')
    try {
      await penagihan.save(r.idkohir, s, remove)
      if (remove && r.jumlah === 1 && !r.status) {
        onBack()
        return
      }
      const detail = await penagihan.detail(r.idkohir)
      setData(detail)
      setLetter(blank(detail))
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  const signer = employees.find((p) => String(p.idpegawai) === signerId)
  const back = (
    <button className={link} onClick={onBack}>
      Kembali ke daftar
    </button>
  )

  return (
    <fieldset disabled={busy} className="w-full min-w-0 text-sm">
      {error && (
        <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
      {needsEmployees && staffError && <p role="alert">Pegawai tidak tersedia. {staffError}</p>}
      <SectionCard
        isDarkMode={isDarkMode}
        title={r.nopol + ' • ' + r.pemilik}
        subtitle={r.alamat}
        action={back}
      >
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries({
            'Nomor SKP': r.nokohir,
            'Tanggal SKP': tanggal(r.penetapan),
            'Masa pajak': tanggal(r.awal) + ' – ' + tanggal(r.akhir),
            'Jatuh tempo': tanggal(r.tempo),
            Status: r.nonaktif ? 'Nonaktif' : r.status || 'Belum jatuh tempo',
          }).map(([k, v]) => (
            <div key={k}>
              <dt className="mb-1 text-xs opacity-70">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </SectionCard>
      {writable && (letter.idsurat ? data.edit : data.create) && (
        <SectionCard isDarkMode={isDarkMode} title={letter.idsurat ? 'Ubah Surat' : 'Surat Baru'}>
          <form
            className="flex flex-wrap items-end gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              change(letter)
            }}
          >
            <label className="grid gap-1">
              Jenis surat
              <select
                className={input}
                value={letter.jenis}
                onChange={(e) => setLetter({ ...letter, jenis: e.target.value === 'T' ? 'T' : 'P' })}
              >
                <option value="P">Peringatan</option>
                <option value="T">Teguran</option>
              </select>
            </label>
            <label className="grid gap-1">
              Surat ke
              <input
                className={input}
                type="number"
                required
                min={1}
                max={99}
                value={letter.nourut || ''}
                onChange={(e) => setLetter({ ...letter, nourut: Number(e.target.value) })}
              />
            </label>
            <label className="grid gap-1">
              Nomor surat
              <input
                className={input}
                required
                pattern=".*\S.*"
                maxLength={50}
                value={letter.nomor}
                onChange={(e) => setLetter({ ...letter, nomor: e.target.value })}
              />
            </label>
            <label className="grid gap-1">
              Tanggal surat
              <input
                className={input}
                type="date"
                required
                min={letter.jenis === 'T' ? r.tempo : r.penetapan}
                max={today()}
                value={letter.tanggal}
                onChange={(e) => setLetter({ ...letter, tanggal: e.target.value })}
              />
            </label>
            <button className={primary}>Simpan</button>
            {letter.idsurat && (
              <button type="button" className={input} onClick={() => setLetter(blank(data))}>
                Batal
              </button>
            )}
          </form>
        </SectionCard>
      )}
      <SectionCard
        isDarkMode={isDarkMode}
        title="Riwayat Surat"
        subtitle={writable ? 'Pilih penandatangan untuk mencetak surat.' : 'Data hanya dapat dilihat.'}
      >
        {needsEmployees && (
          <label className="mb-4 grid max-w-md gap-1">
            Penandatangan *
            <select className={input} required value={signerId} onChange={(e) => onSignerChange(e.target.value)}>
              <option value="">Pilih pegawai</option>
              {employees.map((p) => (
                <option key={p.idpegawai} value={p.idpegawai}>
                  {p.nama} • {p.nip}
                </option>
              ))}
            </select>
          </label>
        )}
        {data.surat.map((s) => (
          <div
            key={s.idsurat}
            className="flex flex-wrap items-center gap-4 border-t border-slate-400/30 py-3"
          >
            <strong>
              {jenis(s)} ke-{s.nourut}
            </strong>
            <span>{s.nomor}</span>
            <span>{tanggal(s.tanggal)}</span>
            {data.canPrint && (
              <button
                className={link + ' ml-auto'}
                disabled={!signer}
                onClick={() => {
                  if (signer) letterPdf(r, s, signer)
                }}
              >
                Cetak PDF
              </button>
            )}
            {writable && data.edit && (
              <button
                className={link}
                onClick={() => {
                  setLetter(s)
                  setError('')
                }}
              >
                Ubah
              </button>
            )}
            {writable && data.delete && (
              <button className="font-semibold text-red-500" onClick={() => change(s, true)}>
                Hapus
              </button>
            )}
          </div>
        ))}
        {!data.surat.length && 'Belum ada surat.'}
      </SectionCard>
    </fieldset>
  )
}
