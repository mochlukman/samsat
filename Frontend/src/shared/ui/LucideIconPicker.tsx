import { ChevronDown, Search, X } from 'lucide-react'
import type { ComponentType } from 'react'
import { createElement, useMemo, useState } from 'react'

import * as LucideIcons from 'lucide-react'

type Props = {
  id?: string
  value: string
  onChange: (value: string) => void
  isDarkMode: boolean
  disabled?: boolean
  placeholder?: string
}

const EXCLUDED_EXPORTS = new Set([
  'createLucideIcon',
  'Icon',
  'LucideIcon',
  'LucideProps',
  'icons',
  'default',
])

const ALL_ICON_NAMES = Object.keys(LucideIcons)
  .filter((name) => /^[A-Z]/.test(name) && !EXCLUDED_EXPORTS.has(name))
  .sort((a, b) => a.localeCompare(b, 'en-US'))

type IconComponent = ComponentType<{ size?: number; className?: string }>

const getIconComponent = (name: string) =>
  (LucideIcons as unknown as Record<string, unknown>)[name] as IconComponent | undefined

export const LucideIconPicker = ({
  id,
  value,
  onChange,
  isDarkMode,
  disabled,
  placeholder,
}: Props) => {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')

  const filteredNames = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return ALL_ICON_NAMES
    return ALL_ICON_NAMES.filter((name) => name.toLowerCase().includes(q))
  }, [filter])

  const visibleNames = useMemo(() => {
    const limit = filter.trim() ? 600 : 200
    return filteredNames.slice(0, limit)
  }, [filter, filteredNames])

  const selectedIconName = value.trim()
  const SelectedIcon = useMemo(
    () => (selectedIconName ? getIconComponent(selectedIconName) : undefined),
    [selectedIconName],
  )

  const inputClass = `w-full px-3 py-2 rounded-md border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
    isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300'
  }`

  const panelClass = `rounded-md border ${
    isDarkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-gray-200'
  }`

  return (
    <div>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={inputClass}
            placeholder={placeholder ?? 'contoh: Home'}
            disabled={disabled}
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
            {value.trim() ? (
              <button
                type="button"
                onClick={() => onChange('')}
                className={`p-1 rounded-md transition-colors ${
                  isDarkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-gray-500 hover:bg-gray-100'
                }`}
                disabled={disabled}
                title="Hapus pilihan"
              >
                <X size={14} />
              </button>
            ) : null}
            {SelectedIcon
              ? createElement(SelectedIcon, {
                  size: 16,
                  className: isDarkMode ? 'text-slate-200' : 'text-gray-700',
                })
              : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          className={`px-3 py-2 rounded-md border text-xs font-bold flex items-center gap-2 disabled:opacity-60 ${
            isDarkMode
              ? 'border-slate-600 text-gray-200 hover:bg-slate-800'
              : 'border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}
          disabled={disabled}
        >
          Browse <ChevronDown size={14} />
        </button>
      </div>

      {open ? (
        <div className={`mt-2 ${panelClass}`}>
          <div className="p-2">
            <div className="relative">
              <Search
                size={14}
                className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? 'text-slate-400' : 'text-gray-400'}`}
              />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className={`w-full pl-9 pr-3 py-2 rounded-md border text-sm outline-none ${
                  isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-gray-50 border-gray-200'
                }`}
                placeholder="Cari icon (contoh: Home, File, Settings...)"
                aria-label="Cari ikon"
                disabled={disabled}
              />
            </div>
            <div className={`mt-2 text-[10px] ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
              Menampilkan {visibleNames.length} dari {filteredNames.length} icon
              {filter.trim() ? '' : ' (ketik untuk mempersempit)'}.
            </div>
          </div>

          <div className={`max-h-72 overflow-y-auto border-t ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-2">
              {visibleNames.map((name) => {
                const Icon = getIconComponent(name)
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      onChange(name)
                      setOpen(false)
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-left text-xs transition-colors ${
                      value.trim() === name
                        ? isDarkMode
                          ? 'bg-slate-800 text-white'
                          : 'bg-blue-50 text-blue-900'
                        : isDarkMode
                          ? 'hover:bg-slate-800 text-slate-200'
                          : 'hover:bg-gray-50 text-gray-700'
                    }`}
                    disabled={disabled}
                  >
                    {Icon ? <Icon size={16} className="shrink-0" /> : <span className="w-4" />}
                    <span className="font-mono">{name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
