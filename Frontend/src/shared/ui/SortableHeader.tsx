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
    return <ArrowUp size={15} strokeWidth={2.5} />
  }
  if (direction === 'desc') {
    return <ArrowDown size={15} strokeWidth={2.5} />
  }
  return <ArrowUpDown size={15} className="opacity-80" />
}

export const SortableHeader = ({
  label,
  sortKey,
  currentSort,
  onSort,
  className = '',
}: SortableHeaderProps) => (
  <th
    className={`text-left text-xs font-bold ${className}`}
    aria-sort={currentSort.key === sortKey ? (currentSort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
  >
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`flex w-full items-center gap-1 px-6 text-left ${
        className.includes('text-center') ? 'justify-center' : ''
      }`}
    >
      {label}
      <span aria-hidden="true" className="ml-1">
        <SortIcon
          direction={currentSort.key === sortKey ? currentSort.direction : null}
        />
      </span>
    </button>
  </th>
)
