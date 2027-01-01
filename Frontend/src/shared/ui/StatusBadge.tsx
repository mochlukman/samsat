type StatusBadgeProps = {
  status: string
  isDarkMode?: boolean
}

const getStatusClasses = (status: string, isDarkMode: boolean) => {
  const normalized = status.toLowerCase()
  const isInactive = normalized.includes('non')
  const isActive = normalized.includes('aktif') && !isInactive

  if (isActive) {
    return isDarkMode
      ? 'bg-emerald-500/20 text-emerald-200'
      : 'bg-emerald-100 text-emerald-700'
  }

  if (isInactive) {
    return isDarkMode ? 'bg-rose-500/20 text-rose-200' : 'bg-rose-100 text-rose-700'
  }

  return isDarkMode ? 'bg-slate-600/30 text-slate-200' : 'bg-slate-100 text-slate-700'
}

export const StatusBadge = ({ status, isDarkMode = false }: StatusBadgeProps) => {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusClasses(
        status,
        isDarkMode,
      )}`}
    >
      {status}
    </span>
  )
}
