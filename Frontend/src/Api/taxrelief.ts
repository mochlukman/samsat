import { apiV1Url } from './api'
import { apiFetchJson, joinUrl } from './http'

export type TaxReliefComponent = 'PKB' | 'BBNKB' | 'SWDKLLJ' | 'STNK' | 'TNKB'
export type TaxReliefChargeType = 'PRINCIPAL' | 'PENALTY'
export type TaxReliefType = 'DISCOUNT_PERCENT' | 'DISCOUNT_AMOUNT' | 'WAIVE'

export type TaxReliefRule = {
  id: number
  program_id: number
  component_code: TaxReliefComponent
  charge_type: TaxReliefChargeType
  relief_type: TaxReliefType
  relief_value: number | string
  priority: number
  active: boolean
  created_at: string
  created_by?: string | null
  updated_at: string
  updated_by?: string | null
}

export type TaxReliefProgram = {
  id: number
  code: string
  name: string
  description?: string | null
  start_date: string
  end_date: string
  active: boolean
  priority: number
  allow_stacking: boolean
  created_at: string
  created_by?: string | null
  updated_at: string
  updated_by?: string | null
  rules: TaxReliefRule[]
}

export type TaxReliefProgramCreate = {
  code: string
  name: string
  description?: string | null
  start_date: string
  end_date: string
  active: boolean
  priority: number
  allow_stacking: boolean
}

export type TaxReliefProgramUpdate = Partial<TaxReliefProgramCreate>

export type TaxReliefRuleCreate = {
  component_code: TaxReliefComponent
  charge_type: TaxReliefChargeType
  relief_type: TaxReliefType
  relief_value: number
  priority: number
  active: boolean
}

export type TaxReliefRuleUpdate = Partial<TaxReliefRuleCreate>

const PROGRAMS_URL = joinUrl(apiV1Url('tax-relief'), 'programs')
const rulesUrl = joinUrl(apiV1Url('tax-relief'), 'rules')

export const taxReliefApi = {
  list: async (options?: { signal?: AbortSignal }): Promise<TaxReliefProgram[]> =>
    await apiFetchJson<TaxReliefProgram[]>(PROGRAMS_URL, { signal: options?.signal }),

  getById: async (
    programId: number,
    options?: { signal?: AbortSignal },
  ): Promise<TaxReliefProgram> =>
    await apiFetchJson<TaxReliefProgram>(joinUrl(PROGRAMS_URL, String(programId)), {
      signal: options?.signal,
    }),

  create: async (payload: TaxReliefProgramCreate): Promise<TaxReliefProgram> =>
    await apiFetchJson<TaxReliefProgram>(PROGRAMS_URL, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: async (
    programId: number,
    payload: TaxReliefProgramUpdate,
  ): Promise<TaxReliefProgram> =>
    await apiFetchJson<TaxReliefProgram>(joinUrl(PROGRAMS_URL, String(programId)), {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deactivate: async (programId: number): Promise<void> => {
    await apiFetchJson<void>(joinUrl(PROGRAMS_URL, String(programId)), {
      method: 'DELETE',
    })
  },

  createRule: async (
    programId: number,
    payload: TaxReliefRuleCreate,
  ): Promise<TaxReliefRule> =>
    await apiFetchJson<TaxReliefRule>(joinUrl(PROGRAMS_URL, `${programId}/rules`), {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRule: async (
    ruleId: number,
    payload: TaxReliefRuleUpdate,
  ): Promise<TaxReliefRule> =>
    await apiFetchJson<TaxReliefRule>(joinUrl(rulesUrl, String(ruleId)), {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deactivateRule: async (ruleId: number): Promise<void> => {
    await apiFetchJson<void>(joinUrl(rulesUrl, String(ruleId)), {
      method: 'DELETE',
    })
  },
}