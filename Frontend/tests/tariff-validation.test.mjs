import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const file = new URL('../src/presentation/pages/menus/SetupDaftarTarifPage.tsx', import.meta.url)
const source = ts.createSourceFile('tariff.tsx', readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const names = new Set(['toDecimalValue', 'normalizeDecimalInput', 'calculateVehicleTariff'])
const functions = source.statements.filter((node) => ts.isVariableStatement(node) &&
  node.declarationList.declarations.some((item) => names.has(item.name.getText(source))))
const code = functions.map((node) => node.getText(source)).join('\n') + '\ncalculateVehicleTariff'
const calculate = vm.runInNewContext(ts.transpileModule(code, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText)

test('vehicle tariff rounds midpoint ties to even using four decimal places', () => {
  assert.equal(calculate('7', '1.5000'), '10')
  assert.equal(calculate('9', '1,5'), '14')
  assert.equal(calculate('5920250', '1.0500'), '6216262')
  assert.equal(calculate('1000000', '1.0750'), '1075000')
})

test('calculation requires valid selling value and weight', () => {
  assert.equal(calculate('', '1'), '')
  assert.equal(calculate('100', ''), '')
  assert.equal(calculate('100', '1.12345'), '')
  assert.equal(calculate('-100', '1'), '')
})
