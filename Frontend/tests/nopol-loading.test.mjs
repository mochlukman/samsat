import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = ts.createSourceFile('nopol.tsx', readFileSync(new URL('../src/presentation/pages/menus/KendaraanNopolPage.tsx', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const paramsNode = source.statements.find((node) => ts.isVariableStatement(node) && node.declarationList.declarations.some((item) => item.name.getText(source) === 'toApiSearchParams'))
let callback
function visit(node) {
  if (ts.isCallExpression(node) && node.expression.getText(source) === 'useEffect' && node.arguments[0].getText(source).includes('masterWpApi.list')) callback = node.arguments[0].getText(source)
  ts.forEachChild(node, visit)
}
visit(source)
const code = ts.transpileModule(`${paramsNode.getText(source)}; globalThis.buildParams = toApiSearchParams; globalThis.loadEffect = ${callback};`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText

function setup() {
  const calls = []
  const state = {}
  const sandbox = {
    AbortController, Error, currentPage: 3, itemsPerPage: 5, debouncedSearchQuery: 'DG 5896 NU', matchExact: true,
    sortConfig: { key: 'nopol', direction: 'asc' }, emptyConfig: { columns: [], data: [] },
    toModuleConfig: (rows) => ({ columns: [], data: rows }),
    masterWpApi: { list: (params, options) => new Promise((resolve) => calls.push({ params, options, resolve })) },
  }
  for (const name of ['IsLoading', 'LoadError', 'SourceItems', 'ModuleConfig', 'Total', 'ResolvedPage']) sandbox[`set${name}`] = (value) => { state[name] = value }
  vm.createContext(sandbox)
  vm.runInContext(code, sandbox)
  return { sandbox, calls, state }
}

test('page size, sort, and normalized search are sent to backend', () => {
  const { sandbox } = setup()
  const params = sandbox.buildParams({ searchQuery: 'DG 5896 NU', isMatch: true, page: 3, limit: 5, sort: { key: 'nopol', direction: 'desc' } })
  assert.equal(params.page, 3)
  assert.equal(params.limit, 5)
  assert.equal(params.ordering, '-objekbadanno')
  assert.equal(params.objekbadanno, 'DG5896NU')
  assert.equal(params.is_match, true)
})

test('returned server total is retained instead of limiting pagination to fetched rows', async () => {
  const { sandbox, calls, state } = setup()
  sandbox.loadEffect()
  calls[0].resolve({ items: [{ idwp: 1 }], total: 113375 })
  await new Promise(setImmediate)
  assert.equal(state.Total, 113375)
  assert.equal(state.SourceItems.length, 1)
  assert.equal(state.IsLoading, false)
})

test('leaving the page cancels requests and ignores late results', async () => {
  const { sandbox, calls, state } = setup()
  const cleanup = sandbox.loadEffect()
  cleanup()
  assert.equal(calls[0].options.signal.aborted, true)
  calls[0].resolve({ items: [{ idwp: 1 }], total: 113375 })
  await new Promise(setImmediate)
  assert.equal(state.SourceItems, undefined)
})
