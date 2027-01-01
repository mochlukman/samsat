import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import type { ReactNode } from 'react'

export type SortConfig = {
  key: string
  direction: 'asc' | 'desc'
}

type SortableHeaderProps = {
  label: ReactNode
  sortKey: string
  currentSort: SortConfig
  onSort: (key: string) => void
  className?: string
}

type SortIconProps = {
  direction: 'asc' | 'desc' | null
}

const SortIcon = ({ direction }: SortIconProps) => {
  if (direction === 'asc') {
    return <ArrowUp size={12} className="text-blue-600" />
  }
  if (direction === 'desc') {
    return <ArrowDown size={12} className="text-blue-600" />
  }
  return <ArrowUpDown size={12} className="text-slate-300" />
}

export const SortableHeader = ({
  label,
  sortKey,
  currentSort,
  onSort,
  className = '',
}: SortableHeaderProps) => (
  <th
    className={`px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors ${className}`}
    onClick={() => onSort(sortKey)}
  >
    <div
      className={`flex items-center gap-1 ${
        className.includes('text-center') ? 'justify-center' : ''
      }`}
    >
      {label}
      <span className="ml-1">
        <SortIcon
          direction={currentSort.key === sortKey ? currentSort.direction : null}
        />
      </span>
    </div>
  </th>
)
