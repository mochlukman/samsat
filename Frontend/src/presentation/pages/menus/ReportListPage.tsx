import { useEffect, useMemo, useState } from 'react'
import { Filter, Search } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import { fetchMenuData } from '../../../data/services'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type ReportColumn = {
  key: string
  label: string
  align?: 'center'
  font?: 'bold' | 'mono'
}

type ReportConfig = {
  columns: ReportColumn[]
  data: Array<Record<string, string | number>>
}

type ReportListPageProps = {
  title: string
  menuId: string
}

const emptyConfig: ReportConfig = {
  columns: [],
  data: [],
}

export const ReportListPage = ({ title, menuId }: ReportListPageProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'id',
    direction: 'asc',
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [reportConfig, setReportConfig] = useState<ReportConfig>(emptyConfig)

  useEffect(() => {
    let isMounted = true

    setReportConfig(emptyConfig)

    fetchMenuData<ReportConfig>(menuId)
      .then((data) => {
        if (isMounted) {
          setReportConfig(data)
        }
      })
      .catch(() => {
        if (isMounted) {
          setReportConfig(emptyConfig)
        }
      })

    return () => {
      isMounted = false
    }
  }, [menuId])

  const [dataList, setDataList] = useState(reportConfig.data)

  useEffect(() => {
    setDataList(reportConfig.data)
    setCurrentPage(1)
  }, [reportConfig.data])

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
      sortedItems.sort((firstItem, secondItem) => {
        const firstValue = String(firstItem[sortConfig.key] ?? '')
        const secondValue = String(secondItem[sortConfig.key] ?? '')
        const comparison = firstValue.localeCompare(secondValue, 'id', {
          numeric: true,
        })
        return sortConfig.direction === 'asc' ? comparison : -comparison
      })
    }
    return sortedItems.filter((item) =>
      Object.values(item).some((value) =>
        String(value).toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    )
  }, [dataList, sortConfig, searchQuery])

  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem)
  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage))

  return (
    <div className="space-y-6">
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              type="text"
              placeholder={`Cari data ${title}...`}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-600 text-white'
                  : 'bg-gray-50 border-gray-300'
              }`}
            />
          </div>
          <button
            className={`p-2 border rounded-md ${
              isDarkMode ? 'border-slate-600' : 'border-gray-300'
            }`}
          >
            <Filter size={18} />
          </button>
        </div>
      </div>

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={`Ringkasan laporan ${title.toLowerCase()}`}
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
                isDarkMode
                  ? 'bg-slate-700 text-gray-300'
                  : 'bg-gray-50 text-gray-500'
              } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
            >
              <tr>
                {reportConfig.columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    className={col.align === 'center' ? 'text-center' : ''}
                    label={col.label}
                    sortKey={col.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                  />
                ))}
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                isDarkMode ? 'divide-slate-700' : 'divide-gray-100'
              }`}
            >
              {currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(reportConfig.columns.length, 1)}
                    className={`px-6 py-6 text-center text-sm ${
                      isDarkMode ? 'text-gray-400' : 'text-gray-500'
                    }`}
                  >
                    Tidak ada data laporan yang tersedia.
                  </td>
                </tr>
              ) : (
                currentItems.map((item, idx) => (
                  <tr
                    key={Number(item.id) ?? idx}
                    className={`hover:${
                      isDarkMode ? 'bg-slate-700' : 'bg-gray-50'
                    } transition-colors`}
                  >
                    {reportConfig.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-6 py-4 ${
                          col.align === 'center' ? 'text-center' : ''
                        } text-xs ${
                          isDarkMode ? 'text-gray-300' : 'text-gray-600'
                        }`}
                      >
                        {col.key === 'id' ? (
                          indexOfFirstItem + idx + 1
                        ) : col.key === 'status' ? (
                          <span
                            className={`px-2 py-1 rounded-full font-bold ${
                              item.status === 'Aktif'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-orange-100 text-orange-700'
                            }`}
                          >
                            {String(item.status)}
                          </span>
                        ) : (
                          <span
                            className={
                              col.font === 'bold'
                                ? 'font-bold text-gray-800 dark:text-white'
                                : col.font === 'mono'
                                  ? 'font-mono text-blue-600'
                                  : ''
                            }
                          >
                            {String(item[col.key])}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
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
            {Math.min(indexOfLastItem, filteredData.length)} dari {filteredData.length}{' '}
            data
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? 'border-slate-600 text-gray-400'
                  : 'border-gray-300 text-gray-600'
              } disabled:opacity-50`}
            >
              Sebelumnya
            </button>
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? 'border-slate-600 text-gray-400'
                  : 'border-gray-300 text-gray-600'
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
