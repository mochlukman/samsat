import { useEffect, useState } from 'react'
import { Shield, X } from 'lucide-react'
import { ServiceDialog } from '../../../shared/ui/ServiceDialog'
import { getInfoPemdaValue, INFOPEMDA_READY_EVENT } from '../../../Api/infopemda'
import { REGION_NAME } from '../../../shared/config'

type InfoItem = {
  label: string
  value: string
  valueClass?: string
}

type VehicleInfoModalProps = {
  isDarkMode: boolean
  infoTimestamp: Date | null
  infoLeft: InfoItem[]
  infoRight: InfoItem[]
  onClose: () => void
}

const formatDateTime = (date: Date | null) => {
  if (!date) return ''
  const datePart = date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
  const timePart = date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  return `${datePart} - ${timePart}`
}

export const VehicleInfoModal = ({
  isDarkMode,
  infoTimestamp,
  infoLeft,
  infoRight,
  onClose,
}: VehicleInfoModalProps) => {
  const [pemdaName, setPemdaName] = useState(`PEMERINTAH PROVINSI ${REGION_NAME}`)

  useEffect(() => {
    const resolvePemdaName = () => {
      const stored = getInfoPemdaValue('nama_pemda')
      if (stored) setPemdaName(stored)
    }

    resolvePemdaName()

    const handleReady = () => resolvePemdaName()
    window.addEventListener(INFOPEMDA_READY_EVENT, handleReady)
    return () => window.removeEventListener(INFOPEMDA_READY_EVENT, handleReady)
  }, [])

  return (
    <ServiceDialog wide title="Informasi kendaraan dan pajak" onClose={onClose}>
      <div
        className={`relative max-h-[90dvh] overflow-y-auto w-full max-w-5xl rounded-2xl border shadow-2xl ${
          isDarkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
        }`}
      >
        <button
          onClick={onClose}
          className={`absolute right-4 top-4 p-2 rounded-full border ${
            isDarkMode
              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
              : 'border-gray-200 text-gray-500 hover:bg-gray-100'
          }`}
          aria-label="Tutup informasi kendaraan"
        >
          <X size={18} />
        </button>

        <div className="p-5 sm:p-8 lg:p-10">
          <div className="flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-full border-2 border-blue-600 flex items-center justify-center">
              <Shield size={28} className="text-blue-600" />
            </div>
            <div>
              <h2 className="text-sm md:text-base font-bold tracking-wide text-slate-700 dark:text-slate-200">
                INFORMASI DATA KENDARAAN DAN PAJAK KENDARAAN BERMOTOR
              </h2>
              <p className="text-xs md:text-sm font-semibold text-slate-500 dark:text-slate-400">
                {pemdaName}
              </p>
            </div>
            <p className="text-xs md:text-sm text-slate-400">
              {formatDateTime(infoTimestamp)}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-8 text-left">
            <div className="space-y-3">
              {infoLeft.map((item) => (
                <div
                  key={item.label}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 break-words text-sm"
                >
                  <div className="font-bold text-slate-700 dark:text-slate-200">
                    {item.label}
                  </div>
                  <div
                    className={`text-slate-500 dark:text-slate-300 ${
                      item.valueClass || ''
                    }`}
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-3">
              {infoRight.map((item) => (
                <div
                  key={item.label}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 break-words text-sm"
                >
                  <div className="font-bold text-slate-700 dark:text-slate-200">
                    {item.label}
                  </div>
                  <div
                    className={`text-slate-500 dark:text-slate-300 ${
                      item.valueClass || ''
                    }`}
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ServiceDialog>
  )
}
