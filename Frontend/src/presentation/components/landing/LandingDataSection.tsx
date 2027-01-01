import { useEffect, useMemo, useState } from 'react'
import { masterKabKotaApi, type TransparansiDataPublikItem } from '../../../Api/masterkabkota'
import { masterWpApi } from '../../../Api/masterwp'

type LandingDataSectionProps = {
  isDarkMode: boolean
}

export const LandingDataSection = ({ isDarkMode }: LandingDataSectionProps) => {
  const [totalKabKota, setTotalKabKota] = useState<number | null>(null)
  const [totalObjekPajak, setTotalObjekPajak] = useState<number | null>(null)
  const [kabkotaItems, setKabkotaItems] = useState<TransparansiDataPublikItem[]>([])

  useEffect(() => {
    const controller = new AbortController()

    const load = async () => {
      try {
        const [kabkotaResponse, totalObjekPajakResponse] = await Promise.all([
          masterKabKotaApi.transparansi({ top: 4 }, { signal: controller.signal }),
          masterWpApi.transparansiTotal(undefined, { signal: controller.signal }),
        ])

        setTotalKabKota(kabkotaResponse.total_kabkota)
        setKabkotaItems(kabkotaResponse.items)
        setTotalObjekPajak(totalObjekPajakResponse.total_objek_pajak)
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'name' in error && (error as { name?: string }).name === 'AbortError') return
        console.error('Failed to load transparansi data:', error)
      }
    }

    load()
    return () => controller.abort()
  }, [])

  const numberFormatter = useMemo(() => new Intl.NumberFormat('id-ID'), [])
  const percentFormatter = useMemo(() => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }), [])

  const coverageStats = useMemo(() => {
    const placeholders: TransparansiDataPublikItem[] = Array.from({ length: 4 }, (_, index) => ({
      idkabkota: -(index + 1),
      nmkabkota: '—',
      objek_pajak: 0,
      persen: 0,
    }))

    const items = kabkotaItems.length ? kabkotaItems : placeholders

    return items.map((item) => ({
      label: item.nmkabkota,
      persen: item.persen,
    }))
  }, [kabkotaItems])

  return (
    <section id="data" className="py-16 max-w-7xl mx-auto px-6">
      <div
        className={`rounded-2xl p-8 md:p-12 border transition-colors ${
          isDarkMode
            ? 'bg-slate-800 border-slate-700'
            : 'bg-white border-gray-200'
        }`}
      >
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h2
              className={`text-3xl font-bold mb-4 ${
                isDarkMode ? 'text-white' : 'text-slate-900'
              }`}
            >
              Transparansi Data Publik
            </h2>
            <p
              className={`mb-8 ${
                isDarkMode ? 'text-slate-300' : 'text-gray-500'
              }`}
            >
              Kami berkomitmen menyajikan data aktual penerimaan Pajak
              Kendaraan Bermotor (PKB) sebagai wujud akuntabilitas kepada
              masyarakat Maluku Utara.
            </p>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <div className="text-3xl font-black text-blue-600 mb-1">
                  {typeof totalKabKota === 'number' ? numberFormatter.format(totalKabKota) : '-'}
                </div>
                <div
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isDarkMode ? 'text-slate-400' : 'text-gray-400'
                  }`}
                >
                  Kabupaten / Kota
                </div>
              </div>
              <div>
                <div className="text-3xl font-black text-blue-600 mb-1">
                  {typeof totalObjekPajak === 'number' ? numberFormatter.format(totalObjekPajak) : '-'}
                </div>
                <div
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isDarkMode ? 'text-slate-400' : 'text-gray-400'
                  }`}
                >
                  Objek Pajak
                </div>
              </div>
            </div>
          </div>
          <div>
            <div className="space-y-4">
              {coverageStats.map((item, index) => (
                <div key={`${item.label}-${index}`}>
                  <div
                    className={`flex justify-between text-xs font-bold mb-2 ${
                      isDarkMode ? 'text-slate-400' : 'text-gray-500'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span>{percentFormatter.format(item.persen)}%</span>
                  </div>
                  <div
                    className={`h-2 w-full rounded-full overflow-hidden ${
                      isDarkMode ? 'bg-slate-700' : 'bg-gray-100'
                    }`}
                  >
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, item.persen))}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
