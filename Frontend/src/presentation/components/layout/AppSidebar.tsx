import type { ReactNode } from 'react'
import type { MenuConfig } from '../../mappers/menuMapper'
import { SidebarBrand } from './SidebarBrand'
import { SidebarModuleList } from './SidebarModuleList'
import { SidebarUserSection } from './SidebarUserSection'

export type AppSidebarProps = {
  isOpen: boolean
  modules: MenuConfig[]
  expandedModules: Record<string, boolean>
  onToggleModule: (label: string) => void
  currentUser: string | null
  onLogout: () => void
  brandTitle: string
  brandIcon: ReactNode
}

export const AppSidebar = ({
  isOpen,
  modules,
  expandedModules,
  onToggleModule,
  currentUser,
  onLogout,
  brandTitle,
  brandIcon,
}: AppSidebarProps) => {
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 lg:relative lg:z-auto transition-all duration-300 transform ${
        isOpen
          ? 'w-64 translate-x-0'
          : 'w-0 lg:w-20 -translate-x-full lg:translate-x-0 overflow-hidden'
      } bg-slate-900 text-white border-r border-slate-800 flex flex-col h-full`}
    >
      <SidebarBrand
        isOpen={isOpen}
        brandTitle={brandTitle}
        brandIcon={brandIcon}
      />

      <SidebarModuleList
        modules={modules}
        isOpen={isOpen}
        expandedModules={expandedModules}
        onToggleModule={onToggleModule}
      />

      <SidebarUserSection
        currentUser={currentUser}
        isOpen={isOpen}
        onLogout={onLogout}
      />
    </aside>
  )
}
