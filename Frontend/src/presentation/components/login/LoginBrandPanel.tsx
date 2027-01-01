import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import esamsatLogo from '../../../assets/esamsat-logo.png'

export type LoginBrandPanelProps = {
  onBack: () => void
  brandTitle: string
  brandIcon: ReactNode
  headline: ReactNode
  subheadline: string
  footerText: string
}

export const LoginBrandPanel = ({
  onBack,
  brandTitle,
  brandIcon: _brandIcon,
  headline,
  subheadline,
  footerText,
}: LoginBrandPanelProps) => {
  return (
    <div className="hidden md:flex md:w-1/2 bg-slate-900 text-white p-12 flex-col justify-between relative overflow-hidden">
      <div className="z-10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white cursor-pointer text-sm font-bold mb-8"
        >
          <ArrowRight size={16} className="rotate-180" /> Kembali
        </button>
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-white p-2 rounded"><img src={esamsatLogo} alt="e-SAMSAT Logo" className="w-6 h-6" /></div>
          <span className="font-bold text-2xl tracking-tight">{brandTitle}</span>
        </div>
        <h1 className="text-4xl font-bold leading-tight mb-4">{headline}</h1>
        <p className="text-slate-400">{subheadline}</p>
      </div>
      <div className="z-10 text-xs text-slate-500">{footerText}</div>
      <div className="absolute top-0 right-0 w-96 h-96 bg-blue-700 rounded-full blur-[150px] opacity-20 -translate-y-1/2 translate-x-1/2"></div>
    </div>
  )
}
