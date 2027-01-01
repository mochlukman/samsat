import { useEffect, useMemo, useRef, useState } from 'react'
import type { MasterPegawaiRead } from '../../../../Api/masterpegawai'
import { masterPegawaiApi } from '../../../../Api/masterpegawai'
import { getStoredAuth } from '../../../../Api/appuser'

type PegawaiSelectProps = {
  value: string
  onSelect: (next: string) => void
  disabled?: boolean
  isDarkMode: boolean
  inputClass: string
}

const toString = (value: unknown) => String(value ?? '').trim()

const toNumberOrNull = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : null
}

const toPegawaiLabel = (pegawai: MasterPegawaiRead) => {
  const id = pegawai.idpegawai
  const nip = toString(pegawai.nip)
  const nama = toString(pegawai.nama)
  return nip ? `${nip} - ${nama || id}` : nama || String(id)
}

export const PegawaiSelect = ({ value, onSelect, disabled = false, isDarkMode, inputClass }: PegawaiSelectProps) => {
  const [open, setOpen] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<MasterPegawaiRead[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const mergedInputClass = useMemo(
    () => `${inputClass} flex items-center justify-between gap-2 text-left`,
    [inputClass],
  )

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

  useEffect(() => {
    const auth = getStoredAuth()
    const id = toNumberOrNull(value)
    if (!auth || id === null) {
      setSelectedLabel(null)
      return
    }

    const controller = new AbortController()
    void masterPegawaiApi
      .getById(auth, id, { signal: controller.signal })
      .then((pegawai) => setSelectedLabel(toPegawaiLabel(pegawai)))
      .catch(() => setSelectedLabel(`Pegawai (${id})`))

    return () => controller.abort()
  }, [value])

  const fetchPage = async (nextPage: number, mode: 'replace' | 'append') => {
    const auth = getStoredAuth()
    if (!auth) {
      setItems([])
      setHasMore(false)
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)
    try {
      const limit = 20
      const list = await masterPegawaiApi.dropdown(
        auth,
        { page: nextPage, limit, search: searchValue.trim() || null },
        { signal: controller.signal },
      )

      setHasMore(list.length === limit)
      setPage(nextPage)
      setItems((prev) => {
        const next = mode === 'append' ? [...prev, ...list] : [...list]
        const uniq = new Map<number, MasterPegawaiRead>()
        next.forEach((item) => uniq.set(item.idpegawai, item))
        return Array.from(uniq.values())
      })
    } catch (e) {
      if (typeof e === 'object' && e !== null && 'name' in e && (e as { name?: unknown }).name === 'AbortError') return
      setItems(mode === 'append' ? items : [])
      setHasMore(false)
      setError(e instanceof Error ? e.message : 'Gagal memuat data pegawai.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!open) return
    const handle = window.setTimeout(() => {
      void fetchPage(1, 'replace')
    }, 300)
    return () => window.clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, searchValue])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const selectedText = selectedLabel ?? (value.trim() ? `Pegawai (${value.trim()})` : 'Pilih Pegawai')

  return (
    <div ref={rootRef} className="relative">
      <button type="button" className={mergedInputClass} onClick={() => setOpen((p) => !p)} disabled={disabled}>
        <span className={value.trim() ? '' : 'text-gray-400'}>{selectedText}</span>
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
              className={inputClass}
              placeholder="Cari pegawai..."
              value={searchValue}
              onChange={(e) => {
                setSearchValue(e.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="max-h-72 overflow-auto custom-scrollbar">
            <button
              type="button"
              className={`w-full text-left px-3 py-2 text-xs ${
                isDarkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-50'
              }`}
              onClick={() => {
                onSelect('')
                setOpen(false)
              }}
            >
              (Kosongkan)
            </button>

            {items.map((pegawai) => (
              <button
                key={pegawai.idpegawai}
                type="button"
                className={`w-full text-left px-3 py-2 text-xs ${
                  String(pegawai.idpegawai) === value.trim()
                    ? isDarkMode
                      ? 'bg-blue-600/20 text-blue-200'
                      : 'bg-blue-50 text-blue-700'
                    : isDarkMode
                      ? 'text-slate-300 hover:bg-slate-800'
                      : 'text-slate-700 hover:bg-slate-50'
                }`}
                onClick={() => {
                  onSelect(String(pegawai.idpegawai))
                  setSelectedLabel(toPegawaiLabel(pegawai))
                  setOpen(false)
                }}
              >
                {toPegawaiLabel(pegawai)}
              </button>
            ))}

            {loading ? (
              <div className={`px-3 py-2 text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Memuat...</div>
            ) : null}
            {error ? <div className="px-3 py-2 text-xs text-rose-500">{error}</div> : null}
            {!loading && items.length === 0 ? (
              <div className={`px-3 py-2 text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Tidak ada data.</div>
            ) : null}
          </div>

          <div className={`border-t p-2 ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
            <button
              type="button"
              className={`w-full px-3 py-2 rounded-md text-xs font-bold ${
                isDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              } disabled:opacity-50`}
              disabled={loading || !hasMore}
              onClick={() => void fetchPage(page + 1, 'append')}
            >
              {hasMore ? 'Muat lagi' : 'Sudah semua'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

