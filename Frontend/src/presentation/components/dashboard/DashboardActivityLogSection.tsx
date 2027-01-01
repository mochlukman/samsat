import type { ReactNode } from 'react'
import { SectionCard } from '../../../shared/ui'

export type DashboardActivityLogItem = {
  id: string
  title: string
  timestamp: string
  location: string
  icon: ReactNode
}

export type DashboardActivityLogSectionProps = {
  title: string
  subtitle: string
  items: DashboardActivityLogItem[]
  isDarkMode: boolean
}

export const DashboardActivityLogSection = ({
  title,
  subtitle,
  items,
  isDarkMode,
}: DashboardActivityLogSectionProps) => {
  return (
    <SectionCard title={title} subtitle={subtitle} noPadding isDarkMode={isDarkMode}>
      <div className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
        {items.map((item) => (
          <div
            key={item.id}
            className="p-4 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
          >
            <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              {item.icon}
            </div>
            <div className="min-w-0 flex-1 text-left">
              <p
                className={`text-xs font-bold truncate ${
                  isDarkMode ? 'text-white' : 'text-gray-800'
                }`}
              >
                {item.title}
              </p>
              <p className="text-[10px] text-gray-500">
                {item.timestamp} • {item.location}
              </p>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}
