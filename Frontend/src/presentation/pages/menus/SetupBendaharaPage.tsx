import { Edit, Plus, Save, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { getStoredAuth } from '../../../Api/auth'
import { masterBendaharaApi, type BendaharaEmployee, type MasterBendaharaRead } from '../../../Api/masterbendahara'
import { masterBankApi, type MasterBank } from '../../../Api/masterbank'
import { masterUptApi, type MasterUptRead } from '../../../Api/masterupt'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type ModuleColumn = {
  key: string
  label: string
  align?: 'center'
}

const requireAuth = () => {
  const auth = getStoredAuth()
  if (!auth) throw new Error('Sesi login tidak tersedia. Silakan masuk kembali.')
  return auth
}

const loadAllPages = async <T,>(fetchPage: (page: number) => Promise<T[]>): Promise<T[]> => {
  const items: T[] = []
  for (let page = 1; ; page += 1) {
    const batch = await fetchPage(page)
    items.push(...batch)
    if (batch.length < 200) return items
  }
}

const title = 'Data Bendahara'
const columns: ModuleColumn[] = [
  { key: 'koord', label: 'Koord' },
  { key: 'upt', label: 'SKPD UPT' },
  { key: 'nama', label: 'Nama Bendahara' },
  { key: 'nip', label: 'NIP' },
  { key: 'status', label: 'Status', align: 'center' },
]

const buildFormState = (item?: MasterBendaharaRead) => ({
  idpegawai: String(item?.idpegawai ?? ''),
  idbank: String(item?.idbank ?? ''),
  norek: item?.norek ?? '',
  namarek: item?.namarek ?? '',
  koordinator: String(item?.koordinator ?? ''),
  status: String(item?.status ?? '1'),
})

const shortName = (upt?: MasterUptRead) => {
  const name = upt?.akroupt?.trim()
  return name && name !== '-' ? name : upt?.nmupt ?? ''
}

export const SetupBendaharaPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'koord',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('all')
  const [matchExact, setMatchExact] = useState(false)
  const [apiItems, setApiItems] = useState<MasterBendaharaRead[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [canEdit, setCanEdit] = useState(false)
  const [pegawaiList, setPegawaiList] = useState<BendaharaEmployee[]>([])
  const [bankList, setBankList] = useState<MasterBank[]>([])
  const [uptList, setUptList] = useState<MasterUptRead[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formState, setFormState] = useState(() => buildFormState())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const searchFieldOptions = [{ label: 'Semua', key: 'all' }, ...columns]

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const load = async () => {
      try {
        const auth = requireAuth()
        const [items, employees, units, banks] = await Promise.all([
          loadAllPages(page => masterBendaharaApi.list(auth, { page, limit: 200 }, { signal })),
          masterBendaharaApi.employeeLookup(auth, signal),
          loadAllPages(page => masterUptApi.list(auth, { page, limit: 200 }, { signal })),
          masterBankApi.list({ signal }),
        ])
        if (signal.aborted) return
        setApiItems(items)
        setCanEdit(employees.can_edit)
        setPegawaiList(employees.employees)
        setUptList(units)
        setBankList(banks.filter(bank => String(bank.status) === '1')
          .sort((a, b) => a.namabank.localeCompare(b.namabank)))
      } catch (error) {
        if (!signal.aborted) setLoadError(error instanceof Error ? error.message : 'Gagal memuat data.')
      } finally {
        if (!signal.aborted) setIsLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [])

  const units = useMemo(() => new Map(uptList.map(u => [u.idupt, u])), [uptList])
  const employees = useMemo(() => new Map(pegawaiList.map(p => [p.idpegawai, p])), [pegawaiList])
  const dataList = useMemo(() => {
    const records = new Map(apiItems.map(item => [item.idbend, item]))
    return apiItems.map((item): Record<string, string | number> => {
      const employee = employees.get(Number(item.idpegawai))
      const coordinator = records.get(Number(item.koordinator))
      const supervisor = employees.get(Number(coordinator?.idpegawai))
      return {
        id: item.idbend,
        koord: shortName(units.get(Number(supervisor?.idupt))),
        upt: units.get(Number(employee?.idupt))?.nmupt ?? '',
        nama: employee?.nama ?? `Pegawai #${item.idpegawai}`,
        nip: employee?.nip ?? '',
        status: String(item.status) === '1' ? 'Aktif' : 'Non Aktif',
      }
    }).sort((a, b) => String(a.upt).localeCompare(String(b.upt)) ||
      String(a.nama).localeCompare(String(b.nama)))
  }, [apiItems, employees, units])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const filteredData = useMemo(() => {
    const sortedItems = [...dataList]
    if (sortConfig.key) {
      sortedItems.sort((a, b) => {
        const sortKey = sortConfig.key
        const left = a[sortKey]
        const right = b[sortKey]
        if (left === right) return 0
        if (left === undefined) return 1
        if (right === undefined) return -1
        return left < right
          ? sortConfig.direction === 'asc'
            ? -1
            : 1
          : sortConfig.direction === 'asc'
            ? 1
            : -1
      })
    }

    const query = searchQuery.trim().toLowerCase()
    if (!query) {
      return sortedItems
    }

    return sortedItems.filter((item) => {
      if (searchField !== 'all') {
        const fieldValue = item[searchField]
        if (fieldValue === undefined || fieldValue === null) {
          return false
        }
        const text = String(fieldValue).toLowerCase()
        return matchExact ? text === query : text.includes(query)
      }

      return columns.some(({ key }) => {
        const value = item[key]
        const text = String(value).toLowerCase()
        return matchExact ? text === query : text.includes(query)
      })
    })
  }, [dataList, sortConfig, searchQuery, searchField, matchExact])

  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem)
  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage))

  const visiblePages = useMemo(() => {
    const maxVisible = 3
    if (totalPages <= maxVisible) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1)
    }
    const start = Math.min(
      Math.max(1, currentPage - 1),
      totalPages - (maxVisible - 1),
    )
    return Array.from({ length: maxVisible }, (_, idx) => start + idx)
  }, [currentPage, totalPages])

  const subtitleContent = `Kelola ${title} dan statusnya`
  const isEditing = editingId !== null

  const handleAdd = () => {
    setEditingId(null)
    setFormState(buildFormState())
    setSubmitError(null)
    setViewMode('form')
  }

  const handleEdit = (rowId: string) => {
    const numericId = Number(rowId)
    const item = apiItems.find((entry) => entry.idbend === numericId)
    setEditingId(Number.isNaN(numericId) ? null : numericId)
    setFormState(buildFormState(item))
    setSubmitError(null)
    setViewMode('form')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const auth = requireAuth()
      const account = {
        idbank: Number(formState.idbank),
        norek: formState.norek.trim(),
        namarek: formState.namarek.trim(),
      }
      if (editingId !== null) {
        const original = apiItems.find(item => item.idbend === editingId)
        const coordinatorChanged = String(original?.koordinator ?? '') !== formState.koordinator
        const saved = await masterBendaharaApi.update(auth, editingId, {
          ...account,
          status: formState.status,
          ...(coordinatorChanged && { koordinator: formState.koordinator ? Number(formState.koordinator) : null }),
        })
        setApiItems(items => items.map(item => item.idbend === editingId ? saved : item))
        setViewMode('list')
      } else {
        const idpegawai = Number(formState.idpegawai)
        const saved = await masterBendaharaApi.create(auth, {
          ...account, idpegawai, jnsbend: '1', status: '1',
        })
        setApiItems(items => [...items, saved])
        setEditingId(saved.idbend)
        setFormState(buildFormState(saved))
      }
      setCurrentPage(1)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Gagal menyimpan data.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (viewMode === 'form') {
    const assigned = new Set(apiItems.map(item => item.idpegawai))
    const eligible = pegawaiList.filter(p => isEditing
      ? String(p.idpegawai) === formState.idpegawai
      : String(p.status) === '1' && units.get(Number(p.idupt))?.status === '1' &&
        !assigned.has(p.idpegawai))
      .sort((a, b) => (a.nama ?? '').localeCompare(b.nama ?? ''))
    const coordinators = [...dataList].sort((a, b) => String(a.nama).localeCompare(String(b.nama)))
    const fieldClass = `mt-1 w-full rounded-md border p-3 text-sm disabled:opacity-70 ${
      isDarkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-gray-300 text-gray-900'
    }`
    const bind = (key: keyof typeof formState) => ({
      className: fieldClass,
      value: formState[key],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const value = event.target.value
        setFormState(prev => ({ ...prev, [key]: value }))
      },
    })
    return (
      <div className="space-y-6">
        <SectionCard
          title={`${isEditing ? 'Edit' : 'Tambah'} ${title}`}
          subtitle={isEditing ? 'Perbarui data yang dipilih' : 'Formulir entri data baru'}
          isDarkMode={isDarkMode}
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            <fieldset disabled={isSubmitting} className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm font-semibold">
              <label>Bendahara *
                <select {...bind('idpegawai')} required disabled={isEditing}>
                  <option value="">Pilih bendahara</option>
                  {isEditing && !eligible.length && <option value={formState.idpegawai}>Pegawai #{formState.idpegawai}</option>}
                  {eligible.map(p => {
                    const unit = shortName(units.get(Number(p.idupt)))
                    return <option key={p.idpegawai} value={p.idpegawai}>{p.nama}{unit && ` (${unit})`}</option>
                  })}
                </select>
              </label>
              <label>Bank *
                <select {...bind('idbank')} required>
                  <option value="">Pilih bank</option>
                  {bankList.map(bank => (
                    <option key={bank.idbank} value={bank.idbank}>
                      {[bank.namabank, bank.cabangbank].filter(Boolean).join(' - ')}
                    </option>
                  ))}
                </select>
              </label>
              <label>No. Rekening
                <input {...bind('norek')} maxLength={50} />
              </label>
              <label>Nama Rekening
                <input {...bind('namarek')} maxLength={50} />
              </label>
              {isEditing && (
                <>
                  <label>Koordinator
                    <select {...bind('koordinator')}>
                      <option value="">Tanpa koordinator</option>
                      {formState.koordinator && !coordinators.some(c => String(c.id) === formState.koordinator) &&
                        <option value={formState.koordinator}>Bendahara #{formState.koordinator} (tidak tersedia)</option>}
                      {coordinators.map(c => <option key={c.id} value={c.id}>{c.nama} ({c.upt})</option>)}
                    </select>
                  </label>
                  <label>Status
                    <select {...bind('status')}>
                      <option value="1">Aktif</option>
                      <option value="0">Non Aktif</option>
                    </select>
                  </label>
                </>
              )}
            </fieldset>
            {submitError ? (
              <div className="text-sm text-red-500 font-semibold">{submitError}</div>
            ) : null}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-slate-700">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => { setSubmitError(null); setViewMode('list') }}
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
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <select
            aria-label="Kolom pencarian"
            value={searchField}
            onChange={(event) => { setSearchField(event.target.value); setCurrentPage(1) }}
            className={`search-param-select px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? 'bg-slate-900 border-slate-600 text-white'
                : 'bg-gray-50 border-gray-300 text-gray-700'
            }`}
          >
            {searchFieldOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="relative w-full sm:w-64">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              type="text"
              aria-label={`Cari ${title}`}
              placeholder={`Cari ${title}...`}
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value)
                setCurrentPage(1)
              }}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-600 text-white'
                  : 'bg-gray-50 border-gray-300'
              }`}
            />
          </div>
          <label
            className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
              isDarkMode ? 'text-slate-300' : 'text-gray-500'
            }`}
          >
            <input
              type="checkbox"
              checked={matchExact}
              onChange={(event) => { setMatchExact(event.target.checked); setCurrentPage(1) }}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            Match
          </label>
        </div>
        {canEdit && <button
          disabled={isLoading || !!loadError}
          onClick={handleAdd}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <Plus size={16} /> Tambah Data
        </button>}
      </div>

      {loadError ? <p role="alert" className="text-sm text-red-500">Gagal memuat data bendahara: {loadError}</p> : null}
      {submitError ? <p role="alert" className="text-sm text-red-500">{submitError}</p> : null}

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={subtitleContent}
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div
            className={`flex items-center gap-2 text-xs font-bold ${
              isDarkMode ? 'text-gray-400' : 'text-gray-500'
            }`}
          >
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah baris per halaman"
              value={itemsPerPage}
              onChange={(event) => {
                setItemsPerPage(Number(event.target.value))
                setCurrentPage(1)
              }}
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
            <span>entri</span>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'
              } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
            >
              <tr>
                {columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    className={col.align === 'center' ? 'text-center' : ''}
                    label={col.label}
                    sortKey={col.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                  />
                ))}
                {canEdit && <th className="px-6 py-3 text-right">Edit</th>}
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {currentItems.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + Number(canEdit)} className="px-6 py-4 text-center text-sm text-gray-500">
                    {isLoading ? 'Memuat data bendahara...' : loadError ? 'Data gagal dimuat.' : 'Tidak ada data bendahara.'}
                  </td>
                </tr>
              ) : null}
              {currentItems.map((item) => {
                const rowId = String(item.id ?? '')
                return (
                  <tr
                    key={rowId}
                    className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-6 py-4 ${
                          col.align === 'center' ? 'text-center' : ''
                        } text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}
                      >
                        {col.key === 'status' ? (
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                              String(item.status).toLowerCase() === 'aktif'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-orange-100 text-orange-700'
                            }`}
                          >
                            {String(item.status)}
                          </span>
                        ) : (
                          String(item[col.key] ?? '')
                        )}
                      </td>
                    ))}
                    {canEdit && <td className="px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-1">
                        <button
                          onClick={() => handleEdit(rowId)}
                          disabled={!rowId || isSubmitting}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? 'text-amber-400 hover:bg-amber-400/10'
                              : 'text-black-600 hover:bg-black-50'
                          } disabled:opacity-60`}
                          title="Edit Data"
                        >
                          <Edit size={18} className="group-hover:scale-110 transition-transform" />
                        </button>
                      </div>
                    </td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex justify-between items-center ${
            isDarkMode ? 'border-slate-700' : 'border-gray-100'
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} -{' '}
            {Math.min(indexOfLastItem, filteredData.length)} dari {filteredData.length} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
              } disabled:opacity-50`}
            >
              Sebelumnya
            </button>
            {visiblePages.map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === currentPage
                    ? 'bg-blue-600 text-white border-blue-600'
                    : isDarkMode
                      ? 'border-slate-600 text-gray-300'
                      : 'border-gray-300 text-gray-600'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'
              } disabled:opacity-50`}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  )
}
