import { useMemo } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import { SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

export const MenuPlaceholderPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const params = useParams()

  const key = useMemo(() => String(params.key ?? ''), [params.key])

  return (
    <div className="space-y-6">
      <SectionCard
        title="Halaman belum tersedia"
        subtitle="Menu ini sudah ada di database, tapi halaman (route) belum dibuat."
        isDarkMode={isDarkMode}
      >
        <div className={`text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
          <div>Silakan isi field `link` pada Daftar Menu jika halaman sudah tersedia.</div>
          {key ? <div className="mt-2 font-mono">Key: {key}</div> : null}
        </div>
      </SectionCard>
    </div>
  )
}

