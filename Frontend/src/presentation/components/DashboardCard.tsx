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
}: DashboardCardProps) => (
  <div
    className={`section-card p-5 rounded-2xl border ${
      isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
    } relative overflow-hidden`}
  >
    <div className="flex justify-between items-start gap-2">
      <div>
        <h2
          className={`font-semibold text-sm xl:min-h-10 ${
            isDarkMode ? 'text-gray-400' : 'text-gray-500'
          }`}
        >
          {title}
        </h2>
        <p
          className={`text-2xl font-bold tracking-tight tabular-nums mt-3 ${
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
      <div aria-hidden="true" className="text-blue-700 [&_svg]:text-current">
        {icon}
      </div>
    </div>
  </div>
)
