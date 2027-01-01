import { Outlet } from 'react-router-dom'
import { Sidebar } from '../../shared/ui'
import { menuConfig } from '../../app/menuConfig'
import { mapMenuToSidebarItems } from '../mappers/menuMapper'

export const RootLayout = () => {
  return (
    <div className="app-shell">
      <Sidebar menus={mapMenuToSidebarItems(menuConfig)} />
      <main className="app-content">
        <Outlet />
      </main>
    </div>
  )
}
