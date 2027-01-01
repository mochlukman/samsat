export type PageHeaderProps = {
  moduleLabel: string
  pageTitle: string
  dateLabel: string
  isDarkMode: boolean
}

export const PageHeader = ({
  moduleLabel,
  pageTitle,
  dateLabel,
  isDarkMode,
}: PageHeaderProps) => {
  return (
    <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1 block">
          {moduleLabel}
        </span>
        <h1
          className={`text-2xl font-bold ${
            isDarkMode ? 'text-white' : 'text-gray-800'
          }`}
        >
          {pageTitle}
        </h1>
      </div>
      <div className={isDarkMode ? 'text-gray-400 text-sm' : 'text-gray-500 text-sm'}>
        {dateLabel}
      </div>
    </div>
  )
}
