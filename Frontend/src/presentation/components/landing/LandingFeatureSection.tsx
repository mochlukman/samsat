import { Globe, ShieldCheck, Truck, Zap } from 'lucide-react'

const features = [
  {
    icon: <Globe />,
    title: 'E-Samsat Maluku Utara',
    desc: 'Pembayaran pajak via ATM/Mobile Banking.',
  },
  {
    icon: <Truck />,
    title: 'Samsat Keliling',
    desc: 'Layanan jemput bola ke berbagai daerah.',
  },
  {
    icon: <Zap />,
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
      className={`py-16 transition-colors ${
        isDarkMode ? 'bg-slate-800/50' : 'bg-gray-50'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2
            className={`text-2xl font-bold mb-2 ${
              isDarkMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            Layanan Unggulan
          </h2>
          <p className={isDarkMode ? 'text-slate-400' : 'text-gray-500'}>
            Inovasi pelayanan untuk kemudahan masyarakat Maluku Utara
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {features.map((feat) => (
            <div
              key={feat.title}
              className={`p-6 rounded-xl border transition-all hover:shadow-md ${
                isDarkMode
                  ? 'bg-slate-800 border-slate-700 hover:border-slate-600'
                  : 'bg-white border-slate-200 hover:border-blue-200'
              }`}
            >
              <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center mb-4">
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
