import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../src/shared/helpers/nopolChange.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } })
const { mergeSimeriVehicle, validateNopolDraft, requiredNopolFields } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

test('SIM-ERI populates vehicle data and preserves local identity and tax data', () => {
  const result = mergeSimeriVehicle(
    { idwp: 10, objekbadanno: '1111', kodepolisi: 'DG', kodelokasi: 'AB', namabadan: 'Lama', akhirskp: '2027-01-01', idjnsd: '1', idmerk: 5 },
    { idwp: 99, objekbadanno: '2222', kodepolisi: 'DG', kodelokasi: 'AB', namabadan: 'Dari SIM-ERI', norangka: 'RANGKA', idjnsd: null, idmerk: 0 },
    'DG1111AB',
  )
  assert.equal(result.idwp, 10)
  assert.equal(result.nopollama, 'DG1111AB')
  assert.equal(result.objekbadanno, '2222')
  assert.equal(result.namabadan, 'Dari SIM-ERI')
  assert.equal(result.norangka, 'RANGKA')
  assert.equal(result.akhirskp, '2027-01-01')
  assert.equal(result.idjnsd, '1')
  assert.equal(result.idmerk, 5)
})

test('every required field is validated and points to its form tab', () => {
  const filled = Object.fromEntries(requiredNopolFields.map(([key]) => [key, key === 'nikpemilik' ? '1234567890123456' : '1']))
  assert.equal(validateNopolDraft(filled), null)
  for (const nikpemilik of ['1', '123456789012345X']) {
    assert.match(validateNopolDraft({ ...filled, nikpemilik }).message, /NIK 16 digit/)
  }
  for (const [key, label, tab] of requiredNopolFields) {
    for (const value of [null, '', ' ', 0, ' 0 ']) {
      assert.deepEqual(validateNopolDraft({ ...filled, [key]: value }), { message: `${label} wajib diisi.`, tab })
    }
  }
})

test('empty form reports missing fields and selects the first incomplete tab', () => {
  const validation = validateNopolDraft({})
  assert.equal(validation.tab, 1)
  assert.match(validation.message, /Data belum lengkap/)
  assert.match(validation.message, /Nama Pemilik/)
  assert.match(validation.message, /Nomor BPKB/)
})

// Exercise the real SIM-ERI mapper with mocked transport and the existing plate parser.
const dummySource = readFileSync(new URL('../src/Api/masterwpDummy.ts', import.meta.url), 'utf8')
const parserStart = dummySource.indexOf('export const parseNopol =')
const parserSource = dummySource.slice(parserStart, dummySource.indexOf('\n}', parserStart) + 2)
const parserJs = ts.transpileModule(parserSource, { compilerOptions: { module: ts.ModuleKind.ES2022 } }).outputText
const { parseNopol } = await import(`data:text/javascript;base64,${Buffer.from(parserJs).toString('base64')}`)
const harness = { parseNopol, payload: {}, calls: [] }
globalThis.__simeriTest = harness
globalThis.localStorage = { getItem: () => 'test-token' }
globalThis.sessionStorage = { getItem: () => null }
let apiSource = readFileSync(new URL('../src/Api/simeriPendaftaran.ts', import.meta.url), 'utf8')
apiSource = ts.transpileModule(apiSource, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText
apiSource = apiSource
  .replace(/import \{ apiFetchJson \} from ['"]\.\/http['"];?/, 'const apiFetchJson = async (...args) => { globalThis.__simeriTest.calls.push(args); if (globalThis.__simeriTest.error) throw globalThis.__simeriTest.error; return globalThis.__simeriTest.payload; };')
  .replace(/import \{ apiV1Url \} from ['"]\.\/api['"];?/, 'const apiV1Url = (path) => `/api/v1/${path}`;')
  .replace(/import \{ parseNopol \} from ['"]\.\/masterwpDummy['"];?/, 'const { parseNopol } = globalThis.__simeriTest;')
const { simeriPendaftaranApi } = await import(`data:text/javascript;base64,${Buffer.from(apiSource).toString('base64')}`)

test('SIM-ERI accepts object and array responses and returns the matching plate only', async () => {
  const vehicle = { objekbadanno: 'DG2222AB', namabadan: 'SIM-ERI', norangka: 'RANGKA', idmerk: 5 }
  for (const data of [vehicle, [vehicle]]) {
    harness.payload = { status_code: 200, data }
    const draft = await simeriPendaftaranApi.getByObjekbadanno('dg2222ab')
    assert.equal(draft.namabadan, 'SIM-ERI')
    assert.equal(draft.objekbadanno, '2222')
    assert.equal(draft.norangka, 'RANGKA')
  }
  harness.payload = { data: [{ objekbadanno: 'DG9999AB' }] }
  assert.equal(await simeriPendaftaranApi.getByObjekbadanno('DG2222AB'), null)
  harness.payload = { data: [] }
  assert.equal(await simeriPendaftaranApi.getByObjekbadanno('DG2222AB'), null)
})

test('SIM-ERI uses the required spaced plate format and forwards cancellation', async () => {
  harness.payload = { data: { kodepolisi: 'DG', objekbadanno: '2222', kodelokasi: 'AB' } }
  const controller = new AbortController()
  const draft = await simeriPendaftaranApi.getByObjekbadanno('DG2222AB', { signal: controller.signal })
  const [url, options] = harness.calls.at(-1)
  assert.equal(new URL(url, 'http://localhost').searchParams.get('objekbadanno'), 'DG 2222 AB')
  assert.equal(options.signal, controller.signal)
  assert.equal(draft.kodepolisi, 'DG')
  assert.equal(draft.kodelokasi, 'AB')
})

test('explicit SIM-ERI not found returns null; network and permission failures remain errors', async () => {
  harness.error = Object.assign(new Error('DATA TIDAK DITEMUKAN DALAM DATABASE ...!'), { status: 400 })
  assert.equal(await simeriPendaftaranApi.getByObjekbadanno('DG2222AB'), null)
  harness.error = new Error('Network unavailable')
  await assert.rejects(simeriPendaftaranApi.getByObjekbadanno('DG2222AB'), /Network unavailable/)
  harness.error = Object.assign(new Error('Tidak diizinkan'), { status: 403 })
  await assert.rejects(simeriPendaftaranApi.getByObjekbadanno('DG2222AB'), /Tidak diizinkan/)
  harness.error = null
})

test('manual draft starts with old vehicle data and replaces the selected plate only', () => {
  const old = { idwp: 10, kodepolisi: 'DG', objekbadanno: '1111', kodelokasi: 'AB', namabadan: 'Pemilik Lama', norangka: 'RANGKA', idjnsd: '1' }
  const result = mergeSimeriVehicle(old, parseNopol('DG2222AB'), 'DG1111AB')
  assert.equal(result.namabadan, old.namabadan)
  assert.equal(result.norangka, old.norangka)
  assert.equal(result.objekbadanno, '2222')
  assert.equal(result.nopollama, 'DG1111AB')
})
