import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { renderToStaticMarkup } from 'react-dom/server'
import * as jsx from 'react/jsx-runtime'
import * as react from 'react'

const source = ts.createSourceFile('master.tsx', readFileSync(new URL('../src/presentation/pages/menus/KendaraanMasterPage.tsx', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const parts = []
function visit(node) {
  if (ts.isVariableStatement(node) && ['readOnlyRole', 'canSeeDetail', 'canEdit'].includes(node.declarationList.declarations[0].name.getText(source))) {
    parts.push(node.getText(source))
  }
  if (ts.isConditionalExpression(node) && node.condition.getText(source) === 'canSeeDetail') {
    parts.push('globalThis.action = ' + node.getText(source) + ';')
  }
  ts.forEachChild(node, visit)
}
visit(source)
const code = ts.transpileModule(parts.join('\n'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText

function setup(groupCode, view = true) {
  const sandbox = {
    exports: {}, require: () => jsx, useRef: react.useRef, useEffect: react.useEffect,
    Eye: 'svg', Edit: 'svg', isDarkMode: false, groupCode,
    groupPerm: { stupdate: 'Y', stview: view ? 'Y' : 'N' },
    canView: group => group.stview === 'Y', vehicleAllowed: () => true,
    item: { id: 2, nopol: 'DG 123 AB' }, formatNopol: wp => wp.objekbadanno,
    currentPage: 3, navigate: url => { sandbox.url = url },
  }
  vm.runInNewContext(code, sandbox)
  return sandbox
}

for (const role of ['BAPENDA', 'DEALER']) {
  test(role + ' opens the selected vehicle without edit controls', () => {
    const context = setup(role)
    assert.equal(context.action.props.title, 'Lihat Detail')
    context.action.props.onClick()
    assert.equal(context.url, 'detail/2?page=3')
    assert.match(renderToStaticMarkup(setup(role, false).action), /tidak diizinkan/)
  })
}

test('authorized editor retains Edit Data', () => {
  assert.equal(setup('POLISI').action.props.title, 'Edit Data')
})

const formFile = new URL('../src/presentation/pages/form/form-master-kendaraan/FormMasterKendaraanEdit.tsx', import.meta.url)
const formCode = ts.transpileModule(readFileSync(formFile, 'utf8')
  .replace('const [draft, setDraft] = useState<MasterWpDraft | null>(null)', 'const [draft, setDraft] = useState(vehicle)')
  .replace('useState<1 | 2 | 3>(1)', 'useState(tab)'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText

function renderForm(tab, readOnly) {
  const exports = {}
  const mocks = {
    useOutletContext: () => ({}), useParams: () => ({ idwp: '2' }),
    useSearchParams: () => [new URLSearchParams()], useNavigate: () => () => {},
    formatNopol: wp => wp.objekbadanno,
  }
  const imports = new Proxy(mocks, { get: (obj, key) => obj[key] ?? (() => null) })
  vm.runInNewContext(formCode, {
    exports, tab, vehicle: { objekbadanno: 'DG123AB', kdplat: 'H', namabadan: 'Test Owner' },
    require: name => name === 'react' ? react : name === 'react/jsx-runtime' ? jsx : imports,
  })
  return renderToStaticMarkup(jsx.jsx(exports.FormMasterKendaraanEdit, { readOnly }))
}

test('detail disables all three form panels while keeping tabs and back available', () => {
  for (const tab of [1, 2, 3]) {
    const html = renderForm(tab, true)
    assert.match(html, /Detail Kendaraan/)
    assert.match(html, /KEMBALI KE DAFTAR MASTER KENDARAAN/)
    assert.equal(html.match(/role="tab"/g).length, 3)
    assert.match(html, /<fieldset disabled=""[^>]*>.*<input.*<\/fieldset>/s)
    assert.doesNotMatch(html, /SIMPAN|Jenis Perubahan/)
    if (tab === 1) assert.match(html, /Hitam/)
  }
  const edit = renderForm(1, false)
  assert.match(edit, /SIMPAN/)
  assert.doesNotMatch(edit, /<fieldset disabled/)
})
