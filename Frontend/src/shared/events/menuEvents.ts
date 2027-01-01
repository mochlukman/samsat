export const MENUS_CHANGED_EVENT = 'samsat:menus-changed'

export const emitMenusChanged = () => {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(MENUS_CHANGED_EVENT))
}

