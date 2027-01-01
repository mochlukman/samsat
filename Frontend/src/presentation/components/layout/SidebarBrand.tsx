import type { ReactNode } from 'react'
import { APP_LOGO } from '../../../shared/config/env'

export type SidebarBrandProps = {
  isOpen: boolean
  brandTitle: string
  brandIcon: ReactNode
}

export const SidebarBrand = ({
  isOpen,
  brandTitle,
}: SidebarBrandProps) => {
  return (
    <div className="sidebar-heading brand-band flex h-16 shrink-0 items-center px-5">
      <div className="flex items-center gap-3">
        <img src={APP_LOGO} alt="e-SAMSAT" className="w-10 h-10 bg-white rounded-xl p-1.5" />
        {isOpen ? (
          <span className="font-bold text-lg tracking-tight">{brandTitle}</span>
        ) : null}
      </div>
    </div>
  )
}
