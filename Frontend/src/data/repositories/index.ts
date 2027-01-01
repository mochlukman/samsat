import { environment } from '../../app/config'

export const dataSource = environment.useDummy ? 'dummy' : 'api'
