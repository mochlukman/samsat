import { ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { NavLink, matchPath, useLocation } from 'react-router-dom'
import type { MenuConfig } from '../../mappers/menuMapper'

export type SidebarMenuItemProps = {
  item: NonNullable<MenuConfig['children']>[number]
}

const normalizePath = (path: string) =>
  path.length > 1 ? path.replace(/\/$/, '') : path

const hasActiveDescendant = (
  item: NonNullable<MenuConfig['children']>[number],
  pathname: string,
): boolean => {
  const currentPath = normalizePath(pathname)

  if (
    matchPath({ path: normalizePath(item.route), end: true }, currentPath) !==
    null
  ) {
    return true
  }

  return (
    item.children?.some((child) => hasActiveDescendant(child, currentPath)) ??
    false
  )
}

export const SidebarMenuItem = ({ item }: SidebarMenuItemProps) => {
  const location = useLocation()
  const children = useMemo(
    () => item.children?.filter((child) => !child.hidden) ?? [],
    [item.children],
  )
  const hasChildren = children.length > 0
  const isActiveBranch = hasActiveDescendant(item, location.pathname)
  const [isExpanded, setIsExpanded] = useState(hasChildren && isActiveBranch)

  useEffect(() => {
    if (isActiveBranch && hasChildren) setIsExpanded(true)
  }, [hasChildren, isActiveBranch])

  const baseClassName =
    'sidebar-item block w-full rounded-lg border border-transparent px-2.5 py-2 text-left text-xs font-medium transition-colors duration-200'

  if (hasChildren) {
    return (
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className={`${baseClassName} ${isActiveBranch ? 'is-active' : ''}`}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              {item.icon ? (
                <span className="shrink-0">{item.icon}</span>
              ) : (
                <span className="w-4 shrink-0" />
              )}
              <span className="truncate">{item.label}</span>
            </div>
            <ChevronDown
              size={14}
              className={`shrink-0 transition-transform ${
                isExpanded ? '' : '-rotate-90'
              }`}
            />
          </div>
        </button>
        {isExpanded ? (
          <div className="sidebar-divider ml-2.5 space-y-1 border-l pl-2 transition-colors duration-200">
            {children.map((child) => (
              <SidebarMenuItem key={child.id ?? child.route} item={child} />
            ))}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <NavLink
      to={item.route}
      className={({ isActive }) =>
        `${baseClassName} ${isActive ? 'is-active' : ''}`
      }
    >
      <div className="flex items-center gap-2 min-w-0">
        {item.icon ? <span className="shrink-0">{item.icon}</span> : <span className="w-4 shrink-0" />}
        <span className="truncate">{item.label}</span>
      </div>
    </NavLink>
  )
}
