import type { ReactNode } from 'react'

type SectionCardProps = {
  children: ReactNode
  title?: string
  subtitle?: ReactNode
  action?: ReactNode
  noPadding?: boolean
  isDarkMode: boolean
}

export const SectionCard = ({
  children,
  title,
  subtitle,
  action,
  noPadding = false,
  isDarkMode,
}: SectionCardProps) => {
  return (
    <div
      className={`section-card rounded-xl border mb-5 ${
        isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
      }`}
    >
      {title || action ? (
        <div
          className={`px-4 sm:px-6 py-4 border-b flex flex-wrap gap-3 justify-between items-center ${
            isDarkMode ? 'border-slate-700' : 'border-gray-200'
          }`}
        >
          <div>
            {title ? (
              <h2
                className={`text-base font-bold ${
                  isDarkMode ? 'text-white' : 'text-gray-800'
                }`}
              >
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              typeof subtitle === 'string' ? (
                <p
                  className={`text-xs mt-1 ${
                    isDarkMode ? 'text-gray-400' : 'text-gray-500'
                  }`}
                >
                  {subtitle}
                </p>
              ) : (
                <div
                  className={`text-xs mt-1 ${
                    isDarkMode ? 'text-gray-400' : 'text-gray-500'
                  }`}
                >
                  {subtitle}
                </div>
              )
            ) : null}
          </div>
          {action ? <div className="max-w-full">{action}</div> : null}
        </div>
      ) : null}
      <div className={noPadding ? '' : 'p-4 sm:p-6'}>{children}</div>
    </div>
  )
}
