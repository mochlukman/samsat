export type SidebarOverlayProps = {
  isVisible: boolean
  onClose: () => void
}

export const SidebarOverlay = ({ isVisible, onClose }: SidebarOverlayProps) => {
  if (!isVisible) {
    return null
  }

  return (
    <div
      onClick={onClose}
      className="lg:hidden fixed inset-0 bg-black/20 backdrop-blur-sm z-30 transition-opacity"
    ></div>
  )
}
