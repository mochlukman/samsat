import { NavLink } from 'react-router-dom'
import type { SidebarMenu } from '../constants'

type SidebarProps = {
  menus: SidebarMenu[]
}

const renderMenuItems = (menus: SidebarMenu[]) => {
  return menus.map((menu) => (
    <li key={menu.path}>
      <NavLink to={menu.path}>{menu.label}</NavLink>
      {menu.children && menu.children.length > 0 ? (
        <ul>{renderMenuItems(menu.children)}</ul>
      ) : null}
    </li>
  ))
}

export const Sidebar = ({ menus }: SidebarProps) => {
  return (
    <aside className="app-sidebar">
      <h2>Menu</h2>
      <nav>
        <ul>{renderMenuItems(menus)}</ul>
      </nav>
    </aside>
  )
}
