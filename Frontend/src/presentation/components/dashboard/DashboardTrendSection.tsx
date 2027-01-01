import type { ReactNode } from 'react'
import { SectionCard } from '../../../shared/ui'

export type DashboardTrendSectionProps = {
  title: string
  subtitle: string
  icon: ReactNode
  placeholderLabel: string
  isDarkMode: boolean
}

export const DashboardTrendSection = ({
  title,
  subtitle,
  icon,
  placeholderLabel,
  isDarkMode,
}: DashboardTrendSectionProps) => {
  return (
    <SectionCard title={title} subtitle={subtitle} isDarkMode={isDarkMode}>
      <div
        className={`h-64 flex items-center justify-center border-2 border-dashed rounded-lg ${
          isDarkMode ? 'border-slate-700 bg-slate-900' : 'border-gray-200 bg-gray-50'
        }`}
      >
        <div className="text-center text-gray-500">
          <div className="mx-auto mb-2 flex justify-center">{icon}</div>
          <p className="text-xs font-bold uppercase">{placeholderLabel}</p>
        </div>
      </div>
    </SectionCard>
  )
}
