import { useEffect, useState } from 'react'
import { getInfoPemdaValue, INFOPEMDA_READY_EVENT } from '../../Api/infopemda'

export const useInfoPemdaValue = (key: string, fallback = '') => {
  const [value, setValue] = useState(fallback)

  useEffect(() => {
    const resolveValue = () => {
      const stored = getInfoPemdaValue(key)
      if (stored) setValue(stored)
    }

    resolveValue()

    const handleReady = () => resolveValue()
    window.addEventListener(INFOPEMDA_READY_EVENT, handleReady)
    return () => window.removeEventListener(INFOPEMDA_READY_EVENT, handleReady)
  }, [key])

  return value
}
