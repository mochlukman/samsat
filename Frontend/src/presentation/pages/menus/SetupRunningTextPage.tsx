import { Edit, Save, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { apiV1Url } from '../../../Api/api'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type MasterTeksItem = {
  idteks?: number | string
  datateks?: string
  status?: string | number | boolean | null
}

type PagedResponse<T> = {
  total?: number
  items?: T[]
}

type FormState = {
  idteks: string
  datateks: string
}

const title = 'Running Text'
const apiBaseUrl = `${apiV1Url('masterteks')}/`

const extractItems = <T,>(payload: unknown): T[] => {
  if (Array.isArray(payload)) return payload as T[]
  if (typeof payload === 'object' && payload !== null && Array.isArray((payload as PagedResponse<T>).items)) {
    return (payload as PagedResponse<T>).items ?? []
  }
  return []
}

const buildFormState = (item?: MasterTeksItem | null): FormState => ({
  idteks: item?.idteks === undefined || item?.idteks === null ? '' : String(item.idteks),
  datateks: item?.datateks ?? '',
})

const sortByIdteks = (items: MasterTeksItem[]) => {
  return [...items].sort((a, b) => {
    const leftRaw = a.idteks === undefined || a.idteks === null ? '' : String(a.idteks)
    const rightRaw = b.idteks === undefined || b.idteks === null ? '' : String(b.idteks)
    const leftNum = Number(leftRaw)
    const rightNum = Number(rightRaw)
    const bothNumeric = !Number.isNaN(leftNum) && !Number.isNaN(rightNum)
    if (bothNumeric) return leftNum - rightNum
    return leftRaw.localeCompare(rightRaw)
  })
}

export const SetupRunningTextPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'urut',
    direction: 'asc',
  })
  const [apiItems, setApiItems] = useState<MasterTeksItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingStatus, setEditingStatus] = useState<MasterTeksItem['status']>(null)
  const [formState, setFormState] = useState<FormState>(() => buildFormState())
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const sortedItems = useMemo(() => {
    const base = sortByIdteks(apiItems).map((item) => ({
      id: String(item.idteks ?? ''),
      urut: String(item.idteks ?? ''),
      teks: item.datateks ?? '',
      raw: item,
    }))
    if (!sortConfig.key) return base
    const sorted = [...base]
    sorted.sort((a, b) => {
      const key = sortConfig.key as 'urut' | 'teks'
      if (key === 'urut') {
        const leftNum = Number(a.urut)
        const rightNum = Number(b.urut)
        if (!Number.isNaN(leftNum) && !Number.isNaN(rightNum)) {
          if (leftNum === rightNum) return 0
          return leftNum < rightNum
            ? sortConfig.direction === 'asc'
              ? -1
              : 1
            : sortConfig.direction === 'asc'
              ? 1
              : -1
        }
      }

      const left = a[key]
      const right = b[key]
      if (left === right) return 0
      return left < right
        ? sortConfig.direction === 'asc'
          ? -1
          : 1
        : sortConfig.direction === 'asc'
          ? 1
          : -1
    })
    return sorted
  }, [apiItems, sortConfig])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const loadData = async () => {
    setIsLoading(true)
    setSubmitError(null)
    try {
      const payload = await apiFetchJson<PagedResponse<MasterTeksItem> | MasterTeksItem[]>(apiBaseUrl)
      setApiItems(sortByIdteks(extractItems<MasterTeksItem>(payload)))
    } catch (error) {
      setApiItems([])
      setSubmitError(error instanceof Error ? error.message : 'Gagal memuat data running text.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  const handleEdit = (item: MasterTeksItem) => {
    const rowId = item.idteks === undefined || item.idteks === null ? '' : String(item.idteks)
    if (!rowId) return
    setEditingId(rowId)
    setEditingStatus(item.status ?? null)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingId) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const payload: Record<string, unknown> = {
        datateks: formState.datateks,
      }
      if (editingStatus !== undefined) {
        payload.status = editingStatus
      }
      await apiFetchJson<void>(joinUrl(apiBaseUrl, editingId), {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      await loadData()
      setViewMode('list')
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal menyimpan data running text.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (viewMode === 'form') {
    return (
      <div className="space-y-6">
        <SectionCard
          title={`Input Data ${title}`}
          subtitle="Perbarui data yang dipilih"
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Urut</label>
                <input
                  type="text"
                  value={formState.idteks}
                  readOnly
                  className={`w-full p-2.5 rounded-lg border outline-none ${
                    isDarkMode
                      ? 'bg-slate-700 border-slate-600 text-slate-300'
                      : 'bg-gray-100 border-gray-300 text-gray-600'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Teks</label>
                <div className="relative">
                  <textarea
                    maxLength={200}
                    value={formState.datateks}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, datateks: event.target.value }))
                    }
                    rows={3}
                    className={`w-full p-2.5 pr-10 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-white border-gray-300'
                    }`}
                    placeholder="Masukkan teks running text"
                  />
                  <button
                    type="button"
                    onClick={() => setFormState((prev) => ({ ...prev, datateks: '' }))}
                    className="absolute top-2 right-2 p-1 text-red-600 hover:text-red-700"
                    title="Hapus isi teks"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            </div>

            {submitError ? <div className="text-sm text-red-500 font-semibold">{submitError}</div> : null}

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className="px-4 py-2 font-bold text-gray-500 hover:bg-gray-100 rounded-md transition-colors"
              >
                Batalkan
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2 bg-blue-600 text-white rounded-md font-bold hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-70"
              >
                <Save size={16} /> {isSubmitting ? 'Menyimpan...' : 'Simpan Data'}
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {submitError ? <div className="text-sm text-red-500 font-semibold">{submitError}</div> : null}

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={`Manajemen data ${title} aktif`}
        isDarkMode={isDarkMode}
        noPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'
              } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
            >
              <tr>
                <SortableHeader
                  label="Urut"
                  sortKey="urut"
                  currentSort={sortConfig}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Teks"
                  sortKey="teks"
                  currentSort={sortConfig}
                  onSort={handleSort}
                />
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {sortedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className={`px-6 py-8 text-center text-sm ${
                      isDarkMode ? 'text-slate-400' : 'text-gray-500'
                    }`}
                  >
                    {isLoading ? 'Memuat data...' : 'Belum ada data running text.'}
                  </td>
                </tr>
              ) : (
                sortedItems.map((item, idx) => {
                  const rowId = item.id
                  return (
                    <tr
                      key={rowId || `row-${idx}`}
                      className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                    >
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                        {rowId}
                      </td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                        {item.teks}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleEdit(item.raw)}
                          disabled={!rowId}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? 'text-amber-400 hover:text-amber-400/10'
                              : 'text-black-600 hover:bg-black-50'
                          } disabled:opacity-60`}
                          title="Edit Data"
                        >
                          <Edit size={18} className="group-hover:scale-110 transition-transform" />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  )
}
