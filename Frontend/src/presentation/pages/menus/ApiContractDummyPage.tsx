import { useEffect, useMemo, useState } from 'react'
import { Download, Edit, Plus, Search, Trash2, X } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import { fetchMenuData, getApiContract } from '../../../data/services'
import { SectionCard, SortableHeader, StatusBadge } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type ContractColumn = {
  key: string
  label: string
  align?: 'center'
  font?: 'bold' | 'mono'
}

type ContractTableData = {
  columns: ContractColumn[]
  data: Array<Record<string, string | number>>
}

type ApiContractDummyPageProps = {
  title: string
  menuId: string
  subtitle?: string
}

const emptyTable: ContractTableData = {
  columns: [],
  data: [],
}

const resolveCellAlignment = (column: ContractColumn) =>
  column.align === 'center' ? 'text-center' : 'text-left'

const resolveCellFont = (column: ContractColumn) => {
  if (column.font === 'bold') return 'font-semibold'
  if (column.font === 'mono') return 'font-mono text-xs'
  return ''
}

const renderCellValue = (
  column: ContractColumn,
  value: string | number,
  isDarkMode: boolean,
) => {
  if (column.key.toLowerCase().includes('status') && typeof value === 'string') {
    return <StatusBadge status={value} isDarkMode={isDarkMode} />
  }

  return value
}

const getNextId = (rows: Array<Record<string, string | number>>) => {
  const ids = rows.map((row) => Number(row.id)).filter(Number.isFinite)
  return ids.length ? Math.max(...ids) + 1 : 1
}

export const ApiContractDummyPage = ({
  title,
  menuId,
  subtitle,
}: ApiContractDummyPageProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [table, setTable] = useState<ContractTableData>(emptyTable)
  const [rows, setRows] = useState<Array<Record<string, string | number>>>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'id',
    direction: 'asc',
  })
  const [editingRow, setEditingRow] = useState<Record<string, string | number> | null>(null)
  const [draft, setDraft] = useState<Record<string, string | number>>({})
  const [isFormOpen, setIsFormOpen] = useState(false)
  const contract = useMemo(() => getApiContract(menuId), [menuId])
  const canCreate = contract.supportsCreate
  const canUpdate = contract.supportsUpdate
  const canDelete = contract.supportsDelete
  const canExport = contract.supportsExport

  useEffect(() => {
    let isMounted = true

    fetchMenuData<ContractTableData>(menuId)
      .then((data) => {
        if (!isMounted) return
        setTable(data)
        setRows(data.data)
        setSortConfig({ key: data.columns[0]?.key ?? 'id', direction: 'asc' })
      })
      .catch(() => {
        if (!isMounted) return
        setTable(emptyTable)
        setRows([])
      })

    return () => {
      isMounted = false
    }
  }, [menuId])

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const sorted = [...rows].sort((a, b) => {
      const aValue = a[sortConfig.key]
      const bValue = b[sortConfig.key]
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortConfig.direction === 'asc' ? aValue - bValue : bValue - aValue
      }
      const compare = String(aValue ?? '').localeCompare(String(bValue ?? ''), 'id', {
        numeric: true,
      })
      return sortConfig.direction === 'asc' ? compare : -compare
    })

    if (!query) return sorted
    return sorted.filter((row) =>
      Object.values(row).some((value) => String(value).toLowerCase().includes(query)),
    )
  }, [rows, searchQuery, sortConfig])

  const handleSort = (key: string) => {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  const openCreateForm = () => {
    const initialDraft = Object.fromEntries(
      table.columns.map((column) => [column.key, column.key === 'id' ? getNextId(rows) : '']),
    ) as Record<string, string | number>
    setEditingRow(null)
    setDraft(initialDraft)
    setIsFormOpen(true)
  }

  const openEditForm = (row: Record<string, string | number>) => {
    setEditingRow(row)
    setDraft(row)
    setIsFormOpen(true)
  }

  const saveDraft = () => {
    if (editingRow) {
      setRows((current) =>
        current.map((row) => (row.id === editingRow.id ? { ...row, ...draft } : row)),
      )
    } else {
      setRows((current) => [...current, draft])
    }
    setIsFormOpen(false)
  }

  const removeRow = (row: Record<string, string | number>) => {
    setRows((current) => current.filter((item) => item.id !== row.id))
  }

  const hasRowActions = canUpdate || canDelete

  return (
    <div className="space-y-6">
      <SectionCard
        title={title}
        subtitle={subtitle}
        isDarkMode={isDarkMode}
        action={
          <div className="flex items-center gap-2">
            {canExport ? (
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-md bg-slate-700 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Download size={16} />
                Export
              </button>
            ) : null}
            {canCreate ? (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={16} />
                Tambah
              </button>
            ) : null}
          </div>
        }
      >
        <div className="relative max-w-sm">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            aria-label="Cari dalam daftar"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={`Cari ${title.toLowerCase()}...`}
            className={`w-full rounded-md border py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? 'border-slate-600 bg-slate-900 text-white'
                : 'border-gray-300 bg-white text-gray-700'
            }`}
          />
        </div>
      </SectionCard>

      <SectionCard title={title.startsWith('Daftar ') ? title : `Daftar ${title}`} noPadding isDarkMode={isDarkMode}>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`border-b text-xs font-bold uppercase ${
                isDarkMode ? 'border-slate-700 bg-slate-800' : 'border-gray-200 bg-gray-50'
              }`}
            >
              <tr>
                {table.columns.map((column) => (
                  <SortableHeader
                    key={column.key}
                    label={column.label}
                    sortKey={column.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                    className={resolveCellAlignment(column)}
                  />
                ))}
                {hasRowActions ? (
                  <th className="px-6 py-3 text-center text-xs font-bold uppercase text-gray-500">
                    Aksi
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {filteredRows.map((row) => (
                <tr
                  key={String(row.id)}
                  className={isDarkMode ? 'hover:bg-slate-800/70' : 'hover:bg-gray-50'}
                >
                  {table.columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-6 py-4 text-sm ${resolveCellAlignment(column)} ${resolveCellFont(
                        column,
                      )} ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
                    >
                      {renderCellValue(column, row[column.key] ?? '', isDarkMode)}
                    </td>
                  ))}
                  {hasRowActions ? (
                    <td className="px-6 py-4">
                      <div className="flex justify-center gap-2">
                        {canUpdate ? (
                          <button
                            type="button"
                            onClick={() => openEditForm(row)}
                            className={`rounded-md border p-2 ${
                              isDarkMode
                                ? 'border-slate-600 text-slate-200 hover:bg-slate-700'
                                : 'border-gray-200 text-gray-600 hover:bg-gray-100'
                            }`}
                            aria-label="Edit"
                          >
                            <Edit size={16} />
                          </button>
                        ) : null}
                        {canDelete ? (
                          <button
                            type="button"
                            onClick={() => removeRow(row)}
                            className="rounded-md border border-red-200 p-2 text-red-600 hover:bg-red-50"
                            aria-label="Hapus"
                          >
                            <Trash2 size={16} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {isFormOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
          <div
            className={`w-full max-w-2xl rounded-lg border shadow-xl ${
              isDarkMode ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-white'
            }`}
          >
            <div className={`flex items-center justify-between border-b px-6 py-4 ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
              <h3 className={`text-base font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                {editingRow ? `Edit ${title}` : `Tambah ${title}`}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className={isDarkMode ? 'text-slate-300' : 'text-gray-500'}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              {table.columns.map((column) => (
                <label key={column.key} className="space-y-1 text-sm">
                  <span className={isDarkMode ? 'text-slate-300' : 'text-gray-600'}>{column.label}</span>
                  <input
                    value={String(draft[column.key] ?? '')}
                    disabled={column.key === 'id'}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        [column.key]:
                          typeof current[column.key] === 'number'
                            ? Number(event.target.value)
                            : event.target.value,
                      }))
                    }
                    className={`w-full rounded-md border px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60 ${
                      isDarkMode
                        ? 'border-slate-600 bg-slate-800 text-white'
                        : 'border-gray-300 bg-white text-gray-700'
                    }`}
                  />
                </label>
              ))}
            </div>
            <div className={`flex justify-end gap-2 border-t px-6 py-4 ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className={`rounded-md border px-4 py-2 text-sm font-semibold ${
                  isDarkMode
                    ? 'border-slate-600 text-slate-200 hover:bg-slate-800'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={saveDraft}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
