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
      <div className="mb-4">
        <NavLink
          to={module.route}
          end
          className={({ isActive }) =>
            `w-full flex items-center justify-between p-3 rounded-lg transition-all ${
              !isOpen ? 'justify-center' : ''
            } ${isActive ? 'bg-blue-700' : 'hover:bg-slate-800'}`
          }
        >
          {({ isActive }) => (
            <div className="flex items-center gap-3">
              <span className={isActive ? 'text-white' : 'text-slate-400'}>
                {module.icon}
              </span>
              {isOpen ? (
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isActive ? 'text-white' : 'text-slate-500'
                  }`}
                >
                  {module.label}
                </span>
              ) : null}
            </div>
          )}
        </NavLink>
      </div>
    )
  }

  return (
    <div className="mb-4">
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between p-3 rounded-lg hover:bg-slate-800 transition-all ${
          !isOpen ? 'justify-center' : ''
        }`}
      >
        <div className="flex items-center gap-3">
          <span className="text-slate-400">{module.icon}</span>
          {isOpen ? (
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {module.label}
            </span>
          ) : null}
        </div>
        {isOpen ? (
          <ChevronDown
            size={14}
            className={`text-slate-500 transition-transform ${
              isExpanded ? '' : '-rotate-90'
            }`}
          />
        ) : null}
      </button>
      {isOpen && isExpanded ? (
        <div className="mt-1 space-y-1 pl-4">
          {module.children
            ?.filter((item) => !item.hidden)
            .map((item) => (
              <SidebarMenuItem
                key={item.id ?? item.route}
                item={item}
                depth={0}
              />
            ))}
        </div>
      ) : null}
    </div>
  )
}
