import { useEffect } from 'react'

export type SidebarOverlayProps = {
  isVisible: boolean
  onClose: () => void
}

export const SidebarOverlay = ({ isVisible, onClose }: SidebarOverlayProps) => {
  if (!isVisible) {
    return null
  }

  return <MobileDismiss onClose={onClose} />
}

function MobileDismiss({ onClose }: Pick<SidebarOverlayProps, 'onClose'>) {
  useEffect(() => {
    const desktop = matchMedia('(min-width: 1024px)')
    if (desktop.matches) return
    const trigger = document.getElementById('sidebar-trigger')
    const panel = document.getElementById('sidebar')
    const content = trigger?.closest('header')?.parentElement
    const restoreContent = () => {
      if (content) content.inert = false
      document.removeEventListener('keydown', dismiss)
    }
    panel?.focus()
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    if (content) content.inert = true
    document.addEventListener('keydown', dismiss)
    desktop.addEventListener('change', restoreContent)
    return () => {
      desktop.removeEventListener('change', restoreContent)
      restoreContent()
      trigger?.focus()
    }
  }, [onClose])

  return <button type="button" aria-label="Tutup panel menu" onClick={onClose}
    className="lg:hidden fixed inset-0 bg-slate-950/40 z-30" />
}
