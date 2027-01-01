import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { ArrowUpDown, Search } from 'lucide-react'
import {
  pengajuan,
  type Candidate,
  type Outgoing,
  type Queue,
  type VehicleReview,
} from '../../../Api/pengajuan'
import { SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

const fields = {
  nopol: 'Nomor Polisi',
  lama: 'Nomor Lama',
  pemilik: 'Nama Pemilik',
  nik: 'NIK / KTP',
  alamat: 'Alamat',
  kelurahan: 'Kelurahan',
  kecamatan: 'Kecamatan',
  wilayah: 'Wilayah',
  stnk: 'Nomor STNK',
  bpkb: 'Nomor BPKB',
  daftar: 'Tanggal Daftar',
  rangka: 'Nomor Rangka',
  mesin: 'Nomor Mesin',
  warna: 'Warna',
  akhir: 'Akhir Masa Pajak',
}
const localDate = (offset = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toLocaleDateString('sv-SE')
}
const input = 'rounded-lg border border-slate-400/50 bg-transparent px-3 py-2 text-sm'
const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50'
const message = (error: unknown) => (error instanceof Error ? error.message : 'Permintaan gagal.')

type Row = Candidate | Outgoing
const columns = {
  nopol: 'Nomor Polisi',
  pemilik: 'Pemilik',
  wilayah: 'Wilayah',
  jenis: 'Jenis Pendapatan',
  diajukan: 'Diajukan',
}
type Column = keyof typeof columns
function cell(row: Row, key: Column) {
  if (key === 'jenis') return 'jenis' in row ? row.jenis : ''
  if (key === 'diajukan') return 'diajukan' in row ? row.diajukan : ''
  return row[key] ?? ''
}
function VehicleTable<T extends Row>({
  rows,
  outgoing,
  action,
}: {
  rows: T[]
  outgoing?: boolean
  action?: (row: T) => void
}) {
  const [sort, setSort] = useState<{ key: Column; direction: number }>()
  const [page, setPage] = useState(1)
  const keys: Column[] = ['nopol', 'pemilik', outgoing ? 'diajukan' : 'jenis', 'wilayah']
  const ordered = sort
    ? [...rows].sort(
        (a, b) =>
          sort.direction * cell(a, sort.key).localeCompare(cell(b, sort.key), 'id', { numeric: true }),
      )
    : rows
  const pages = Math.ceil(rows.length / 100)
  const current = Math.min(page, pages)
  if (!rows.length)
    return (
      <p className="py-6 text-center opacity-70">
        {outgoing
          ? 'Belum ada pengajuan dari wilayah ini.'
          : 'Tidak ada kendaraan yang sesuai dan belum diajukan.'}
      </p>
    )
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-400/10 text-xs">
            <tr>
              {keys.map((key) => (
                <th
                  key={key}
                  className="p-3"
                  aria-sort={sort?.key === key ? (sort.direction === 1 ? 'ascending' : 'descending') : 'none'}
                >
                  <button
                    className="flex items-center gap-2 whitespace-nowrap"
                    onClick={() => {
                      setPage(1)
                      setSort({ key, direction: sort?.key === key ? -sort.direction : 1 })
                    }}
                  >
                    {columns[key]}
                    <ArrowUpDown size={13} />
                  </button>
                </th>
              ))}
              {action && <th className="p-3 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {ordered.slice((current - 1) * 100, current * 100).map((row) => (
              <tr
                className="border-b border-slate-400/20 hover:bg-slate-400/5"
                key={'idpengajuan' in row ? row.idpengajuan : row.idwp}
              >
                {keys.map((key) => (
                  <td key={key} className={key === 'nopol' ? 'whitespace-nowrap p-3 font-semibold' : 'p-3'}>
                    {cell(row, key) || '—'}
                  </td>
                ))}
                {action && (
                  <td className="p-3 text-right">
                    <button
                      className={
                        outgoing
                          ? 'font-semibold text-red-500 hover:underline'
                          : 'font-semibold text-blue-500 hover:underline'
                      }
                      onClick={() => action(row)}
                    >
                      {outgoing ? 'Hapus' : 'Proses'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-3">
          <button disabled={current === 1} onClick={() => setPage(current - 1)}>
            Sebelumnya
          </button>
          {current} / {pages}
          <button disabled={current === pages} onClick={() => setPage(current + 1)}>
            Berikutnya
          </button>
        </div>
      )}
    </>
  )
}

function Review({ vehicle: v }: { vehicle: VehicleReview }) {
  const owner =
    v.namapemilik && v.namapemilik !== '-' && v.namapemilik !== v.pemilik
      ? v.pemilik + ' (' + v.namapemilik + ')'
      : v.pemilik
  const values = {
    'Nomor lama': v.nopollama,
    Pemilik: owner,
    Alamat: [v.alamat, v.nmkelurahan, v.nmkecamatan, v.wilayah].filter(Boolean).join(', '),
    'Jenis kendaraan': [v.jnskendid, v.jnskend].filter(Boolean).join(' • '),
    'Merek / Tipe': [v.merk, v.tarif || v.tipe].filter(Boolean).join(' / '),
    'Tahun pembuatan': v.tahunbuat,
    'Isi silinder': v.cylinder ? v.cylinder + ' cc' : null,
    Warna: v.warna,
    'Bahan bakar': v.bbm,
    'Kendaraan ke': v.kendke,
    Penggunaan: v.guna,
  }
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <strong
          className={
            'rounded border px-3 py-1 font-mono text-xl ' +
            (v.kdplat === 'M'
              ? 'bg-white text-red-700'
              : v.kdplat === 'K'
                ? 'bg-yellow-300 text-black'
                : 'bg-white text-black')
          }
        >
          {v.nopol}
        </strong>
        {v.tglmutasi && (
          <span className="font-semibold text-amber-600">
            Mutasi keluar {v.tglmutasi.split('-').reverse().join('/')}
          </span>
        )}
      </div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(values).map(([label, value]) => (
          <div key={label}>
            <dt className="mb-1 text-xs opacity-70">{label}</dt>
            <dd className="font-semibold">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

export const TransaksiPengajuanPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [queue, setQueue] = useState<Queue>()
  const [results, setResults] = useState<Candidate[]>()
  const [vehicle, setVehicle] = useState<VehicleReview>()
  const [field, setField] = useState('nopol')
  const [value, setValue] = useState('')
  const [start, setStart] = useState(() => localDate(-7))
  const [end, setEnd] = useState(() => localDate())
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const byDate = field === 'daftar' || field === 'akhir'
  useEffect(() => {
    const controller = new AbortController()
    pengajuan
      .queue(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setQueue(data)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e))
      })
    return () => controller.abort()
  }, [refresh])

  async function run(task: () => Promise<void>) {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await task()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  function reload() {
    setQueue(undefined)
    setRefresh((r) => r + 1)
  }
  function cancel(row: Outgoing) {
    if (!window.confirm('Hapus pengajuan ' + row.nopol + ' dari antrean wilayah ini?')) return
    void run(async () => {
      await pengajuan.cancel(row.idpengajuan)
      setNotice('Pengajuan ' + row.nopol + ' dihapus.')
      setResults(undefined)
      reload()
    })
  }
  function submit(v: VehicleReview) {
    void run(async () => {
      await pengajuan.submit(v)
      setNotice(v.nopol + ' berhasil diajukan ke Pendataan ' + v.wilayah + '.')
      setVehicle(undefined)
      setResults(undefined)
      setValue('')
      reload()
    })
  }
  function search() {
    const params = new URLSearchParams({ field })
    if (byDate) {
      params.set('end', end)
      if (field === 'daftar') params.set('start', start)
    } else params.set('value', value.trim())
    setResults(undefined)
    void run(async () => setResults(await pengajuan.search(params)))
  }
  return (
    <fieldset className="min-w-0 text-sm" disabled={busy} aria-busy={busy}>
      {error && (
        <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">
          {error}{' '}
          {!queue && (
            <button
              className="underline"
              onClick={() => {
                setError('')
                reload()
              }}
            >
              Coba lagi
            </button>
          )}
        </div>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-800">
          {notice}
        </p>
      )}
      {!queue && !error && <p>Memuat pengajuan…</p>}
      {vehicle ? (
        <SectionCard
          isDarkMode={isDarkMode}
          title="Konfirmasi Pengajuan"
          subtitle="Pastikan nomor polisi dan data kendaraan sudah benar."
        >
          <Review vehicle={vehicle} />
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button
              className={input}
              onClick={() => {
                setVehicle(undefined)
                setError('')
              }}
            >
              Batal
            </button>
            <button className={primary} onClick={() => submit(vehicle)}>
              Ajukan ke Pendataan
            </button>
          </div>
        </SectionCard>
      ) : (
        queue && (
          <>
            <SectionCard
              isDarkMode={isDarkMode}
              title="Pengajuan Kendaraan Luar Wilayah"
              subtitle="Cari data yang sama persis. Hasil menampilkan maksimal tujuh kendaraan terbaru."
            >
              <form
                className="mb-4 flex flex-wrap items-center gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  search()
                }}
                onChange={() => {
                  setResults(undefined)
                  setError('')
                  setNotice('')
                }}
              >
                <select
                  className={input}
                  aria-label="Kriteria pencarian"
                  value={field}
                  onChange={(e) => {
                    setField(e.target.value)
                    setValue('')
                  }}
                >
                  {Object.entries(fields).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
                {field === 'daftar' && (
                  <>
                    <input
                      aria-label="Tanggal daftar awal"
                      className={input}
                      type="date"
                      required
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                    />
                    s.d.
                  </>
                )}
                {byDate ? (
                  <input
                    aria-label={field === 'akhir' ? 'Akhir masa pajak' : 'Tanggal daftar akhir'}
                    className={input}
                    type="date"
                    required
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                ) : (
                  <input
                    className={input + ' grow'}
                    aria-label="Kata kunci"
                    placeholder="Masukkan kata kunci"
                    maxLength={30}
                    required
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                )}
                <button className={primary} disabled={!byDate && !value.trim()}>
                  <Search size={16} />
                  Cari
                </button>
              </form>
              {results && (
                <VehicleTable
                  rows={results}
                  action={
                    queue.create
                      ? (row) => void run(async () => setVehicle(await pengajuan.review(row.idwp)))
                      : undefined
                  }
                />
              )}
            </SectionCard>
            <SectionCard
              isDarkMode={isDarkMode}
              title={'Daftar Pengajuan • ' + queue.wilayah}
              subtitle={queue.items.length + ' pengajuan keluar'}
              action={
                <button
                  className={input}
                  onClick={() => {
                    setError('')
                    setResults(undefined)
                    reload()
                  }}
                >
                  Muat ulang
                </button>
              }
            >
              <VehicleTable outgoing rows={queue.items} action={queue.delete ? cancel : undefined} />
            </SectionCard>
          </>
        )
      )}
    </fieldset>
  )
}
