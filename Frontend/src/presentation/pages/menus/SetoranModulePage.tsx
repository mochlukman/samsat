import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import { fetchMenuData } from '../../../data/services'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type ModuleColumn = {
  key: string
  label: string
  align?: 'center'
  font?: 'bold' | 'mono'
}

type ModuleConfig = {
  columns: ModuleColumn[]
  data: Array<Record<string, string | number>>
}

type SetoranModulePageProps = {
  title: string
  menuId: string
  subtitle?: string
}

const getCellAlignment = (column: ModuleColumn) =>
  column.align === 'center' ? 'text-center' : 'text-left'

const getCellFont = (column: ModuleColumn) => {
  if (column.font === 'bold') {
    return 'font-semibold'
  }
  if (column.font === 'mono') {
    return 'font-mono text-xs'
  }
  return ''
}

export const SetoranModulePage = ({
  title,
  menuId,
  subtitle = 'Ringkasan data setoran terbaru',
}: SetoranModulePageProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [searchQuery, setSearchQuery] = useState('')
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: '',
    direction: 'asc',
  })
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true

    setIsLoading(true)
    setErrorMessage(null)

    fetchMenuData<ModuleConfig>(menuId)
      .then((data) => {
        if (isMounted) {
          setModuleConfig(data)
          setIsLoading(false)
        }
      })
      .catch((error: Error) => {
        if (isMounted) {
          setErrorMessage(error.message)
          setModuleConfig(null)
          setIsLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [menuId])

  useEffect(() => {
    if (moduleConfig?.columns.length && !sortConfig.key) {
      setSortConfig({ key: moduleConfig.columns[0].key, direction: 'asc' })
    }
  }, [moduleConfig, sortConfig.key])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const filteredData = useMemo(() => {
    if (!moduleConfig) {
      return []
    }

    const sortedItems = [...moduleConfig.data]
    if (sortConfig.key) {
      const sortKey = sortConfig.key
      sortedItems.sort((a, b) => {
        const aValue = a[sortKey]
        const bValue = b[sortKey]
        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return sortConfig.direction === 'asc' ? aValue - bValue : bValue - aValue
        }
        const aString = String(aValue ?? '').toLowerCase()
        const bString = String(bValue ?? '').toLowerCase()
        if (aString < bString) return sortConfig.direction === 'asc' ? -1 : 1
        if (aString > bString) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
    }

    if (!searchQuery.trim()) {
      return sortedItems
    }

    const query = searchQuery.toLowerCase()
    return sortedItems.filter((item) =>
      Object.values(item).some((value) =>
        String(value).toLowerCase().includes(query),
      ),
    )
  }, [moduleConfig, searchQuery, sortConfig])

  return (
    <SectionCard
      title={title}
      subtitle={subtitle}
      isDarkMode={isDarkMode}
      action={
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Cari data setoran"
            className={`pl-9 pr-3 py-2 text-sm rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 transition-colors w-60 ${
              isDarkMode
                ? 'bg-slate-700 border-slate-600 text-white'
                : 'bg-white border-gray-200 text-gray-700'
            }`}
          />
        </div>
      }
    >
      {isLoading ? (
        <div className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-500'}`}>
          Memuat data setoran...
        </div>
      ) : errorMessage ? (
        <div className={`text-sm ${isDarkMode ? 'text-red-300' : 'text-red-600'}`}>
          {errorMessage}
        </div>
      ) : moduleConfig ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode
                  ? 'bg-slate-700 text-gray-300'
                  : 'bg-gray-50 text-gray-500'
              } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
            >
              <tr>
                {moduleConfig.columns.map((column) => (
                  <SortableHeader
                    key={column.key}
                    label={column.label}
                    sortKey={column.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                    className={getCellAlignment(column)}
                  />
                ))}
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                isDarkMode ? 'divide-slate-700' : 'divide-gray-100'
              }`}
            >
              {filteredData.length > 0 ? (
                filteredData.map((row, rowIndex) => (
                  <tr
                    key={`${menuId}-${rowIndex}`}
                    className={`hover:${
                      isDarkMode ? 'bg-slate-700' : 'bg-gray-50'
                    } transition-colors`}
                  >
                    {moduleConfig.columns.map((column) => (
                      <td
                        key={`${menuId}-${rowIndex}-${column.key}`}
                        className={`px-6 py-3 text-sm ${
                          isDarkMode ? 'text-gray-100' : 'text-gray-700'
                        } ${getCellAlignment(column)} ${getCellFont(column)}`}
                      >
                        {row[column.key] ?? '-'}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={moduleConfig.columns.length}
                    className={`px-6 py-6 text-sm text-center ${
                      isDarkMode ? 'text-gray-400' : 'text-gray-500'
                    }`}
                  >
                    Data tidak ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-500'}`}>
          Data setoran belum tersedia.
        </div>
      )}
    </SectionCard>
  )
}
