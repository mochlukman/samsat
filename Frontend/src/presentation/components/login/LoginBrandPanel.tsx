import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { APP_LOGO } from '../../../shared/config/env'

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
    <div className="brand-band flex md:w-1/2 p-5 md:p-10 lg:p-16 flex-col justify-between">
      <div className="z-10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-blue-100 hover:text-white text-sm font-semibold mb-3 md:mb-16"
        >
          <ArrowRight size={16} className="rotate-180" /> Kembali
        </button>
        <div className="flex items-center gap-3 md:mb-6">
          <div className="bg-white p-2 rounded"><img src={APP_LOGO} alt="e-SAMSAT Logo" className="w-6 h-6" /></div>
          <span className="font-bold text-2xl tracking-tight">{brandTitle}</span>
        </div>
        <p className="hidden md:block text-3xl lg:text-4xl xl:text-5xl tracking-tight font-bold mb-5 lg:leading-tight">{headline}</p>
        <p className="hidden md:block text-blue-100">{subheadline}</p>
      </div>
      <div className="hidden md:block text-xs text-blue-100">{footerText}</div>
    </div>
  )
}
