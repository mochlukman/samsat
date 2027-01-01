import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const text = readFileSync(new URL('../src/presentation/pages/menus/KendaraanHistoryPage.tsx', import.meta.url), 'utf8')
const file = ts.createSourceFile('page.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const callbacks = {}
function visit(node) {
  if (ts.isCallExpression(node) && node.expression.getText(file) === 'useEffect') {
    const body = node.arguments[0].getText(file)
    if (/include_total:\s*false/.test(body)) callbacks.page = body
    if (/count_only:\s*true/.test(body)) callbacks.count = body
  }
  ts.forEachChild(node, visit)
}
visit(file)
const js = ts.transpileModule(`globalThis.pageEffect = ${callbacks.page}; globalThis.countEffect = ${callbacks.count};`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
const flush = () => new Promise(setImmediate)

function setup() {
  const calls = []
  const state = {}
  const sandbox = {
    AbortController, Error, currentPage: 1, itemsPerPage: 5, debouncedSearch: '', searchField: 'nopol', matchExact: false,
    sortConfig: { key: 'update', direction: 'desc' }, toRow: (row) => row,
    masterHistoryApi: { page: (params) => new Promise((resolve, reject) => calls.push({ params, resolve, reject })) },
  }
  for (const name of ['Rows', 'HasMore', 'ResolvedPage', 'IsLoading', 'LoadError', 'Total', 'IsCounting', 'CountError']) {
    sandbox[`set${name}`] = (value) => { state[name] = value }
  }
  vm.createContext(sandbox)
  vm.runInContext(js, sandbox)
  sandbox.pageEffect()
  sandbox.countEffect()
  return { calls, state }
}

test('table loading finishes while total count is still pending', async () => {
  const { calls, state } = setup()
  assert.equal(calls[0].params.include_total, false)
  assert.equal(calls[1].params.count_only, true)
  calls[0].resolve({ items: [{ idhistory: 1 }], total: null, has_more: true })
  await flush()
  assert.equal(state.IsLoading, false)
  assert.equal(state.Rows.length, 1)
  assert.equal(state.IsCounting, true)
  assert.equal(state.Total, null)
  calls[1].resolve({ items: [], total: 123 })
  await flush()
  assert.equal(state.Total, 123)
  assert.equal(state.IsCounting, false)
})

test('failed count leaves displayed rows available', async () => {
  const { calls, state } = setup()
  calls[0].resolve({ items: [{ idhistory: 1 }], total: null, has_more: true })
  calls[1].reject(new Error('Count temporarily unavailable'))
  await flush()
  assert.equal(state.IsLoading, false)
  assert.equal(state.Rows.length, 1)
  assert.equal(state.HasMore, true)
  assert.equal(state.LoadError, null)
  assert.match(state.CountError, /temporarily unavailable/)
})
