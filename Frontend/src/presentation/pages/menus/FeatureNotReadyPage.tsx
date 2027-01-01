import { useMemo } from 'react'
import { useLocation, useOutletContext } from 'react-router-dom'
import { SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

export const FeatureNotReadyPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const location = useLocation()

  const path = useMemo(() => location.pathname, [location.pathname])

  return (
    <div className="space-y-6">
      <SectionCard
        title="Fitur belum tersedia"
        subtitle="Hubungi Developer untuk kelengkapan dan Pengembangan Fitur lebih Lanjut."
        isDarkMode={isDarkMode}
      >
        <div className={`text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
          <div>Halaman untuk menu ini belum dibuat.</div>
          {path ? <div className="mt-2 font-mono">Route: {path}</div> : null}
        </div>
      </SectionCard>
    </div>
  )
}

