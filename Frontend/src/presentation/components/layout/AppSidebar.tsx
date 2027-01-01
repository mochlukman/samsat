import type { ReactNode } from 'react'
import type { MenuConfig } from '../../mappers/menuMapper'
import { SidebarBrand } from './SidebarBrand'
import { SidebarModuleList } from './SidebarModuleList'
import { SidebarUserSection } from './SidebarUserSection'
import './AppSidebar.css'

export type AppSidebarProps = {
  isDarkMode: boolean
  isOpen: boolean
  modules: MenuConfig[]
  expandedModule: string | null
  onToggleModule: (label: string) => void
  currentUser: string | null
  onLogout: () => void
  brandTitle: string
  brandIcon: ReactNode
}

export const AppSidebar = ({
  isDarkMode,
  isOpen,
  modules,
  expandedModule,
  onToggleModule,
  currentUser,
  onLogout,
  brandTitle,
  brandIcon,
}: AppSidebarProps) => {
  return (
    <aside
      id="sidebar"
      aria-label="Menu utama"
      tabIndex={-1}
      data-theme={isDarkMode ? 'dark' : 'light'}
      className={`main-sidebar fixed inset-y-0 left-0 z-40 lg:relative lg:z-auto transform ${
        isOpen
          ? 'w-64 translate-x-0'
          : 'invisible lg:visible w-0 lg:w-20 -translate-x-full lg:translate-x-0 overflow-hidden'
      } flex h-full flex-col border-r`}
    >
      <SidebarBrand
        isOpen={isOpen}
        brandTitle={brandTitle}
        brandIcon={brandIcon}
      />

      <SidebarModuleList
        modules={modules}
        isOpen={isOpen}
        expandedModule={expandedModule}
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
