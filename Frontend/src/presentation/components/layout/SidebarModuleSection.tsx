import { ChevronDown } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import type { MenuConfig } from '../../mappers/menuMapper'
import { SidebarMenuItem } from './SidebarMenuItem'

export type SidebarModuleSectionProps = {
  module: MenuConfig
  isOpen: boolean
  isExpanded?: boolean
  onToggle: () => void
}

export const SidebarModuleSection = ({
  module,
  isOpen,
  isExpanded = false,
  onToggle,
}: SidebarModuleSectionProps) => {
  const visibleChildren = (module.children ?? []).filter((item) => !item.hidden)
  const isLeaf = visibleChildren.length === 0

  if (isLeaf) {
    return (
      <div>
        <NavLink
          to={module.route}
          end
          aria-label={isOpen ? undefined : module.label}
          className={({ isActive }) =>
            `sidebar-item flex w-full items-center rounded-lg border border-transparent p-3 transition-colors duration-200 ${
              isOpen ? '' : 'justify-center'
            } ${isActive ? 'is-active' : 'font-medium'}`
          }
        >
          <div className="flex items-center gap-3">
            <span>{module.icon}</span>
            {isOpen ? (
              <span className="text-xs uppercase tracking-wider">{module.label}</span>
            ) : null}
          </div>
        </NavLink>
      </div>
    )
  }

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-label={module.label}
        aria-expanded={isOpen && isExpanded}
        className={`sidebar-item flex w-full items-center rounded-lg border border-transparent p-3 transition-colors duration-200 ${
          isOpen ? 'justify-between' : 'justify-center'
        }`}
      >
        <div className="flex items-center gap-3">
          <span>{module.icon}</span>
          {isOpen ? (
            <span className="text-xs font-semibold uppercase tracking-wider">
              {module.label}
            </span>
          ) : null}
        </div>
        {isOpen ? (
          <ChevronDown
            size={14}
            className={`transition-transform ${
              isExpanded ? '' : '-rotate-90'
            }`}
          />
        ) : null}
      </button>
      {isOpen && isExpanded ? (
        <div className="sidebar-divider ml-3 mt-1 space-y-1 border-l pl-2 transition-colors duration-200">
          {visibleChildren.map((item) => (
            <SidebarMenuItem key={item.id ?? item.route} item={item} />
          ))}
        </div>
      ) : null}
    </div>
  )
}
