import { useEffect, useState, type ReactNode } from 'react'
import { getStoredAuth } from '../../Api/appuser'
import { appGroupUserApi } from '../../Api/appgroupuser'
import { getStoredAccess } from '../../shared/auth/access'
import { vehicleAllowed, type VehicleAction } from '../../shared/auth/vehicle'
import { RequireMenuAccess } from './menuAccessGuard'

export function VehicleAccess({ children, action, flag = 'stview' }: {
  children: ReactNode
  action: VehicleAction
  flag?: 'stinsert' | 'stupdate' | 'stview'
}) {
  const group = getStoredAccess()?.kdgroup
  const [checked, setChecked] = useState<{key: string, allowed: boolean}>()
  const key = [group, action, flag].join('/')
  useEffect(() => {
    const auth = getStoredAuth()
    if (!auth || !group || !vehicleAllowed(action)) return
    let active = true
    appGroupUserApi.getById(auth, group).then(
      result => { if (active) setChecked({ key, allowed: result[flag] === 'Y' }) },
      () => { if (active) setChecked({ key, allowed: false }) },
    )
    return () => { active = false }
  }, [group, action, flag, key])
  if (!group || !getStoredAuth() || !vehicleAllowed(action) || (checked?.key === key && !checked.allowed)) {
    return <div role="alert" className="p-6">Anda tidak memiliki hak akses untuk tindakan ini.</div>
  }
  if (checked?.key !== key) return <div className="p-6">Memeriksa hak akses…</div>
  return <RequireMenuAccess>{children}</RequireMenuAccess>
}
