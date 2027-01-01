import type { ReactNode } from 'react'

type DashboardCardProps = {
  title: string
  value: string
  subtext: string
  icon: ReactNode
  isDarkMode: boolean
  color?: string
}

export const DashboardCard = ({
  title,
  value,
  subtext,
  icon,
  isDarkMode,
  color = 'border-blue-500',
}: DashboardCardProps) => (
  <div
    className={`p-6 rounded-lg shadow-sm border-l-4 ${color} ${
      isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
    } relative overflow-hidden`}
  >
    <div className="flex justify-between items-start">
      <div>
        <h3
          className={`font-bold text-xs uppercase tracking-wider ${
            isDarkMode ? 'text-gray-400' : 'text-gray-500'
          }`}
        >
          {title}
        </h3>
        <p
          className={`text-2xl font-bold mt-2 ${
            isDarkMode ? 'text-white' : 'text-gray-800'
          }`}
        >
          {value}
        </p>
        <p
          className={`text-xs mt-1 ${
            isDarkMode ? 'text-gray-500' : 'text-gray-400'
          }`}
        >
          {subtext}
        </p>
      </div>
      <div
        className={`p-3 rounded-full ${
          isDarkMode ? 'bg-slate-700/50' : 'bg-gray-100'
        }`}
      >
        {icon}
      </div>
    </div>
  </div>
)
