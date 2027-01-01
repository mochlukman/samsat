import { useOutletContext } from 'react-router-dom'
import { CreditCard, Database, Layers, PieChart, Truck } from 'lucide-react'
import type { MainLayoutOutletContext } from '../layouts/MainLayout'
import {
  DashboardActivityLogSection,
  DashboardStatsGrid,
  DashboardTrendSection,
} from '../components'

export const DashboardPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()

  const statCards = [
    {
      title: 'Realisasi APBD Maluku Utara',
      value: 'Rp 12.4 T',
      subtext: 'Target: 14 T (88%)',
      color: 'border-red-600',
      icon: <Database size={24} />,
    },
    {
      title: 'Setoran PKB',
      value: 'Rp 1.2 T',
      subtext: 'Desember 2025',
      color: 'border-yellow-500',
      icon: <PieChart size={24} />,
    },
    {
      title: 'Kendaraan Terdaftar',
      value: '18.2M',
      subtext: '38 Kab/Kota',
      color: 'border-green-600',
      icon: <Truck size={24} />,
    },
    {
      title: 'Volume Transaksi',
      value: '24.1K',
      subtext: 'Hari ini',
      color: 'border-blue-600',
      icon: <Layers size={24} />,
    },
  ]

  const activityLogItems = [1, 2, 3, 4, 5].map((item) => ({
    id: `log-${item}`,
    title: `PKB L-234${item}-AB`,
    timestamp: `14:0${item}`,
    location: 'UPT Surabaya',
    icon: <CreditCard size={16} />,
  }))

  return (
    <div className="space-y-6">
      <DashboardStatsGrid cards={statCards} isDarkMode={isDarkMode} />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <DashboardTrendSection
            title="Tren Aktivitas Sistem"
            subtitle="Grafik realisasi pendapatan harian"
            placeholderLabel="Grafik Simulasi"
            icon={<PieChart size={48} />}
            isDarkMode={isDarkMode}
          />
        </div>
        <div>
          <DashboardActivityLogSection
            title="Log Aktivitas"
            subtitle="Transaksi terakhir"
            items={activityLogItems}
            isDarkMode={isDarkMode}
          />
        </div>
      </div>
    </div>
  )
}
