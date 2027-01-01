import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const file = new URL('../src/shared/auth/access.ts', import.meta.url)
const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})

function policy(access) {
  const exports = {}
  const sessionStorage = { getItem: () => JSON.stringify(access) }
  vm.runInNewContext(outputText, { exports, window: { sessionStorage } })
  return exports
}

test('Luar Wilayah requires the Penetapan grant or central administrator', () => {
  assert.equal(policy(null).hasPenetapanGrant(), false)
  assert.equal(policy({ kdgroup: 'ADMINUPT', allowedRoleIds: ['04.01.'] }).hasPenetapanGrant(), false)
  assert.equal(policy({ allowedRoleIds: ['04.02.'] }).hasPenetapanGrant(), true)
  assert.equal(policy({ kdgroup: 'administrator' }).hasPenetapanGrant(), true)
})

test('SKP Excel is limited to monthly payment reports by administrator', () => {
  const admin = policy({ kdgroup: 'ADMINISTRATOR' })
  assert.equal(admin.canExportSkpExcel('pembayaran', 'bulanan'), true)
  assert.equal(admin.canExportSkpExcel('penetapan', 'bulanan'), false)
  assert.equal(admin.canExportSkpExcel('pembayaran', 'harian'), false)
  assert.equal(policy({ kdgroup: 'adminupt' }).canExportSkpExcel('pembayaran', 'bulanan'), false)
})
