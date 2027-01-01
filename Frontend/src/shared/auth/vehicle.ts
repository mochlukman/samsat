import { getStoredAccess, normalizeGroupCode } from './access'

const police = ['POLISI', 'ADMINPOL']
const actions = {
  create: ['ADMINUPT', 'PENDAFTARAN'],
  detail: [...police, 'ADMINUPT', 'PENDAFTARAN', 'BAPENDA', 'DEALER', 'JR', 'ADMINJR', 'PENETAPAN', 'PENERIMAAN', 'PENAGIHAN', 'HITTARIF'],
  edit: ['ADMINUPT', 'PENDAFTARAN'],
  editBlock: [...police, 'ADMINUPT'],
  block: [...police, 'ADMINUPT', 'PENAGIHAN'],
  remove: ['ADMINPOL'],
  history: ['ADMINPOL', 'BAPENDA'],
  incoming: police,
  transferList: [...police, 'ADMINUPT', 'PENDAFTARAN'],
  approve: ['ADMINUPT'],
  police,
}

export type VehicleAction = keyof typeof actions

export function vehicleAllowed(action: VehicleAction) {
  const role = normalizeGroupCode(getStoredAccess()?.kdgroup)
  if (role === 'ADMINISTRATOR') return ['create', 'edit', 'detail', 'history'].includes(action)
  return actions[action].includes(role)
}
