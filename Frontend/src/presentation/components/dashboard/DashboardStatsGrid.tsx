import type { ReactNode } from 'react'
import { DashboardCard } from '../DashboardCard'

export type DashboardStatCard = {
  title: string
  value: string
  subtext: string
  color: string
  icon: ReactNode
}

export type DashboardStatsGridProps = {
  cards: DashboardStatCard[]
  isDarkMode: boolean
}

export const DashboardStatsGrid = ({
  cards,
  isDarkMode,
}: DashboardStatsGridProps) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card) => (
        <DashboardCard
          key={card.title}
          title={card.title}
          value={card.value}
          subtext={card.subtext}
          color={card.color}
          icon={card.icon}
          isDarkMode={isDarkMode}
        />
      ))}
    </div>
  )
}
