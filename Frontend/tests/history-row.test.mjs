import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const filename = new URL('../src/presentation/pages/menus/KendaraanHistoryPage.tsx', import.meta.url)
const source = ts.createSourceFile('history.tsx', readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const names = new Set(['plateColorByCode', 'toKey', 'normalizeNopol', 'buildNopol', 'toRow'])
const declarations = source.statements.filter((node) => ts.isVariableStatement(node) && node.declarationList.declarations.some((item) => names.has(item.name.getText(source))))
const code = declarations.map((node) => node.getText(source)).join('\n') + '\nglobalThis.mapHistoryRow = toRow;'
const js = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
const sandbox = vm.createContext({})
vm.runInContext(js, sandbox)

test('blank history owner falls back to namabadan for DG5896NU', () => {
  const row = sandbox.mapHistoryRow({ nopol: 'DG5896NU', namapemilik: '', namabadan: 'Pemilik Kendaraan' }, 0)
  assert.equal(row.pemilik, 'Pemilik Kendaraan')
})

test('whitespace and null owner aliases cannot hide a populated name', () => {
  const row = sandbox.mapHistoryRow({ nopol: 'DG5896NU', pemilik: ' ', nama_pemilik: '', namapemilik: null, namabadan: ' Nama Pemilik ' }, 0)
  assert.equal(row.pemilik, 'Nama Pemilik')
  assert.equal(sandbox.mapHistoryRow({ nopol: 'DG5896NU' }, 0).pemilik, '-')
})
