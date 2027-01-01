import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../src/shared/config/transport.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { apiBase, buildCsp, useCookieSession } = await import('data:text/javascript,' + encodeURIComponent(outputText))

test('HTTP demo preserves the selected API origin and uses bearer auth', () => {
  const api = apiBase('http://api.test:8047/app/', false, 'http://demo.test')
  assert.equal(api, 'http://api.test:8047/app')
  assert.equal(useCookieSession(api, 'http:'), false)
  const csp = buildCsp(api)
  assert.ok(csp.includes("connect-src 'self' https: http://api.test:8047;"))
  assert.ok(!csp.includes('upgrade-insecure-requests'))
})

test('production defaults to HTTPS and enables cookie mode', () => {
  const api = apiBase(undefined, false)
  assert.ok(api.startsWith('https://'))
  assert.equal(useCookieSession(api, 'https:'), true)
  assert.ok(buildCsp(api).includes('upgrade-insecure-requests'))
  assert.equal(apiBase(undefined, true), 'http://127.0.0.1:8000')
})

test('mixed deployments and unsupported URLs fail early', () => {
  assert.throws(() => apiBase('http://api.test', false, 'https://demo.test'))
  assert.throws(() => apiBase('https://api.test', false, 'http://demo.test'))
  assert.throws(() => apiBase('ftp://api.test', false))
  assert.throws(() => apiBase('https://user:pass@api.test', false))
  assert.throws(() => useCookieSession('http://api.test', 'https:'))
})
