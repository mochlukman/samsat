import { ExternalLink, FileText } from 'lucide-react'
import { REGION_NAME } from '../../../shared/config/env'

type LandingPanduanProps = {
  isDarkMode: boolean
}

type PanduanDoc = {
  name: string
  description: string
  href: string
}

const docs: PanduanDoc[] = [
  {
    name: 'Panduan Penggunaan e-Samsat (Dummy)',
    description: `Dokumen contoh panduan penggunaan layanan e-Samsat ${REGION_NAME}.`,
    href: '/panduan-penggunaan-dummy-samsat.pdf',
  },
  {
    name: 'Panduan Registrasi Akun (Contoh)',
    description: 'Berisi langkah registrasi, verifikasi, dan pemulihan akun.',
    href: '/panduan-penggunaan-dummy-samsat.pdf',
  },
  {
    name: 'Panduan Pembayaran Pajak (Contoh)',
    description: 'Berisi alur pembayaran dan troubleshooting umum.',
    href: '/panduan-penggunaan-dummy-samsat.pdf',
  },
]

export const LandingPanduan = ({ isDarkMode }: LandingPanduanProps) => {
  return (
    <section
      id="panduan"
      className={`py-16 transition-colors ${
        isDarkMode ? 'bg-slate-900' : 'bg-white'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-7">
          <h2
            className={`text-2xl font-bold mb-2 ${
              isDarkMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            Panduan Penggunaan
          </h2>
          <p className={isDarkMode ? 'text-slate-400' : 'text-gray-500'}>
            Contoh panduan layanan e-SAMSAT {REGION_NAME}.
          </p>
        </div>

        <div
          className={`rounded-2xl border overflow-hidden ${
            isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}
        >
          <div
            className={`hidden md:grid grid-cols-12 gap-4 px-6 py-4 text-xs font-bold uppercase tracking-wider ${
              isDarkMode ? 'text-slate-400 bg-slate-800' : 'text-gray-500 bg-gray-50'
            }`}
          >
            <div className="col-span-4">Nama Dokumen</div>
            <div className="col-span-6">Deskripsi Singkat</div>
            <div className="col-span-2 text-right">Aksi</div>
          </div>

          <div className="divide-y divide-slate-200/20">
            {docs.map((doc) => (
              <div
                key={doc.name}
                className={`grid grid-cols-1 md:grid-cols-12 gap-4 px-6 py-5 ${
                  isDarkMode ? 'hover:bg-slate-800/60' : 'hover:bg-slate-50'
                } transition-colors`}
              >
                <div className="md:col-span-4 flex items-start gap-3">
                  <span
                    className={`mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-lg ${
                      isDarkMode ? 'bg-slate-700 text-slate-200' : 'bg-blue-50 text-blue-700'
                    }`}
                    aria-hidden="true"
                  >
                    <FileText size={18} />
                  </span>
                  <div>
                    <div className={`font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                      {doc.name}
                    </div>
                    <div className={`md:hidden mt-1 text-sm ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                      {doc.description}
                    </div>
                  </div>
                </div>

                <div className={`hidden md:block md:col-span-6 text-sm ${isDarkMode ? 'text-slate-300' : 'text-gray-600'}`}>
                  {doc.description}
                </div>

                <div className="md:col-span-2 flex md:justify-end">
                  <a
                    href={doc.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                      isDarkMode
                        ? 'border-slate-700 text-slate-100 hover:bg-slate-700'
                        : 'border-slate-200 text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <span>Buka</span>
                    <ExternalLink size={16} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
