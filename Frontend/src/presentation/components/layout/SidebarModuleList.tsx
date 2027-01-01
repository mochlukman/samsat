import type { MenuConfig } from '../../mappers/menuMapper'
import { SidebarModuleSection } from './SidebarModuleSection'

export type SidebarModuleListProps = {
  modules: MenuConfig[]
  isOpen: boolean
  expandedModules: Record<string, boolean>
  onToggleModule: (label: string) => void
}

export const SidebarModuleList = ({
  modules,
  isOpen,
  expandedModules,
  onToggleModule,
}: SidebarModuleListProps) => {
  return (
    <div className="flex-1 overflow-y-auto py-6 px-3 space-y-1 custom-scrollbar">
      {modules.map((module) => (
        <SidebarModuleSection
          key={module.label}
          module={module}
          isOpen={isOpen}
          isExpanded={expandedModules[module.label]}
          onToggle={() => onToggleModule(module.label)}
        />
      ))}
    </div>
  )
}
