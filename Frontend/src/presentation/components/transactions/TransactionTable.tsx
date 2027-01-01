import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { fetchMenuData } from '../../../data/services'
import { SectionCard, SortableHeader, StatusBadge } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type TransactionColumn = {
  key: string
  label: string
  align?: 'center'
  font?: 'bold' | 'mono'
}

type TransactionData = {
  columns: TransactionColumn[]
  data: Array<Record<string, string | number>>
}

type TransactionTableProps = {
  title: string
  menuId: string
}

const resolveCellAlignment = (column: TransactionColumn) =>
  column.align === 'center' ? 'text-center' : 'text-left'

const resolveCellFont = (column: TransactionColumn) => {
  if (column.font === 'bold') return 'font-semibold'
  if (column.font === 'mono') return 'font-mono'
  return ''
}

const renderCellValue = (
  column: TransactionColumn,
  value: string | number,
  isDarkMode: boolean,
) => {
  if (column.key.toLowerCase().includes('status') && typeof value === 'string') {
    return <StatusBadge status={value} isDarkMode={isDarkMode} />
  }

  return value
}

export const TransactionTable = ({ title, menuId }: TransactionTableProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [data, setData] = useState<TransactionData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'id',
    direction: 'asc',
  })

  useEffect(() => {
    let isMounted = true
    setError(null)

    fetchMenuData<TransactionData>(menuId)
      .then((response) => {
        if (isMounted) {
          setData(response)
        }
      })
      .catch((fetchError) => {
        if (isMounted) {
          setData(null)
          setError(
            fetchError instanceof Error ? fetchError.message : 'Gagal memuat data.',
          )
        }
      })

    return () => {
      isMounted = false
    }
  }, [menuId])

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const sortedData = (() => {
    if (!data) return []
    const items = [...data.data]
    if (!sortConfig.key) return items
    return items.sort((a, b) => {
      const valueA = a[sortConfig.key]
      const valueB = b[sortConfig.key]
      if (valueA === valueB) return 0
      if (valueA === undefined) return 1
      if (valueB === undefined) return -1
      const numericA = typeof valueA === 'number'
      const numericB = typeof valueB === 'number'
      if (numericA && numericB) {
        return sortConfig.direction === 'asc' ? valueA - valueB : valueB - valueA
      }
      return sortConfig.direction === 'asc'
        ? String(valueA).localeCompare(String(valueB))
        : String(valueB).localeCompare(String(valueA))
    })
  })()

  if (!data && !error) {
    return (
      <SectionCard
        title={title}
        subtitle="Data transaksi terbaru berdasarkan konfigurasi menu."
        isDarkMode={isDarkMode}
      >
        <p className="text-sm text-gray-500">Memuat data transaksi...</p>
      </SectionCard>
    )
  }

  const columns = data?.columns ?? []

  return (
    <SectionCard
      title={title}
      subtitle="Data transaksi terbaru berdasarkan konfigurasi menu."
      isDarkMode={isDarkMode}
      noPadding
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className={isDarkMode ? 'bg-slate-800' : 'bg-gray-50'}>
              {columns.map((column) => (
                <SortableHeader
                  key={column.key}
                  label={column.label}
                  sortKey={column.key}
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className={`text-xs ${
                    column.align === 'center' ? 'text-center' : 'text-left'
                  }`}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedData.length ? (
              sortedData.map((row, rowIndex) => (
                <tr
                  key={`${menuId}-${rowIndex}`}
                  className={`border-b ${
                    isDarkMode ? 'border-slate-700' : 'border-gray-200'
                  }`}
                >
                  {columns.map((column) => (
                    <td
                      key={`${menuId}-${rowIndex}-${column.key}`}
                      className={`px-6 py-4 text-sm ${resolveCellAlignment(
                        column,
                      )} ${resolveCellFont(column)}`}
                    >
                      {renderCellValue(
                        column,
                        row[column.key] ?? '-',
                        isDarkMode,
                      )}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length || 1}
                  className="px-6 py-6 text-sm text-center text-gray-500"
                >
                  {error ?? 'Belum ada data transaksi yang ditampilkan.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  )
}
