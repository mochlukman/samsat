import { Edit, Filter, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { SectionCard, SortableHeader } from '../../../shared/ui'
import type { SortConfig } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

// Struktur Kolom untuk Manajemen User
type ModuleColumn = {
  key: string
  label: string
  align?: 'center' | 'left' | 'right'
  font?: 'bold' | 'mono'
}

const title = 'Manajemen User'

export const SetupManajemenUser = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const navigate = useNavigate()

  // State untuk Table Control
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: 'username',
    direction: 'asc',
  })
  const [currentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(5)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchField, setSearchField] = useState('all')

  // Definisi Kolom
  const columns: ModuleColumn[] = [
    { key: 'username', label: 'Username', font: 'bold' },
    { key: 'nama_lengkap', label: 'Nama Lengkap' },
    { key: 'role', label: 'Role / Akses', align: 'center' },
    { key: 'email', label: 'Email' },
    { key: 'status', label: 'Status', align: 'center' },
    { key: 'terakhir_login', label: 'Terakhir Login' },
  ]

  // Data Dummy Statis untuk Preview Tampilan
  const [dataList] = useState([
    { id: 1, username: 'admin_utama', nama_lengkap: 'Administrator System', role: 'Super Admin', email: 'admin@mail.com', status: 'Aktif', terakhir_login: '2023-10-27 08:00' },
    { id: 2, username: 'operator_01', nama_lengkap: 'Budi Santoso', role: 'Operator', email: 'budi@mail.com', status: 'Aktif', terakhir_login: '2023-10-26 14:20' },
    { id: 3, username: 'user_test', nama_lengkap: 'User Testing', role: 'Viewer', email: 'test@mail.com', status: 'Non-Aktif', terakhir_login: '-' },
  ])

  const searchFieldOptions = [
    { label: 'Semua', key: 'all' },
    { label: 'Username', key: 'username' },
    { label: 'Nama Lengkap', key: 'nama_lengkap' },
    { label: 'Role', key: 'role' },
    { label: 'Email', key: 'email' },
  ]

  const handleSort = (key: string) => {
    let direction: SortConfig['direction'] = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  // Logic Filtering Sederhana
  const filteredData = useMemo(() => {
    return dataList.filter((item) => {
      const query = searchQuery.toLowerCase()
      if (!query) return true
      if (searchField !== 'all') {
        return String(item[searchField as keyof typeof item]).toLowerCase().includes(query)
      }
      return Object.values(item).some((val) => String(val).toLowerCase().includes(query))
    })
  }, [dataList, searchQuery, searchField])

  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem)

  return (
    <div className="space-y-6">
      {/* Action Bar: Search & Add Button */}
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <select
            value={searchField}
            onChange={(e) => setSearchField(e.target.value)}
            className={`px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300 text-gray-700'
            }`}
          >
            {searchFieldOptions.map((opt) => (
              <option key={opt.key} value={opt.key}>{opt.label}</option>
            ))}
          </select>
          
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder={`Cari user...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300'
              }`}
            />
          </div>
          
          <button className={`p-2 border rounded-md ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
            <Filter size={18} />
          </button>
        </div>

        <button
          onClick={() => navigate('tambah')}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <Plus size={16} /> Tambah User
        </button>
      </div>

      {/* Table Section */}
      <SectionCard
        title={`Daftar ${title}`}
        subtitle="Manajemen hak akses dan akun pengguna sistem"
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div className={`flex items-center gap-2 text-xs font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            <span>Tampilkan</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              className={`border rounded p-1 text-xs outline-none ${
                isDarkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-gray-300'
              }`}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
            </select>
            <span>entri</span>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className={`text-xs uppercase font-bold ${
              isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'
            } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}>
              <tr>
                {columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    label={col.label}
                    sortKey={col.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                    className={col.align === 'center' ? 'text-center' : ''}
                  />
                ))}
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
              {currentItems.map((user) => (
                <tr key={user.id} className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}>
                  {columns.map((col) => (
                    <td key={col.key} className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'} ${col.align === 'center' ? 'text-center' : ''}`}>
                      <span className={
                        col.key === 'status' && user.status === 'Aktif' ? 'text-green-500 font-bold' : 
                        col.key === 'status' ? 'text-red-500 font-bold' : 
                        col.font === 'bold' ? 'font-bold text-gray-800 dark:text-white' : ''
                      }>
                        {user[col.key as keyof typeof user]}
                      </span>
                    </td>
                  ))}
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button className="p-1.5 hover:bg-blue-50 rounded text-blue-600" title="Edit User">
                        <Edit size={16} />
                      </button>
                      <button className="p-1.5 hover:bg-red-50 rounded text-red-600" title="Hapus User">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Simple */}
        <div className={`px-6 py-4 border-t flex justify-between items-center ${isDarkMode ? 'border-slate-700' : 'border-gray-100'}`}>
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length} dari {filteredData.length} data user
          </span>
          <div className="flex gap-1">
            <button className={`px-3 py-1 text-xs font-bold rounded border ${isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'}`}>
              Sebelumnya
            </button>
            <button className="px-3 py-1 text-xs font-bold rounded border bg-blue-600 text-white border-blue-600">
              1
            </button>
            <button className={`px-3 py-1 text-xs font-bold rounded border ${isDarkMode ? 'border-slate-600 text-gray-400' : 'border-gray-300 text-gray-600'}`}>
              Berikutnya
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  )
}
