import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, Save } from 'lucide-react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import type { MainLayoutOutletContext } from '../../../layouts/MainLayout'
import type { ApiError } from '../../../../Api/http'
import { getStoredAuth, getStoredUserId } from '../../../../Api/appuser'
import { masterWpApi, type MasterWp } from '../../../../Api/masterwp'
import { jnsPajakApi, type JnsPajak } from '../../../../Api/jnspajak'
import { masterKecamatanApi, type MasterKecamatan } from '../../../../Api/masterkecamatan'
import { masterKelurahanApi, type MasterKelurahan } from '../../../../Api/masterkelurahan'
import { masterRwApi, type MasterRw } from '../../../../Api/masterrw'
import { masterRtApi, type MasterRt } from '../../../../Api/masterrt'
import { formatNopol, parseNopol, type MasterWpDraft } from '../../../../Api/masterwpDummy'
import { getErrorMessage } from '../../../../shared/helpers'
import { AppDialog, SavingOverlay, SectionCard } from '../../../../shared/ui'

type SearchableSelectOption<T extends number | string> = {
  id: T
  label: string
}

type SearchableSelectProps<T extends number | string> = {
  value: T
  emptyValue: T
  emptyLabel: string
  loadingLabel: string
  searchPlaceholder: string
  searchValue: string
  onSearchChange: (next: string) => void
  options: SearchableSelectOption<T>[]
  selectedFallbackLabel?: string | null
  loading?: boolean
  inputClass: string
  isDarkMode: boolean
  onSelect: (nextId: T) => void
}

const SearchableSelect = <T extends number | string>({
  value,
  emptyValue,
  emptyLabel,
  loadingLabel,
  searchPlaceholder,
  searchValue,
  onSearchChange,
  options,
  selectedFallbackLabel,
  loading = false,
  inputClass,
  isDarkMode,
  onSelect,
}: SearchableSelectProps<T>) => {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const skeletonItemBaseClass = isDarkMode ? 'bg-slate-700/70' : 'bg-slate-200'

  useEffect(() => {
    if (!open) return

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (rootRef.current && !rootRef.current.contains(target)) setOpen(false)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handle = window.setTimeout(() => searchInputRef.current?.focus(), 0)
    return () => window.clearTimeout(handle)
  }, [open])

  const isEmpty = value === emptyValue
  const selectedLabel = options.find((option) => option.id === value)?.label ?? (!isEmpty ? selectedFallbackLabel : null)
  const buttonLabel = selectedLabel && selectedLabel.trim() ? selectedLabel : loading ? loadingLabel : emptyLabel

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className={`${inputClass} flex items-center justify-between gap-2 text-left`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={`${selectedLabel ? '' : 'text-gray-400'} min-w-0 flex-1 truncate`}>{buttonLabel}</span>
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          className={`h-4 w-4 flex-none ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 10.94l3.71-3.71a.75.75 0 1 1 1.06 1.06l-4.24 4.24a.75.75 0 0 1-1.06 0L5.21 8.29a.75.75 0 0 1 .02-1.08Z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {open ? (
        <div
          className={`absolute z-50 mt-1 w-full rounded-md border shadow-lg ${
            isDarkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-gray-200'
          }`}
        >
          <div className="p-2">
            <input
              ref={searchInputRef}
              type="text"
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              className={`w-full px-3 py-2 rounded-md text-sm border ${
                isDarkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-gray-50 border-gray-200'
              } focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
          </div>

          <div className="max-h-60 overflow-auto py-1">
            <button
              type="button"
              className={`w-full px-3 py-2 text-sm text-left hover:${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'} ${
                isEmpty ? 'font-bold' : ''
              }`}
              onClick={() => {
                onSelect(emptyValue)
                setOpen(false)
              }}
            >
              {emptyLabel}
            </button>

            {loading ? (
              <div className="px-3 py-2">
                <div className={`h-3 w-2/3 rounded ${skeletonItemBaseClass}`} />
                <div className={`mt-2 h-3 w-1/2 rounded ${skeletonItemBaseClass}`} />
                <div className={`mt-2 h-3 w-3/4 rounded ${skeletonItemBaseClass}`} />
              </div>
            ) : options.length > 0 ? (
              options.map((option) => (
                <button
                  key={String(option.id)}
                  type="button"
                  className={`w-full px-3 py-2 text-sm text-left hover:${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'}`}
                  onClick={() => {
                    onSelect(option.id)
                    setOpen(false)
                  }}
                >
                  {option.label}
                </button>
              ))
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

const todayDate = () => new Date().toISOString().slice(0, 10)
const getAuditUserid = () => getStoredUserId() ?? 'dummy'
const getAuthPayload = () => {
  const auth = getStoredAuth()
  if (!auth) return undefined
  return { token: auth.token, tokenType: auth.tokenType }
}

const LIMIT = 20
const MAX_DROPDOWN_ITEMS = 500

const takeUniqueBy = <T, K extends string | number>(items: T[], getKey: (item: T) => K) => {
  const seen = new Set<K>()
  const result: T[] = []
  for (const item of items) {
    const key = getKey(item)
    if (seen.has(key)) continue
    seen.add(key)
    result.push(item)
  }
  return result
}

const parseSortableNumber = (value: unknown) => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const digits = trimmed.replace(/\D+/g, '')
  if (!digits) return null
  const parsed = Number.parseInt(digits, 10)
  return Number.isFinite(parsed) ? parsed : null
}

const formatThreeDigitCode = (value: unknown) => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const numeric = parseSortableNumber(trimmed)
  if (numeric === null) return trimmed
  const asString = String(numeric)
  return asString.length >= 3 ? asString : asString.padStart(3, '0')
}

const toNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) && value !== 0 ? value : null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '' || trimmed === '0') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) && parsed !== 0 ? parsed : null
  }
  return null
}

const normalizeError = (error: unknown) => {
  if (typeof error === 'object' && error !== null) {
    const apiError = error as Partial<ApiError>
    if (typeof apiError.message === 'string' && apiError.message.trim() !== '') return apiError.message
    if (typeof apiError.status === 'number') return `Request gagal (${apiError.status})`
  }
  return getErrorMessage(error) || 'Terjadi kesalahan.'
}

const toApiPayload = (draft: MasterWpDraft): Omit<MasterWp, 'idwp'> => ({
  objekbadanno: formatNopol(draft),
  namabadan: draft.namabadan ?? '',
  insidentil: draft.insidentil ?? '0',
  nopollama: typeof draft.nopollama === 'string' ? draft.nopollama : '',
  kdplat: draft.kdplat ?? '',
  idgroupusaha: draft.idgroupusaha ?? '',
  kodepolisi: draft.kodepolisi ?? '',
  kodelokasi: draft.kodelokasi ?? '',
  idbadan: toNullableNumber(draft.idbadan),
  idklasifikasi: draft.idklasifikasi ?? '',
  idlokasi: draft.idlokasi ?? '',
  alamat: draft.alamat ?? '',
  idjnsd: typeof draft.idjnsd === 'string' && draft.idjnsd.trim() !== '' ? draft.idjnsd.trim() : null,
  modelid: typeof draft.modelid === 'string' && draft.modelid.trim() !== '' ? draft.modelid.trim() : null,
  idkabkokta: toNullableNumber(draft.idkabkokta),
  idkecamatan: toNullableNumber(draft.idkecamatan),
  idkelurahan: toNullableNumber(draft.idkelurahan),
  idrw: toNullableNumber(draft.idrw),
  idrt: toNullableNumber(draft.idrt),
  telepon: draft.telepon ?? '',
  fax: draft.fax ?? '',
  namapemilik: draft.namapemilik ?? '',
  idktp: toNullableNumber(draft.idktp),
  pekerjaan: draft.pekerjaan ?? '',
  tgldaftar: typeof draft.tgldaftar === 'string' && draft.tgldaftar.trim() !== '' ? draft.tgldaftar : null,
  tglsah: typeof draft.tglsah === 'string' && draft.tglsah.trim() !== '' ? draft.tglsah : null,
  keteblokir: draft.keteblokir ?? '',
  tglhapus: typeof draft.tglhapus === 'string' && draft.tglhapus.trim() !== '' ? draft.tglhapus : null,
  groupblokir: draft.groupblokir ?? '',
  lastskp: draft.lastskp ?? '',
  jnskendid: draft.jnskendid ?? '',
  idmerk: toNullableNumber(draft.idmerk),
  merk: draft.merk ?? '',
  tipe: draft.tipe ?? '',
  tahunbuat: typeof draft.tahunbuat === 'number' ? draft.tahunbuat : 0,
  kodebbm: draft.kodebbm ?? '',
  bbm: draft.bbm ?? '',
  cylinder: typeof draft.cylinder === 'number' ? draft.cylinder : 0,
  norangka: draft.norangka ?? '',
  nomesin: draft.nomesin ?? '',
  nobpkb: draft.nobpkb ?? '',
  kdmilik: typeof draft.kdmilik === 'string' && draft.kdmilik.trim() !== '' ? draft.kdmilik : null,
  kdguna: draft.kdguna ?? '',
  kendke: typeof draft.kendke === 'number' ? draft.kendke : 0,
  warna: draft.warna ?? '',
  nostnkb: draft.nostnkb ?? '',
  daftarstnk: draft.daftarstnk ?? '',
  tglcetakstnk: typeof draft.tglcetakstnk === 'string' && draft.tglcetakstnk.trim() !== '' ? draft.tglcetakstnk : null,
  tglstnk: typeof draft.tglstnk === 'string' && draft.tglstnk.trim() !== '' ? draft.tglstnk : null,
  sdstnk: typeof draft.sdstnk === 'string' && draft.sdstnk.trim() !== '' ? draft.sdstnk : null,
  tglskp: typeof draft.tglskp === 'string' && draft.tglskp.trim() !== '' ? draft.tglskp : null,
  awalskp: typeof draft.awalskp === 'string' && draft.awalskp.trim() !== '' ? draft.awalskp : null,
  akhirskp: typeof draft.akhirskp === 'string' && draft.akhirskp.trim() !== '' ? draft.akhirskp : null,
  tglmutasi: typeof draft.tglmutasi === 'string' && draft.tglmutasi.trim() !== '' ? draft.tglmutasi : null,
  tgljualbeli: typeof draft.tgljualbeli === 'string' && draft.tgljualbeli.trim() !== '' ? draft.tgljualbeli : null,
  nodaftar: draft.nodaftar ?? '',
  nosah1: draft.nosah1 ?? '',
  tglsah1: typeof draft.tglsah1 === 'string' && draft.tglsah1.trim() !== '' ? draft.tglsah1 : null,
  nosah2: draft.nosah2 ?? '',
  tglsah2: typeof draft.tglsah2 === 'string' && draft.tglsah2.trim() !== '' ? draft.tglsah2 : null,
  nosah3: draft.nosah3 ?? '',
  tglsah3: typeof draft.tglsah3 === 'string' && draft.tglsah3.trim() !== '' ? draft.tglsah3 : null,
  nosah4: draft.nosah4 ?? '',
  tglsah4: typeof draft.tglsah4 === 'string' && draft.tglsah4.trim() !== '' ? draft.tglsah4 : null,
  laporjual: typeof draft.laporjual === 'string' && draft.laporjual.trim() !== '' ? draft.laporjual : null,
  nikpemilik: draft.nikpemilik ?? '',
  notelppemilik: draft.notelppemilik ?? '',
  putih: draft.putih ?? '',
  status: draft.status ?? '',
  statint: draft.statint ?? '',
  created_by: draft.created_by ?? 'dummy',
  updated_by: draft.updated_by ?? 'dummy',
})

const toApiPayloadWithAudit = (draft: MasterWpDraft): Omit<MasterWp, 'idwp'> => {
  const auditUserid = getAuditUserid()
  return {
    ...toApiPayload(draft),
    created_by: draft.created_by ?? auditUserid,
    updated_by: draft.updated_by ?? auditUserid,
    tgldaftar: draft.tgldaftar ?? todayDate(),
    tglsah: draft.tglsah ?? todayDate(),
    insidentil: draft.insidentil ?? '0',
    putih: draft.putih ?? '0',
    kdplat: draft.kdplat ?? 'H',
  }
}

const normalizeNopolInput = (value: string) =>
  value
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()

export const FormMutasiMasukEntryManual = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()

  const inputClass = `w-full px-3 py-2 rounded-md text-sm border ${
    isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-300'
  } focus:ring-2 focus:ring-blue-500 outline-none`

  const labelClass = `block text-xs font-bold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`

  const [draft, setDraft] = useState<MasterWpDraft>(() => {
    const auditUserid = getAuditUserid()
    return {
      kodepolisi: '',
      objekbadanno: '',
      kodelokasi: '',
      kdplat: 'H',
      putih: '0',
      tgldaftar: todayDate(),
      tglsah: todayDate(),
      insidentil: '0',
      created_by: auditUserid,
      updated_by: auditUserid,
    }
  })

  const [nopolInput, setNopolInput] = useState('')
  const [nopolError, setNopolError] = useState<string | null>(null)

  const [dialog, setDialog] = useState<{
    title: string
    message: string
    variant: 'success' | 'warning' | 'error'
    onConfirm?: (() => void) | null
  } | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const updateDraft = useCallback((patch: Partial<MasterWpDraft>) => setDraft((prev) => ({ ...prev, ...patch })), [])

  useEffect(() => {
    const next = normalizeNopolInput(nopolInput)
    if (!next) {
      setNopolError('Nomor polisi wajib diisi.')
      updateDraft({ kodepolisi: '', objekbadanno: '', kodelokasi: '' })
      return
    }

    const normalized = next.replace(/\s+/g, '')
    const parsed = parseNopol(normalized)
    if (!parsed) {
      setNopolError('Format nomor polisi tidak valid. Contoh: DG 5792 TE')
      updateDraft({ kodepolisi: '', objekbadanno: normalized, kodelokasi: '' })
      return
    }

    setNopolError(null)
    updateDraft({ kodepolisi: parsed.kodepolisi, objekbadanno: parsed.objekbadanno, kodelokasi: parsed.kodelokasi })
  }, [nopolInput, updateDraft])

  const selectedKecamatanId = toNullableNumber(draft.idkecamatan) ?? 0
  const selectedKelurahanId = toNullableNumber(draft.idkelurahan) ?? 0
  const selectedRwId = toNullableNumber(draft.idrw) ?? 0
  const selectedRtId = toNullableNumber(draft.idrt) ?? 0

  const [jnsPajakItems, setJnsPajakItems] = useState<JnsPajak[]>([])
  const [jnsPajakLoading, setJnsPajakLoading] = useState(false)
  const [jnsPajakError, setJnsPajakError] = useState<string | null>(null)
  const [jnsPajakSearch, setJnsPajakSearch] = useState('')

  const [kecamatanItems, setKecamatanItems] = useState<MasterKecamatan[]>([])
  const [kecamatanLoading, setKecamatanLoading] = useState(false)
  const [kecamatanError, setKecamatanError] = useState<string | null>(null)
  const [kecamatanSearch, setKecamatanSearch] = useState('')

  const [kelurahanItems, setKelurahanItems] = useState<MasterKelurahan[]>([])
  const [kelurahanLoading, setKelurahanLoading] = useState(false)
  const [kelurahanError, setKelurahanError] = useState<string | null>(null)
  const [kelurahanSearch, setKelurahanSearch] = useState('')

  const [rwItems, setRwItems] = useState<MasterRw[]>([])
  const [rwLoading, setRwLoading] = useState(false)
  const [rwError, setRwError] = useState<string | null>(null)
  const [rwSearch, setRwSearch] = useState('')

  const [rtItems, setRtItems] = useState<MasterRt[]>([])
  const [rtLoading, setRtLoading] = useState(false)
  const [rtError, setRtError] = useState<string | null>(null)
  const [rtSearch, setRtSearch] = useState('')

  const jnsPajakFallbackLabel = useMemo(() => {
    if (typeof draft.idjnsd !== 'string' || !draft.idjnsd.trim()) return null
    return `Jenis Pajak (${draft.idjnsd})`
  }, [draft.idjnsd])

  const kecamatanFallbackLabel = useMemo(() => {
    const selected = kecamatanItems.find((item) => item.idkecamatan === selectedKecamatanId)
    if (selected) return selected.nmkecamatan
    return selectedKecamatanId ? `Kecamatan (${selectedKecamatanId})` : null
  }, [kecamatanItems, selectedKecamatanId])

  const kelurahanFallbackLabel = useMemo(() => {
    const selected = kelurahanItems.find((item) => item.idkelurahan === selectedKelurahanId)
    if (selected) return selected.nmkelurahan
    return selectedKelurahanId ? `Kelurahan (${selectedKelurahanId})` : null
  }, [kelurahanItems, selectedKelurahanId])

  const rwFallbackLabel = useMemo(() => {
    const selected = rwItems.find((item) => item.idrw === selectedRwId)
    if (selected) return `RW ${formatThreeDigitCode(selected.kdrw) ?? selected.kdrw ?? ''}`.trim()
    return selectedRwId ? `RW (${selectedRwId})` : null
  }, [rwItems, selectedRwId])

  const rtFallbackLabel = useMemo(() => {
    const selected = rtItems.find((item) => item.idrt === selectedRtId)
    if (selected) return `RT ${formatThreeDigitCode(selected.kdrt) ?? selected.kdrt ?? ''}`.trim()
    return selectedRtId ? `RT (${selectedRtId})` : null
  }, [rtItems, selectedRtId])

  useEffect(() => {
    const ac = new AbortController()
    const handle = setTimeout(() => {
      const load = async () => {
        setJnsPajakLoading(true)
        setJnsPajakError(null)
        try {
          const response = await jnsPajakApi.dropdown({ page: 1, limit: LIMIT, search: jnsPajakSearch }, { signal: ac.signal })
          setJnsPajakItems(response.items ?? [])
        } catch (e) {
          if (ac.signal.aborted) return
          const status = typeof e === 'object' && e !== null && 'status' in e ? (e as { status?: unknown }).status : undefined
          const message = typeof e === 'object' && e !== null && 'message' in e ? (e as { message?: unknown }).message : undefined
          const messageText = typeof message === 'string' ? message : String(message ?? '')

          // Beberapa backend mengembalikan 404 + "not found" untuk dropdown kosong.
          // Perlakukan sebagai "tidak ada data", bukan error.
          if (status === 404 || /not found/i.test(messageText)) {
            try {
              const all = await jnsPajakApi.list({ signal: ac.signal })
              const search = jnsPajakSearch.trim().toLowerCase()
              const filtered = search
                ? all.filter((item) => {
                    const kd = String(item.kdjnspjk ?? '').toLowerCase()
                    const nm = String(item.nmjnspjk ?? '').toLowerCase()
                    const ket = String(item.keterangan ?? '').toLowerCase()
                    return kd.includes(search) || nm.includes(search) || ket.includes(search)
                  })
                : all
              if (ac.signal.aborted) return
              setJnsPajakItems(filtered.slice(0, LIMIT))
              setJnsPajakError(null)
              return
            } catch (inner) {
              if (ac.signal.aborted) return
              setJnsPajakItems([])
              setJnsPajakError(normalizeError(inner))
              return
            }
          }

          setJnsPajakItems([])
          setJnsPajakError(normalizeError(e))
        } finally {
          if (!ac.signal.aborted) setJnsPajakLoading(false)
        }
      }
      void load()
    }, 250)
    return () => {
      clearTimeout(handle)
      ac.abort()
    }
  }, [jnsPajakSearch])

  useEffect(() => {
    const ac = new AbortController()
    const handle = setTimeout(() => {
      const load = async () => {
        setKecamatanLoading(true)
        setKecamatanError(null)
        try {
          const collected: MasterKecamatan[] = []
          let page = 1
          while (!ac.signal.aborted && collected.length < MAX_DROPDOWN_ITEMS) {
            const response = await masterKecamatanApi.dropdown({ page, limit: LIMIT, search: kecamatanSearch }, { signal: ac.signal })
            const items = response.items ?? []
            collected.push(...items)
            if (items.length < LIMIT) break
            page += 1
            if (page > 200) break
          }

          if (ac.signal.aborted) return
          setKecamatanItems(takeUniqueBy(collected, (item) => item.idkecamatan).sort((a, b) => a.nmkecamatan.localeCompare(b.nmkecamatan)))
        } catch (e) {
          if (ac.signal.aborted) return
          setKecamatanItems([])
          setKecamatanError(normalizeError(e))
        } finally {
          if (!ac.signal.aborted) setKecamatanLoading(false)
        }
      }
      void load()
    }, 250)
    return () => {
      clearTimeout(handle)
      ac.abort()
    }
  }, [kecamatanSearch])

  useEffect(() => {
    if (!selectedKecamatanId) {
      setKelurahanItems([])
      return
    }
    const ac = new AbortController()
    const handle = setTimeout(() => {
      const load = async () => {
        setKelurahanLoading(true)
        setKelurahanError(null)
        try {
          const matches: MasterKelurahan[] = []
          let page = 1
          while (!ac.signal.aborted && matches.length < MAX_DROPDOWN_ITEMS) {
            const response = await masterKelurahanApi.dropdown(
              { page, limit: LIMIT, idkecamatan: selectedKecamatanId, search: kelurahanSearch },
              { signal: ac.signal },
            )
            const items = response.items ?? []
            matches.push(...items.filter((item) => Number(item.idkecamatan) === selectedKecamatanId))
            if (items.length < LIMIT) break
            page += 1
            if (page > 200) break
          }
          if (ac.signal.aborted) return
          setKelurahanItems(takeUniqueBy(matches, (item) => item.idkelurahan).sort((a, b) => a.nmkelurahan.localeCompare(b.nmkelurahan)))
        } catch (e) {
          if (ac.signal.aborted) return
          setKelurahanItems([])
          setKelurahanError(normalizeError(e))
        } finally {
          if (!ac.signal.aborted) setKelurahanLoading(false)
        }
      }
      void load()
    }, 250)
    return () => {
      clearTimeout(handle)
      ac.abort()
    }
  }, [kelurahanSearch, selectedKecamatanId])

  useEffect(() => {
    if (!selectedKelurahanId) {
      setRwItems([])
      return
    }
    const ac = new AbortController()
    const handle = setTimeout(() => {
      const load = async () => {
        setRwLoading(true)
        setRwError(null)
        try {
          const response = await masterRwApi.dropdown({ page: 1, limit: LIMIT, idkelurahan: selectedKelurahanId, search: rwSearch }, { signal: ac.signal })
          const items = takeUniqueBy(response.items ?? [], (item) => item.idrw)
          const sorted = items.sort((a, b) => {
            const av = typeof a.kdrw === 'string' ? a.kdrw.trim() : ''
            const bv = typeof b.kdrw === 'string' ? b.kdrw.trim() : ''
            const an = parseSortableNumber(av)
            const bn = parseSortableNumber(bv)
            if (an !== null && bn !== null && an !== bn) return an - bn
            return av.localeCompare(bv)
          })
          setRwItems(sorted)
        } catch (e) {
          if (ac.signal.aborted) return
          setRwItems([])
          setRwError(normalizeError(e))
        } finally {
          if (!ac.signal.aborted) setRwLoading(false)
        }
      }
      void load()
    }, 250)
    return () => {
      clearTimeout(handle)
      ac.abort()
    }
  }, [rwSearch, selectedKelurahanId])

  useEffect(() => {
    if (!selectedRwId) {
      setRtItems([])
      return
    }
    const ac = new AbortController()
    const handle = setTimeout(() => {
      const load = async () => {
        setRtLoading(true)
        setRtError(null)
        try {
          const response = await masterRtApi.dropdown({ page: 1, limit: LIMIT, idrw: selectedRwId, search: rtSearch }, { signal: ac.signal })
          const items = takeUniqueBy(response.items ?? [], (item) => item.idrt)
          const sorted = items.sort((a, b) => {
            const av = typeof a.kdrt === 'string' ? a.kdrt.trim() : ''
            const bv = typeof b.kdrt === 'string' ? b.kdrt.trim() : ''
            const an = parseSortableNumber(av)
            const bn = parseSortableNumber(bv)
            if (an !== null && bn !== null && an !== bn) return an - bn
            return av.localeCompare(bv)
          })
          setRtItems(sorted)
        } catch (e) {
          if (ac.signal.aborted) return
          setRtItems([])
          setRtError(normalizeError(e))
        } finally {
          if (!ac.signal.aborted) setRtLoading(false)
        }
      }
      void load()
    }, 250)
    return () => {
      clearTimeout(handle)
      ac.abort()
    }
  }, [rtSearch, selectedRwId])

  const hasJenisPajak = typeof draft.idjnsd === 'string' && draft.idjnsd.trim() !== ''
  const canSave = !isSaving && !nopolError && hasJenisPajak && formatNopol(draft).trim() !== ''

  const handleSave = async () => {
    if (!canSave) return

    const auth = getAuthPayload()
    if (!auth) {
      setDialog({ title: 'Belum login', message: 'Token tidak ditemukan. Silakan login ulang.', variant: 'warning' })
      return
    }

    const fullNopol = formatNopol(draft)
    const parsed = parseNopol(fullNopol)
    if (!parsed) {
      setDialog({ title: 'Data belum valid', message: 'Nomor polisi belum valid.', variant: 'warning' })
      return
    }

    setIsSaving(true)
    try {
      const payload = {
        ...toApiPayloadWithAudit(draft),
        tglvalidpolin: (draft.tglvalidpolin ?? todayDate()) as string,
      }
      await masterWpApi.createMutasi(payload, { auth })
      setDialog({
        title: 'Berhasil',
        message: 'Data mutasi masuk berhasil disimpan.',
        variant: 'success',
        onConfirm: () =>
          navigate('/kendaraan/kendaraan-mutasi-masuk', {
            state: {
              created: true,
              objekbadanno: formatNopol(draft),
              message: 'Data mutasi masuk berhasil disimpan.',
            },
          }),
      })
    } catch (e) {
      setDialog({ title: 'Gagal menyimpan', message: normalizeError(e), variant: 'error' })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <SavingOverlay open={isSaving} isDarkMode={isDarkMode} label="Menyimpan..." />

      {dialog ? (
        <AppDialog
          open
          isDarkMode={isDarkMode}
          title={dialog.title}
          message={dialog.message}
          variant={dialog.variant}
          onConfirm={() => {
            const cb = dialog.onConfirm
            setDialog(null)
            cb?.()
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/kendaraan/kendaraan-mutasi-masuk')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold transition-colors ${
            isDarkMode ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <ChevronLeft size={18} />
          Kembali
        </button>
        <div className="text-right">
          <div className={`text-base font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>Form Mutasi Masuk (Entri Manual)</div>
          <div className="text-xs text-slate-500">Input manual lalu simpan via `/masterwp/mutasi`.</div>
        </div>
      </div>

      <SectionCard title="Form Entri Manual" subtitle="Data wajib pajak & wilayah" isDarkMode={isDarkMode}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
          <div>
            <label className={labelClass}>Nomor Polisi</label>
            <input
              type="text"
              className={inputClass}
              aria-label="Nomor polisi"
              placeholder="Contoh: DG 5792 TE"
              value={nopolInput}
              onChange={(e) => setNopolInput(e.target.value)}
              autoComplete="off"
            />
            {nopolError ? <div className="mt-1 text-xs text-red-500">{nopolError}</div> : null}
          </div>

          <div>
            <label className={labelClass}>Warna TNKB</label>
            <div className="flex items-center gap-6 pt-2">
              <label className={`inline-flex items-center gap-2 text-sm ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                <input type="radio" checked disabled />
                Hitam
              </label>
              <label className={`inline-flex items-center gap-2 text-sm ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                <input
                  type="checkbox"
                  checked={String(draft.putih ?? '') === '1'}
                  onChange={(e) => updateDraft({ putih: e.target.checked ? '1' : '0', kdplat: 'H' })}
                />
                Putih
              </label>
            </div>
          </div>

          <div>
            <label className={labelClass}>Jenis Pajak</label>
            <SearchableSelect
              value={typeof draft.idjnsd === 'string' ? draft.idjnsd : ''}
              emptyValue=""
              emptyLabel="Pilih Jenis Pajak"
              loadingLabel="Memuat jenis pajak..."
              searchPlaceholder="Cari jenis pajak..."
              searchValue={jnsPajakSearch}
              onSearchChange={setJnsPajakSearch}
              options={jnsPajakItems.map((item) => ({ id: item.kdjnspjk, label: `${item.kdjnspjk} - ${item.nmjnspjk}` }))}
              selectedFallbackLabel={jnsPajakFallbackLabel}
              loading={jnsPajakLoading}
              inputClass={inputClass}
              isDarkMode={isDarkMode}
              onSelect={(nextId) => updateDraft({ idjnsd: String(nextId) })}
            />
            {jnsPajakError ? <div className="mt-1 text-xs text-red-500">{jnsPajakError}</div> : null}
          </div>

          <div>
            <label htmlFor="namabadan" className={labelClass}>Nama Badan</label>
            <input id="namabadan" type="text" className={inputClass} value={draft.namabadan ?? ''} onChange={(e) => updateDraft({ namabadan: e.target.value })} />
          </div>

          <div>
            <label htmlFor="namapemilik" className={labelClass}>Nama Pemilik</label>
            <input id="namapemilik" type="text" className={inputClass} value={draft.namapemilik ?? ''} onChange={(e) => updateDraft({ namapemilik: e.target.value })} />
          </div>

          <div>
            <label htmlFor="nikpemilik" className={labelClass}>NIK / KTP</label>
            <input id="nikpemilik" type="text" className={inputClass} value={draft.nikpemilik ?? ''} onChange={(e) => updateDraft({ nikpemilik: e.target.value })} />
          </div>

          <div>
            <label htmlFor="pekerjaan" className={labelClass}>Pekerjaan</label>
            <input id="pekerjaan" type="text" className={inputClass} value={draft.pekerjaan ?? ''} onChange={(e) => updateDraft({ pekerjaan: e.target.value })} />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="alamat" className={labelClass}>Alamat Pemilik</label>
            <input id="alamat" type="text" className={inputClass} value={draft.alamat ?? ''} onChange={(e) => updateDraft({ alamat: e.target.value })} />
          </div>

          <div>
            <label className={labelClass}>Wilayah (Kecamatan)</label>
            <SearchableSelect
              value={selectedKecamatanId}
              emptyValue={0}
              emptyLabel="Pilih Kecamatan"
              loadingLabel="Memuat kecamatan..."
              searchPlaceholder="Cari kecamatan..."
              searchValue={kecamatanSearch}
              onSearchChange={setKecamatanSearch}
              options={kecamatanItems.map((item) => ({ id: item.idkecamatan, label: item.nmkecamatan }))}
              selectedFallbackLabel={kecamatanFallbackLabel}
              loading={kecamatanLoading}
              inputClass={inputClass}
              isDarkMode={isDarkMode}
              onSelect={(nextId) => {
                updateDraft({ idkecamatan: nextId || null, idkelurahan: null, idrw: null, idrt: null })
                setKelurahanSearch('')
                setRwSearch('')
                setRtSearch('')
              }}
            />
            {kecamatanError ? <div className="mt-1 text-xs text-red-500">{kecamatanError}</div> : null}
          </div>

          <div>
            <label className={labelClass}>Kelurahan</label>
            <SearchableSelect
              value={selectedKelurahanId}
              emptyValue={0}
              emptyLabel={selectedKecamatanId ? 'Pilih Kelurahan' : 'Pilih Kecamatan dahulu'}
              loadingLabel="Memuat kelurahan..."
              searchPlaceholder="Cari kelurahan..."
              searchValue={kelurahanSearch}
              onSearchChange={setKelurahanSearch}
              options={kelurahanItems.map((item) => ({ id: item.idkelurahan, label: item.nmkelurahan }))}
              selectedFallbackLabel={kelurahanFallbackLabel}
              loading={kelurahanLoading}
              inputClass={inputClass}
              isDarkMode={isDarkMode}
              onSelect={(nextId) => {
                updateDraft({ idkelurahan: nextId || null, idrw: null, idrt: null })
                setRwSearch('')
                setRtSearch('')
              }}
            />
            {kelurahanError ? <div className="mt-1 text-xs text-red-500">{kelurahanError}</div> : null}
          </div>

          <div>
            <label className={labelClass}>RW</label>
            <SearchableSelect
              value={selectedRwId}
              emptyValue={0}
              emptyLabel={selectedKelurahanId ? 'Pilih RW' : 'Pilih Kelurahan dahulu'}
              loadingLabel="Memuat RW..."
              searchPlaceholder="Cari RW..."
              searchValue={rwSearch}
              onSearchChange={setRwSearch}
              options={rwItems.map((item) => ({
                id: item.idrw,
                label: `${formatThreeDigitCode(item.kdrw) ?? item.kdrw ?? ''}`.trim() ? `RW ${formatThreeDigitCode(item.kdrw) ?? item.kdrw}` : `RW #${item.idrw}`,
              }))}
              selectedFallbackLabel={rwFallbackLabel}
              loading={rwLoading}
              inputClass={inputClass}
              isDarkMode={isDarkMode}
              onSelect={(nextId) => {
                updateDraft({ idrw: nextId || null, idrt: null })
                setRtSearch('')
              }}
            />
            {rwError ? <div className="mt-1 text-xs text-red-500">{rwError}</div> : null}
          </div>

          <div>
            <label className={labelClass}>RT</label>
            <SearchableSelect
              value={selectedRtId}
              emptyValue={0}
              emptyLabel={selectedRwId ? 'Pilih RT' : 'Pilih RW dahulu'}
              loadingLabel="Memuat RT..."
              searchPlaceholder="Cari RT..."
              searchValue={rtSearch}
              onSearchChange={setRtSearch}
              options={rtItems.map((item) => ({
                id: item.idrt,
                label: `${formatThreeDigitCode(item.kdrt) ?? item.kdrt ?? ''}`.trim() ? `RT ${formatThreeDigitCode(item.kdrt) ?? item.kdrt}` : `RT #${item.idrt}`,
              }))}
              selectedFallbackLabel={rtFallbackLabel}
              loading={rtLoading}
              inputClass={inputClass}
              isDarkMode={isDarkMode}
              onSelect={(nextId) => updateDraft({ idrt: nextId || null })}
            />
            {rtError ? <div className="mt-1 text-xs text-red-500">{rtError}</div> : null}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-md font-bold text-sm transition-colors ${
              !canSave
                ? 'bg-gray-200 text-gray-500'
                : isDarkMode
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            <Save size={18} />
            Simpan
          </button>
        </div>
      </SectionCard>
    </div>
  )
}
