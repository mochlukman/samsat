import type { MenuConfig } from '../../mappers/menuMapper'
import { SidebarModuleSection } from './SidebarModuleSection'

export type SidebarModuleListProps = {
  modules: MenuConfig[]
  isOpen: boolean
  expandedModule: string | null
  onToggleModule: (label: string) => void
}

export const SidebarModuleList = ({
  modules,
  isOpen,
  expandedModule,
  onToggleModule,
}: SidebarModuleListProps) => {
  return (
    <nav aria-label="Modul" className="sidebar-scroll min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden px-3 py-4">
      {modules.map((module) => (
        <SidebarModuleSection
          key={module.label}
          module={module}
          isOpen={isOpen}
          isExpanded={expandedModule === module.label}
          onToggle={() => onToggleModule(module.label)}
        />
      ))}
    </nav>
  )
}
