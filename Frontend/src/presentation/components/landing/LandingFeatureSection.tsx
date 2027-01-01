import { Globe, ShieldCheck, Truck, Car } from 'lucide-react'
import { REGION_NAME } from '../../../shared/config/env'

const features = [
  {
    icon: <Globe />,
    title: `E-Samsat ${REGION_NAME}`,
    desc: 'Pembayaran pajak via ATM/Mobile Banking.',
  },
  {
    icon: <Truck />,
    title: 'Samsat Keliling',
    desc: 'Layanan jemput bola ke berbagai daerah.',
  },
  {
    icon: <Car />,
    title: 'Drive Thru',
    desc: 'Bayar pajak cepat tanpa turun kendaraan.',
  },
  {
    icon: <ShieldCheck />,
    title: 'Pemutihan',
    desc: 'Program insentif pajak daerah berkala.',
  },
]

type LandingFeatureSectionProps = {
  isDarkMode: boolean
}

export const LandingFeatureSection = ({
  isDarkMode,
}: LandingFeatureSectionProps) => {
  return (
    <section
      id="layanan"
      className={`py-10 md:py-14 ${
        isDarkMode ? 'bg-slate-800/50' : 'bg-gray-50'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-7">
          <h2
            className={`text-2xl font-bold mb-2 ${
              isDarkMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            Layanan SAMSAT {REGION_NAME}
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-9">
          {features.map((feat) => (
            <div
              key={feat.title}
              className="grid grid-cols-[auto_1fr] gap-x-4 content-start"
            >
              <div aria-hidden="true" className="row-span-2 text-blue-700">
                {feat.icon}
              </div>
              <h3
                className={`font-bold text-base mb-2 ${
                  isDarkMode ? 'text-white' : 'text-slate-900'
                }`}
              >
                {feat.title}
              </h3>
              <p
                className={`text-sm ${
                  isDarkMode ? 'text-slate-400' : 'text-gray-500'
                }`}
              >
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
