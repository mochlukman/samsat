import { Edit, Plus, Save } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { apiV1Url } from '../../../Api/api'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type MasterKioskItem = {
  idkios?: number
  kodekiosk?: string
  datakiosk?: string
  level?: string | number | null
  status?: string | number | null
  idparent?: number | null
  [key: string]: unknown
}

type FormState = {
  kodePrefix: string
  kodeSuffix: string
  datakiosk: string
}

type FormContext = {
  scope: 'submenu' | 'detail'
  parentId: number
  target?: MasterKioskItem | null
}

const apiBaseUrl = `${apiV1Url('masterkiosk')}/`

const toNumberOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isNaN(parsed) ? null : parsed
}

const toText = (value: unknown) => (value === null || value === undefined ? '' : String(value))

const toStatusValue = (value: unknown) => {
  const normalized = toText(value).trim().toLowerCase()
  if (['1', 'aktif', 'active', 'true', 'y', 'yes'].includes(normalized)) return '1'
  if (['0', 'non aktif', 'inactive', 'false', 'n', 'no'].includes(normalized)) return '0'
  return '1'
}

const normalizeKodePrefix = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return trimmed.endsWith('.') ? trimmed : `${trimmed}.`
}

const splitKodeByPrefix = (kodekiosk: string, parentKode: string) => {
  const fullCode = kodekiosk.trim()
  const normalizedPrefix = normalizeKodePrefix(parentKode)
  if (!normalizedPrefix) {
    return {
      kodePrefix: '',
      kodeSuffix: fullCode,
    }
  }

  if (fullCode.startsWith(normalizedPrefix)) {
    return {
      kodePrefix: normalizedPrefix,
      kodeSuffix: fullCode.slice(normalizedPrefix.length),
    }
  }

  return {
    kodePrefix: normalizedPrefix,
    kodeSuffix: fullCode,
  }
}

const buildFormState = (
  item?: MasterKioskItem | null,
  parentKode = '',
): FormState => {
  const kodeParts = splitKodeByPrefix(toText(item?.kodekiosk), parentKode)
  return {
    kodePrefix: kodeParts.kodePrefix,
    kodeSuffix: kodeParts.kodeSuffix,
    datakiosk: toText(item?.datakiosk),
  }
}

const extractItems = (payload: unknown): MasterKioskItem[] => {
  if (Array.isArray(payload)) return payload as MasterKioskItem[]
  if (typeof payload === 'object' && payload !== null) {
    const maybeItems = (payload as { items?: unknown }).items
    if (Array.isArray(maybeItems)) return maybeItems as MasterKioskItem[]
    const maybeData = (payload as { data?: unknown }).data
    if (Array.isArray(maybeData)) return maybeData as MasterKioskItem[]
  }
  return []
}

const compareKiosk = (a: MasterKioskItem, b: MasterKioskItem) =>
  toText(a.kodekiosk).localeCompare(toText(b.kodekiosk), 'id', {
    numeric: true,
    sensitivity: 'base',
  })

type ComparableValue = string | number | null | undefined

const compareComparableValue = (
  left: ComparableValue,
  right: ComparableValue,
  direction: 'asc' | 'desc',
) => {
  if (left === right) return 0

  const normalizedLeft = left ?? null
  const normalizedRight = right ?? null

  if (normalizedLeft === null && normalizedRight === null) return 0
  if (normalizedLeft === null) return 1
  if (normalizedRight === null) return -1

  const base =
    typeof normalizedLeft === 'number' && typeof normalizedRight === 'number'
      ? normalizedLeft - normalizedRight
      : toText(normalizedLeft).localeCompare(toText(normalizedRight), 'id', {
          numeric: true,
          sensitivity: 'base',
        })

  return direction === 'asc' ? base : -base
}

const getResolvedLevel = (
  context: FormContext,
  parentItem: MasterKioskItem | null,
  target?: MasterKioskItem | null,
) => {
  const targetLevel = toNumberOrNull(target?.level)
  if (targetLevel !== null) return targetLevel
  const parentLevel = toNumberOrNull(parentItem?.level)
  if (parentLevel !== null) return parentLevel + 1
  return context.scope === 'submenu' ? 2 : 3
}

const tableColumns: Array<{
  key: string
  label: string
  align?: 'left' | 'center' | 'right'
}> = [
  { key: 'kode', label: 'Nomor' },
  { key: 'detail', label: 'Detail' },
]

export const SetupKioskPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()

  const [items, setItems] = useState<MasterKioskItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selectedRootId, setSelectedRootId] = useState<number | null>(null)
  const [selectedSubmenuId, setSelectedSubmenuId] = useState<number | null>(null)

  const [formContext, setFormContext] = useState<FormContext | null>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'kode', direction: 'asc' })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)

  const loadData = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const payload = await apiFetchJson<unknown>(apiBaseUrl)
      const nextItems = extractItems(payload).sort(compareKiosk)
      setItems(nextItems)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat data kiosk.')
      setItems([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  const rootItems = useMemo(
    () =>
      items
        .filter((item) => toNumberOrNull(item.idparent) === null)
        .sort(compareKiosk),
    [items],
  )

  const selectedRoot = useMemo(
    () => items.find((item) => toNumberOrNull(item.idkios) === selectedRootId) ?? null,
    [items, selectedRootId],
  )

  const submenuItems = useMemo(() => {
    if (selectedRootId === null) return []
    return items
      .filter((item) => toNumberOrNull(item.idparent) === selectedRootId)
      .sort(compareKiosk)
  }, [items, selectedRootId])

  const selectedSubmenu = useMemo(
    () => items.find((item) => toNumberOrNull(item.idkios) === selectedSubmenuId) ?? null,
    [items, selectedSubmenuId],
  )

  const detailRows = useMemo(() => {
    if (selectedSubmenuId === null) return []
    return items
      .filter((item) => toNumberOrNull(item.idparent) === selectedSubmenuId)
      .map((item) => ({
        id: toNumberOrNull(item.idkios),
        kode: toText(item.kodekiosk),
        detail: toText(item.datakiosk),
      }))
  }, [items, selectedSubmenuId])

  const sortedDetailRows = useMemo(() => {
    const list = [...detailRows]
    list.sort((a, b) => {
      const left = a[sortConfig.key as keyof typeof a]
      const right = b[sortConfig.key as keyof typeof b]
      return compareComparableValue(
        left as ComparableValue,
        right as ComparableValue,
        sortConfig.direction,
      )
    })
    return list
  }, [detailRows, sortConfig])

  useEffect(() => {
    setCurrentPage(1)
  }, [selectedSubmenuId, itemsPerPage])

  const totalPages = Math.max(1, Math.ceil(sortedDetailRows.length / itemsPerPage))
  const currentSafePage = Math.min(currentPage, totalPages)
  const indexOfLastItem = currentSafePage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentRows = sortedDetailRows.slice(indexOfFirstItem, indexOfLastItem)

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const openForm = (context: FormContext) => {
    const parentItem =
      items.find((item) => toNumberOrNull(item.idkios) === context.parentId) ?? null
    const parentKode = toText(parentItem?.kodekiosk)
    setFormContext(context)
    setFormState(buildFormState(context.target, parentKode))
    setSubmitError(null)
  }

  const closeForm = () => {
    setFormContext(null)
    setFormState(buildFormState())
    setSubmitError(null)
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!formContext) return

    const parentItem = items.find((item) => toNumberOrNull(item.idkios) === formContext.parentId) ?? null
    const kodeSuffix = formState.kodeSuffix.trim()
    const kodekiosk = `${formState.kodePrefix}${kodeSuffix}`.trim()
    const payload = {
      kodekiosk,
      datakiosk: formState.datakiosk.trim(),
      idparent: formContext.parentId,
      level: String(getResolvedLevel(formContext, parentItem, formContext.target)),
      status: formContext.target ? toStatusValue(formContext.target.status) : '1',
    }

    if (!kodeSuffix || !payload.datakiosk) {
      setSubmitError('Kode dan Data wajib diisi.')
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const targetId = toNumberOrNull(formContext.target?.idkios)
      if (targetId !== null) {
        await apiFetchJson<void>(joinUrl(apiBaseUrl, String(targetId)), {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetchJson<void>(apiBaseUrl, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      await loadData()
      closeForm()
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal menyimpan data.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const formParentItem =
    formContext
      ? items.find((item) => toNumberOrNull(item.idkios) === formContext.parentId) ?? null
      : null
  const formParentLabel = formContext ? toText(formParentItem?.datakiosk) : ''
  const formParentKode = normalizeKodePrefix(toText(formParentItem?.kodekiosk))
  const formTitle = formContext?.target ? 'Sub Menu - Edit' : 'Sub Menu - Tambah'

  return (
    <div className="space-y-6">
      <SectionCard
        title="Data Kiosk"
        subtitle={
          selectedSubmenu
            ? `Tabel Detail: ${toText(selectedSubmenu.datakiosk)}`
            : selectedRoot
              ? `Sub Menu: ${toText(selectedRoot.datakiosk)}`
              : 'Pilih menu utama terlebih dahulu'
        }
        isDarkMode={isDarkMode}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedRootId(null)
                setSelectedSubmenuId(null)
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded border ${
                selectedRootId === null
                  ? 'bg-blue-600 text-white border-blue-600'
                  : isDarkMode
                    ? 'border-slate-600 text-slate-300'
                    : 'border-gray-300 text-gray-600'
              }`}
            >
              Menu Utama
            </button>
            {selectedRootId !== null ? (
              <button
                type="button"
                onClick={() => setSelectedSubmenuId(null)}
                className={`px-3 py-1.5 text-xs font-semibold rounded border ${
                  selectedSubmenuId === null
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isDarkMode
                      ? 'border-slate-600 text-slate-300'
                      : 'border-gray-300 text-gray-600'
                }`}
              >
                Sub Menu
              </button>
            ) : null}
          </div>

          {isLoading ? (
            <div className={`text-sm ${isDarkMode ? 'text-slate-300' : 'text-gray-500'}`}>
              Memuat data kiosk...
            </div>
          ) : null}

          {loadError ? (
            <div className="text-sm font-semibold text-red-500">{loadError}</div>
          ) : null}

          {!isLoading && selectedRootId === null ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {rootItems.map((item) => (
                <button
                  key={toText(item.idkios)}
                  type="button"
                  onClick={() => {
                    const rootId = toNumberOrNull(item.idkios)
                    if (rootId === null) return
                    setSelectedRootId(rootId)
                    setSelectedSubmenuId(null)
                  }}
                  className="min-h-14 rounded-xl bg-[#04153b] text-white font-bold text-lg leading-tight px-4 py-3 hover:brightness-110 transition"
                >
                  {toText(item.datakiosk)}
                </button>
              ))}
            </div>
          ) : null}

          {!isLoading && selectedRootId !== null && selectedSubmenuId === null ? (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => openForm({ scope: 'submenu', parentId: selectedRootId })}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                >
                  <Plus size={16} /> Tambah Data
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {submenuItems.map((item) => {
                  const submenuId = toNumberOrNull(item.idkios)
                  return (
                    <div key={toText(item.idkios)} className="space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (submenuId === null) return
                          setSelectedSubmenuId(submenuId)
                        }}
                        className="w-full min-h-14 rounded-xl bg-[#04153b] text-white font-bold text-lg leading-tight px-4 py-3 hover:brightness-110 transition"
                      >
                        {toText(item.datakiosk)}
                      </button>
                      <div className="flex justify-end">
                        {submenuId !== null ? (
                          <button
                            type="button"
                            onClick={() =>
                              openForm({
                                scope: 'submenu',
                                parentId: selectedRootId,
                                target: item,
                              })
                            }
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 border ${
                              isDarkMode
                                ? 'bg-slate-700 text-slate-100 border-slate-500 hover:bg-slate-600'
                                : 'bg-white text-slate-700 border-gray-300 hover:bg-gray-100'
                            }`}
                            title="Edit sub menu"
                          >
                            <Edit size={14} /> Edit
                          </button>
                        ) : null}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}

          {!isLoading && selectedSubmenuId !== null ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center gap-2">
                <div className={`text-sm font-semibold ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                  {toText(selectedSubmenu?.datakiosk)}
                </div>
                <button
                  type="button"
                  onClick={() => openForm({ scope: 'detail', parentId: selectedSubmenuId })}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                >
                  <Plus size={16} /> Tambah Data
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead
                    className={`text-xs uppercase font-bold ${
                      isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'
                    } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
                  >
                    <tr>
                      {tableColumns.map((col) => (
                        <SortableHeader
                          key={col.key}
                          className={col.align === 'center' ? 'text-center' : ''}
                          label={col.label}
                          sortKey={col.key}
                          currentSort={sortConfig}
                          onSort={handleSort}
                        />
                      ))}
                      <th className="px-6 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
                    {currentRows.map((row) => (
                      <tr
                        key={String(row.id ?? `${row.kode}-${row.detail}`)}
                        className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                      >
                        <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                          {row.kode}
                        </td>
                        <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                          {row.detail}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              const target = items.find((item) => toNumberOrNull(item.idkios) === row.id)
                              if (!target) return
                              openForm({ scope: 'detail', parentId: selectedSubmenuId, target })
                            }}
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? 'text-amber-400 hover:text-amber-400/10'
                                : 'text-black-600 hover:bg-black-50'
                            }`}
                            title="Edit Data"
                          >
                            <Edit size={18} className="group-hover:scale-110 transition-transform" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                className={`px-2 py-3 border-t flex justify-between items-center ${
                  isDarkMode ? 'border-slate-700' : 'border-gray-100'
                }`}
              >
                <span className="text-xs text-gray-500 font-medium">
                  Menampilkan {currentRows.length > 0 ? indexOfFirstItem + 1 : 0} -{' '}
                  {indexOfFirstItem + currentRows.length} dari {sortedDetailRows.length} data
                </span>
                <div className="flex gap-2 items-center">
                  <select
                    value={itemsPerPage}
                    onChange={(event) => setItemsPerPage(Number(event.target.value))}
                    className={`border rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-white border-gray-300 text-gray-700'
                    }`}
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(Math.max(1, currentSafePage - 1))}
                    disabled={currentSafePage === 1}
                    className={`px-3 py-1 text-xs font-bold rounded border ${
                      isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
                    } disabled:opacity-50`}
                  >
                    Prev
                  </button>
                  <span className={`text-xs font-semibold ${isDarkMode ? 'text-slate-300' : 'text-gray-600'}`}>
                    {currentSafePage}/{totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(Math.min(totalPages, currentSafePage + 1))}
                    disabled={currentSafePage === totalPages}
                    className={`px-3 py-1 text-xs font-bold rounded border ${
                      isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
                    } disabled:opacity-50`}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </SectionCard>

      {formContext ? (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-5xl rounded-lg border shadow-xl overflow-hidden ${
              isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-300'
            }`}
          >
            <div
              className={`px-5 py-2 border-b font-bold text-center ${
                isDarkMode
                  ? 'border-slate-700 text-white bg-slate-700'
                  : 'border-[#91b4e8] text-[#12213d] bg-[#b8cff1]'
              }`}
            >
              {formTitle}
            </div>
            <form onSubmit={handleSubmit}>
              <div className={`border-b ${isDarkMode ? 'border-slate-700' : 'border-gray-300'}`}>
                <div className={`grid grid-cols-[120px_1fr] ${isDarkMode ? 'border-slate-700' : 'border-gray-300'} border-b`}>
                  <label
                    className={`px-3 py-2 text-xs ${
                      isDarkMode ? 'bg-slate-700 text-slate-100' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    Kode
                  </label>
                  <div className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={formParentKode || formState.kodePrefix}
                        readOnly
                        className={`w-28 px-2 py-1 rounded border text-sm ${
                          isDarkMode
                            ? 'bg-slate-700 border-slate-500 text-slate-200'
                            : 'bg-gray-100 border-gray-300 text-gray-700'
                        }`}
                      />
                      <input
                        type="text"
                        value={formState.kodeSuffix}
                        onChange={(event) =>
                          setFormState((prev) => ({ ...prev, kodeSuffix: event.target.value }))
                        }
                        className={`w-28 px-2 py-1 rounded border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                          isDarkMode
                            ? 'bg-slate-700 border-slate-500 text-white'
                            : 'bg-white border-gray-300 text-gray-800'
                        }`}
                        placeholder="01."
                      />
                    </div>
                  </div>
                </div>

                <div className={`grid grid-cols-[120px_1fr] ${isDarkMode ? 'border-slate-700' : 'border-gray-300'} border-b`}>
                  <label
                    className={`px-3 py-2 text-xs ${
                      isDarkMode ? 'bg-slate-700 text-slate-100' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    Menu Induk
                  </label>
                  <div className="px-3 py-2">
                    <input
                      type="text"
                      value={formParentLabel}
                      disabled
                      className={`w-full max-w-md px-2 py-1 rounded border text-sm ${
                        isDarkMode
                          ? 'bg-slate-700 border-slate-500 text-slate-200'
                          : 'bg-gray-100 border-gray-300 text-gray-700'
                      }`}
                    />
                  </div>
                </div>

                <div className={`grid grid-cols-[120px_1fr] ${isDarkMode ? 'border-slate-700' : 'border-gray-300'} border-b`}>
                  <label
                    className={`px-3 py-2 text-xs ${
                      isDarkMode ? 'bg-slate-700 text-slate-100' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    Data
                  </label>
                  <div className="px-3 py-2">
                    <textarea
                      value={formState.datakiosk}
                      onChange={(event) =>
                        setFormState((prev) => ({ ...prev, datakiosk: event.target.value }))
                      }
                      rows={3}
                      className={`w-full px-2 py-1 rounded border text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-y ${
                        isDarkMode
                          ? 'bg-slate-700 border-slate-500 text-white'
                          : 'bg-white border-gray-300 text-gray-800'
                      }`}
                      placeholder="Masukkan data sub menu"
                    />
                  </div>
                </div>

              </div>

              {submitError ? (
                <div className="px-4 pt-3 text-sm text-red-500 font-semibold">{submitError}</div>
              ) : null}

              <div className={`flex justify-between items-center px-4 py-3 border-t ${isDarkMode ? 'border-slate-700' : 'border-gray-300'}`}>
                <div />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-1.5 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-70"
                  >
                    <Save size={15} /> {isSubmitting ? 'Menyimpan...' : 'Simpan Data'}
                  </button>
                  <button
                    type="button"
                    onClick={closeForm}
                    className={`px-5 py-1.5 rounded-md font-bold text-xs border ${
                      isDarkMode
                        ? 'text-slate-200 border-slate-600 hover:bg-slate-700'
                        : 'text-gray-700 border-gray-400 hover:bg-gray-100'
                    }`}
                  >
                    Keluar
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
