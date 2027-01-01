import type { ReactNode } from 'react'

export type MainLayoutFrameProps = {
  isDarkMode: boolean
  sidebar: ReactNode
  header: ReactNode
  pageHeader: ReactNode
  children: ReactNode
  overlay?: ReactNode
}

export const MainLayoutFrame = ({
  isDarkMode,
  sidebar,
  header,
  pageHeader,
  children,
  overlay,
}: MainLayoutFrameProps) => {
  return (
    <div
      className={`workspace flex h-dvh font-sans ${
        isDarkMode ? 'bg-slate-900 text-slate-100' : 'bg-gray-100 text-gray-800'
      }`}
    >
      {sidebar}

      <div className="min-w-0 flex-1 flex flex-col h-full overflow-hidden">
        {header}

        <main className="flex-1 overflow-y-auto p-3 sm:p-5 xl:p-7">
          {pageHeader}
          {children}
        </main>
      </div>

      {overlay}
    </div>
  )
}
