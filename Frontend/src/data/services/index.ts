import { environment, getMenuEndpoint } from '../../app/config'
import { buildAuthorizationHeaderValue, getStoredAuth } from '../../Api/auth'

type DummyTableColumn = {
  key: string
  label: string
  align?: 'center'
  font?: 'bold' | 'mono'
}

type DummyTableData = {
  columns: DummyTableColumn[]
  data: Array<Record<string, string | number>>
}

export type ApiContractEndpoint = {
  name: string
  method?: string
  path?: string
}

export type ApiContractRequest = {
  api: string
  integrationStatus?: string
  endpoints?: ApiContractEndpoint[]
}

export type ApiContractResponse = {
  api: string
  integrationStatus?: string
  endpoints?: ApiContractEndpoint[]
  dummyData?: DummyTableData
}

export type ApiContractPair = {
  request?: ApiContractRequest
  response?: ApiContractResponse
  requestPath: string
  responsePath: string
  isNotIntegrated: boolean
  supportsCreate: boolean
  supportsUpdate: boolean
  supportsDelete: boolean
  supportsExport: boolean
}

const apiContractRequestModules = import.meta.env.PROD ? {} as Record<string, ApiContractRequest> : import.meta.glob(
  '../../../docs/api-contracts/requests/*.json',
  {
    eager: true,
    import: 'default',
  },
) as Record<string, ApiContractRequest>

const apiContractResponseModules = import.meta.env.PROD ? {} as Record<string, ApiContractResponse> : import.meta.glob(
  '../../../docs/api-contracts/responses/*.json',
  {
    eager: true,
    import: 'default',
  },
) as Record<string, ApiContractResponse>

export const getApiContract = (menuId: string): ApiContractPair => {
  const requestPath = `../../../docs/api-contracts/requests/${menuId}.json`
  const responsePath = `../../../docs/api-contracts/responses/${menuId}.json`
  const request = apiContractRequestModules[requestPath]
  const response = apiContractResponseModules[responsePath]
  const endpointNames = new Set(request?.endpoints?.map((endpoint) => endpoint.name) ?? [])

  return {
    request,
    response,
    requestPath: `docs/api-contracts/requests/${menuId}.json`,
    responsePath: `docs/api-contracts/responses/${menuId}.json`,
    isNotIntegrated: response?.integrationStatus === 'not_integrated',
    supportsCreate: endpointNames.has('create'),
    supportsUpdate: endpointNames.has('update') || endpointNames.has('partialUpdate'),
    supportsDelete: endpointNames.has('delete'),
    supportsExport: endpointNames.has('export'),
  }
}

const normalizeEndpointToDataPath = (endpoint: string) => {
  const trimmed = endpoint.replace(/^\/?api\//, '')
  const fileName = trimmed.replace(/\//g, '-')
  return `/data/${fileName}.json`
}

export const fetchEndpointData = async <T>(
  endpoint: string,
  options?: RequestInit,
): Promise<T> => {
  const url = environment.useDummy ? normalizeEndpointToDataPath(endpoint) : endpoint

  const headers = new Headers(options?.headers ?? undefined)
  if (!environment.useDummy && !headers.has('Authorization')) {
    const auth = getStoredAuth()
    if (auth) headers.set('Authorization', buildAuthorizationHeaderValue(auth))
  }

  const response = await fetch(url, { ...options, credentials: 'include', headers })

  if (!response.ok) {
    throw new Error(`Failed to fetch data from ${url}`)
  }

  return (await response.json()) as T
}

export const fetchMenuData = async <T>(
  menuId: string,
  options?: RequestInit,
): Promise<T> => {
  const contract = getApiContract(menuId)
  const dummyData = contract.isNotIntegrated ? contract.response?.dummyData : undefined

  if (dummyData) {
    return dummyData as T
  }

  const endpointConfig = getMenuEndpoint(menuId)

  if (!endpointConfig) {
    throw new Error(`No endpoint configured for menu: ${menuId}`)
  }

  const requestOptions = environment.useDummy
    ? options
    : {
        ...options,
        method: endpointConfig.method,
      }

  return fetchEndpointData<T>(endpointConfig.path, requestOptions)
}
