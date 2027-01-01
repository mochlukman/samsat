import { useEffect, useState } from 'react'
import { Link, matchPath, useOutletContext } from 'react-router-dom'
import { ArrowUpRight, RefreshCw } from 'lucide-react'
import { appUserMe, getStoredAuth } from '../../Api/appuser'
import type { StoredAuth } from '../../Api/auth'
import { masterUptApi } from '../../Api/masterupt'
import { pembayaranApi } from '../../Api/pembayaran'
import { penetapanApi } from '../../Api/penetapan'
import { reportApi } from '../../Api/report'
import { getStoredAccess, normalizeMenuPath } from '../../shared/auth/access'
import { REGION_NAME } from '../../shared/config/env'
import { SectionCard } from '../../shared/ui'
import type { MainLayoutOutletContext } from '../layouts/MainLayout'

const paths = {
  revenue: '/setoran/setoran-realisasi',
  payments: '/transaksi/transaksi-pembayaran',
  pending: '/transaksi/transaksi-penetapan',
}

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
})
const shortDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' })
const linkClass = 'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline focus-visible:outline-2'

function readPage<T>(response: { status: string; data?: { items: T[]; total: number } }) {
  const { data } = response
  if (response.status !== 'success' || !data || !Array.isArray(data.items) ||
      !Number.isSafeInteger(data.total) || data.total < 0) {
    throw new Error('Data transaksi tidak valid')
  }
  return data
}

type RequestContext = { auth: StoredAuth; signal: AbortSignal; date: Date }

type UptRow = {
  idupt: number | null
  upt: string | null
  tanggal: string
  kendaraan?: number
  menunggak?: number
  setoran?: number | string
}

const metrics = [
  { key: 'kendaraan', label: 'Kendaraan aktif' },
  { key: 'menunggak', label: 'Menunggak pajak' },
  { key: 'setoran', label: 'Nilai setoran' },
] as const

async function loadUpt({ auth, signal }: RequestContext) {
  const user = await appUserMe({ ...auth, signal })
  const idupt = Number(user.idupt)
  if (!Number.isSafeInteger(idupt) || idupt <= 0) return null

  const rows = await reportApi.get<UptRow[]>(auth, 'report/dashboard/upt', undefined, { signal })
  const row = rows.find(item => Number(item.idupt) === idupt)
  if (!row) return null

  // The API omits metrics outside the user's menu permissions.
  const columns = metrics.flatMap(({ key, label }) => {
    const value = row[key]
    if (value === undefined) return []
    const number = amount(value)
    return [{ key, label, value: key === 'setoran' ? rupiah.format(number) : number.toLocaleString('id-ID') }]
  })
  if (!columns.length) throw new Error('Indikator UPT tidak tersedia')
  const date = new Date(row.tanggal + 'T00:00:00')
  return { name: row.upt?.trim() || `UPT ${idupt}`, columns, date: shortDate.format(date), year: date.getFullYear() }
}

function UptSummary({ date }: { date: Date }) {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const result = useSource(true, date, loadUpt)
  const data = result.data

  return (
    <SectionCard title={data ? `Ringkasan · ${data.name}` : 'Ringkasan per UPT'} isDarkMode={isDarkMode} noPadding
      subtitle={data && (data.columns.some(c => c.key === 'setoran')
        ? `Setoran STS dari 1 Januari ${data.year} hingga ${data.date}`
        : `Data per ${data.date}`)}>
      {!data ? (
        <p role="status" className="p-5 text-sm text-[var(--muted)]">
          {message(result, 'Ringkasan belum tersedia untuk UPT akun Anda.')}
        </p>
      ) : (
        <>
          <dl className="grid gap-4 px-4 py-5 sm:px-6 md:grid-flow-col md:auto-cols-fr">
            {data.columns.map(({ key, label, value }) => (
              <div key={key} className="flex flex-wrap items-center justify-between gap-1 md:block">
                <dt className="text-sm font-medium text-[var(--muted)]">{label}</dt>
                <dd className="font-bold tabular-nums text-[var(--accent)] [overflow-wrap:anywhere] md:mt-1 md:text-lg">{value}</dd>
              </div>
            ))}
          </dl>
          {data.columns.some(c => c.key === 'menunggak') && (
            <p className="border-t border-[var(--line)] px-4 py-3 text-xs leading-5 text-[var(--muted)] sm:px-6">
              Kendaraan aktif noninsidentil dihitung menunggak jika masa SKP berakhir sebelum {data.date}.
            </p>
          )}
        </>
      )}
    </SectionCard>
  )
}

async function loadPayments({ auth, signal, date }: RequestContext) {
  const tglbayar = date.toLocaleDateString('sv-SE')
  return readPage(await pembayaranApi.list({ page: 1, limit: 5, tglbayar }, { auth, signal }))
}

async function loadPending({ auth, signal }: RequestContext) {
  return readPage(await penetapanApi.pendingList({ page: 1, limit: 5 }, { auth, signal }))
}

type Account = { rek: string; nmrek: string; head: string; ini: string | number; sdini: string | number }

function amount(value: string | number) {
  if ((typeof value !== 'number' && typeof value !== 'string') ||
      String(value).trim() === '' || !Number.isFinite(Number(value))) {
    throw new Error('Nilai penerimaan tidak valid')
  }
  return Number(value)
}

async function loadRevenue({ auth, signal, date }: RequestContext) {
  const { idupt } = await appUserMe({ ...auth, signal })
  if (!idupt) throw new Error('UPT belum tersedia')
  const upt = await masterUptApi.getById(auth, idupt, { signal })
  if (Number(upt.idupt) !== Number(idupt)) throw new Error('UPT tidak sesuai')
  // SetoranRealisasiPage uses child units of UPT 2 as reporting regions.
  const regional = Number(upt.idparent) === 2
  const scope = regional ? upt.nmupt || `UPT ${idupt}` : 'Semua UPT'
  const rows = await reportApi.realisasiPendapatan<Account[]>(auth, {
    p_idtahu: 'S', p_alamat: regional ? String(idupt) : '',
    p_bln1: 1, p_bln2: date.getMonth() + 1, p_thn: date.getFullYear(),
  }, { signal })
  // The SQL report also marks its synthetic totals (X and 4.1.4.X) as D.
  const accounts = rows
    .filter(row => row.head === 'D' && !row.rek.endsWith('X'))
    .map(row => ({ code: row.rek, name: row.nmrek || row.rek, month: amount(row.ini), year: amount(row.sdini) }))
  if (!accounts.length) {
    if (rows.length && !rows.every(row => row.head === 'H' || row.rek?.endsWith('X'))) {
      throw new Error('Format laporan tidak valid')
    }
    return null
  }
  return {
    scope,
    month: accounts.reduce((sum, row) => sum + row.month, 0),
    year: accounts.reduce((sum, row) => sum + row.year, 0),
    top: accounts.filter(row => row.month > 0).sort((a, b) => b.month - a.month).slice(0, 5),
  }
}

type Result<T> = { status: 'loading' | 'error'; data?: undefined } | { status: 'ready'; data: T }

function useSource<T>(enabled: boolean, date: Date, load: (context: RequestContext) => Promise<T>) {
  const [result, setResult] = useState<Result<T>>({ status: 'loading' })
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const { signal } = controller
    async function request() {
      try {
        const auth = getStoredAuth()
        if (!auth) throw new Error('Sesi tidak tersedia')
        const data = await load({ auth, signal, date })
        if (!signal.aborted) setResult({ status: 'ready', data })
      } catch {
        if (!signal.aborted) setResult({ status: 'error' })
      }
    }
    void request()
    return () => controller.abort()
  }, [enabled, date, load])
  return result
}

function Summary({ title, value, note, attention }: {
  title: string; value?: string; note: string; attention?: boolean
}) {
  return (
    <div className="section-card min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 sm:p-5 [container-type:inline-size]">
      <h2 className="text-sm font-semibold text-[var(--muted)]">{title}</h2>
      <p className={`my-2 flex min-h-9 items-center font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] ${value && value.length > 16 ? 'text-[clamp(0.875rem,8.2cqi,1.625rem)]' : 'text-[clamp(1rem,10cqi,1.625rem)]'}`}>
        {value ?? '–'}
      </p>
      <p className={`text-xs leading-5 ${attention ? 'font-bold text-amber-800 dark:text-amber-300' : 'text-[var(--muted)]'}`}>
        {note}
      </p>
    </div>
  )
}

function message(result: Result<unknown>, empty: string) {
  if (result.status === 'loading') return 'Memuat data…'
  if (result.status === 'error') return 'Data gagal dimuat. Coba perbarui.'
  return empty
}

export function DashboardPage() {
  const [date, setDate] = useState(() => new Date())
  const access = getStoredAccess()
  const allowed = (path: string) => Boolean(access?.allowedPaths?.some(raw => {
    const pattern = normalizeMenuPath(raw)
    return pattern && matchPath({ path: pattern, end: false }, path)
  }))
  const revenue = allowed(paths.revenue)
  const payments = allowed(paths.payments)
  const pending = allowed(paths.pending)
  const upt = [
    '/kendaraan/kendaraan-master', '/setoran/setoran-pajak', '/laporan/laporan-tunggakan',
    '/laporan/laporan-induk/semua-tunggakan', '/laporan/laporan-induk/data-tunggakan',
  ].some(allowed)

  return (
    <section className="space-y-5 text-[var(--ink)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold">e-SAMSAT {REGION_NAME}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Dimuat pukul {date.toLocaleTimeString('id-ID', { timeStyle: 'short' })}
          </p>
        </div>
        <button type="button" onClick={() => setDate(new Date())}
          className="inline-flex min-h-11 items-center gap-2 rounded-[var(--control-radius)] bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800">
          <RefreshCw size={16} aria-hidden /> Perbarui
        </button>
      </div>
      {revenue || payments || pending || upt ? (
        <Overview key={`${date.getTime()}-${revenue}-${payments}-${pending}-${access?.kdgroup}-${upt}`} date={date}
          showRevenue={revenue} showPayments={payments} showPending={pending} showUpt={upt} />
      ) : (
        <p role="status" className="text-sm text-[var(--muted)]">
          {access ? 'Belum ada ringkasan untuk menu yang dapat Anda akses.' : 'Menunggu hak akses menu…'}
        </p>
      )}
    </section>
  )
}

function Overview({ date, showRevenue, showPayments, showPending, showUpt }: {
  date: Date; showRevenue: boolean; showPayments: boolean; showPending: boolean; showUpt: boolean
}) {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const revenue = useSource(showRevenue, date, loadRevenue)
  const payments = useSource(showPayments, date, loadPayments)
  const pending = useSource(showPending, date, loadPending)
  const report = revenue.data
  const queue = pending.data
  const paid = payments.data
  const month = date.toLocaleDateString('id-ID', { month: 'long' })
  const revenueNote = report?.scope ?? message(revenue, 'Laporan belum tersedia')
  const cardCount = (showRevenue ? 2 : 0) + Number(showPayments) + Number(showPending)
  const columns = ['', '', 'sm:grid-cols-2', 'sm:grid-cols-2 xl:grid-cols-3', 'sm:grid-cols-2 xl:grid-cols-4']
  const menuLink = (to: string, label: string) => (
    <Link to={to} className={linkClass}>{label} <ArrowUpRight size={16} aria-hidden /></Link>
  )

  return (
    <>
      {cardCount > 0 && <div aria-live="polite" className={`grid gap-3 sm:gap-4 ${columns[cardCount]}`}>
        {showRevenue && (
          <>
            <Summary title={`Penerimaan ${month}`} value={report ? rupiah.format(report.month) : undefined} note={revenueNote} />
            <Summary title={`Penerimaan ${date.getFullYear()}`} value={report ? rupiah.format(report.year) : undefined}
              note={report ? `Sampai ${month} · ${report.scope}` : revenueNote} />
          </>
        )}
        {showPayments && <Summary title="Pembayaran hari ini" value={paid?.total.toLocaleString('id-ID')}
          note={paid ? 'Transaksi SKP lokal' : message(payments, '')} />}
        {showPending && <Summary title="Menunggu penetapan" value={queue?.total.toLocaleString('id-ID')}
          attention={Boolean(queue?.total)} note={queue ? queue.total ? 'Perlu diproses di UPT Anda' : 'Antrean kosong' : message(pending, '')} />}
      </div>}
      {showUpt && <UptSummary date={date} />}
      <div className={`grid items-start gap-5 [&_.section-card]:mb-0 ${showRevenue && (showPending || showPayments) ? 'lg:grid-cols-2' : ''}`}>
        {showRevenue && (
          <SectionCard title="Rekening penerimaan terbesar" isDarkMode={isDarkMode}
            subtitle={`${month} ${date.getFullYear()} · Provinsi dan opsen`} action={menuLink(paths.revenue, 'Buka realisasi')}>
            {report?.top.length ? (
              <ol className="space-y-5">
                {report.top.map(row => (
                  <li key={row.code}>
                    <div className="mb-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
                      <span className="min-w-0 break-words">{row.name}</span>
                      <strong className="tabular-nums">{rupiah.format(row.month)}</strong>
                    </div>
                    <div aria-hidden className="h-2 rounded bg-[var(--canvas)]">
                      <div className="h-full rounded bg-[var(--accent)]" style={{ width: `${100 * row.month / report.top[0].month}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-[var(--muted)]">{message(revenue, 'Belum ada penerimaan positif bulan ini.')}</p>}
          </SectionCard>
        )}
        {showPending && (
          <SectionCard title="Antrean penetapan" subtitle="Pendataan terbaru yang belum diproses" isDarkMode={isDarkMode}
            action={menuLink(paths.pending, 'Buka penetapan')} noPadding>
            {queue?.items.length ? (
              <ul className="divide-y divide-[var(--line)]">
                {queue.items.map(item => (
                  <li key={item.idpendataan} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm sm:px-6">
                    <div className="min-w-0 break-words">
                      <strong>{item.nopol}</strong>
                      <p className="mt-1 text-xs text-[var(--muted)]">{item.wilayah || item.uptd}</p>
                    </div>
                    {item.tglpendataan && Number.isFinite(Date.parse(item.tglpendataan)) && (
                      <time dateTime={item.tglpendataan}>{shortDate.format(new Date(item.tglpendataan))}</time>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="p-5 text-sm text-[var(--muted)]">{message(pending, 'Tidak ada pendataan yang menunggu penetapan.')}</p>}
          </SectionCard>
        )}
        {showPayments && (
          <div className={showPending ? 'col-span-full' : ''}>
            <SectionCard title="Aktivitas pembayaran" subtitle="Transaksi lokal hari ini, diurutkan dari pembaruan terakhir" isDarkMode={isDarkMode}
              action={menuLink(paths.payments, 'Buka pembayaran')} noPadding>
              {paid?.items.length ? (
                <ul className="divide-y divide-[var(--line)]">
                  {paid.items.map(item => (
                    <li key={item.idkohir} className="grid gap-1 break-words px-4 py-3 text-sm sm:grid-cols-3 sm:gap-4 sm:px-6">
                      <strong>{item.nopol}</strong>
                      <span className="text-[var(--muted)]">SKP {item.skp || item.nokohir || '–'}</span>
                      <span className="sm:text-right">{item.lokasi || item.jenis}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="p-5 text-sm text-[var(--muted)]">{message(payments, 'Belum ada pembayaran lokal hari ini.')}</p>}
            </SectionCard>
          </div>
        )}
      </div>
    </>
  )
}
