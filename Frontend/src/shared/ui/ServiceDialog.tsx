import { useLayoutEffect, useRef, type ReactNode } from 'react'

export function ServiceDialog({ title, onClose, children, wide = false }: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose}
      className={`service-dialog ${wide ? 'max-w-5xl' : 'max-w-md'}`}>
      {children}
    </dialog>
  )
}
