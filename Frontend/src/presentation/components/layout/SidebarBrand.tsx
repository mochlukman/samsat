import type { ReactNode } from 'react'
import esamsatLogo from '../../../assets/esamsat-logo.png'

export type SidebarBrandProps = {
  isOpen: boolean
  brandTitle: string
  brandIcon: ReactNode
}

export const SidebarBrand = ({
  isOpen,
  brandTitle,
  brandIcon: _brandIcon,
}: SidebarBrandProps) => {
  return (
    <div className="h-16 flex items-center px-6 border-b border-slate-800 bg-slate-900 shrink-0">
      <div className="flex items-center gap-3">
        <img src={esamsatLogo} alt="e-SAMSAT Logo" className="w-6 h-6" />
        {isOpen ? (
          <span className="font-bold text-lg tracking-tight">{brandTitle}</span>
        ) : null}
      </div>
    </div>
  )
}
