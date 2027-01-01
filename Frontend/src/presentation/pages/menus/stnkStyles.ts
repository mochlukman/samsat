export const actionClass = 'rounded-md px-6 py-2 text-xs font-bold tracking-widest transition disabled:opacity-60'

export function stnkStyles(isDarkMode: boolean) {
  const cardClass = isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
  const divider = isDarkMode ? 'border-slate-700' : 'border-gray-100'
  const labelClass = `block text-xs font-bold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`
  const inputClass = `w-full min-w-0 rounded border p-2 outline-none focus:ring-2 focus:ring-blue-500 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'
  }`
  return { cardClass, divider, labelClass, inputClass }
}
