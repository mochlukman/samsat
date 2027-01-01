import type { ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'
import type { SidebarMenu } from '../../shared/constants'

export type MenuConfig = {
  id?: string
  label: string
  icon?: ReactNode
  route: string
  apiEndpoint?: string
  hidden?: boolean
  children?: MenuConfig[]
}

const normalizeRoute = (route: string) => route.replace(/^\//, '')

export const mapMenuToSidebarItems = (menus: MenuConfig[]): SidebarMenu[] => {
  return menus.map((menu) => ({
    label: menu.label,
    path: menu.route,
    children: menu.children ? mapMenuToSidebarItems(menu.children) : undefined,
  }))
}

export const mapMenuToRoutes = (
  menus: MenuConfig[],
  routeElements: Record<string, ReactNode>,
): RouteObject[] => {
  return menus.flatMap((menu) => {
    const element = routeElements[menu.route]
    const currentRoute = element
      ? [{ path: normalizeRoute(menu.route), element }]
      : []
    const childRoutes = menu.children
      ? mapMenuToRoutes(menu.children, routeElements)
      : []

    return [...currentRoute, ...childRoutes]
  })
}
