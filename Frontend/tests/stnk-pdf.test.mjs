import test from 'node:test'
import assert from 'node:assert/strict'
import { createStnkPdf, stnkTemplate } from '../src/presentation/pages/menus/stnkPdf.ts'

test('each regional STNK template produces a single landscape PDF', () => {
  for (const code of ['01','02','03','04','05','06','07','08','09','71','72']) {
    const { doc, filename } = createStnkPdf({ kodelokasi: 'NU' }, { kodeKabKota: '82' + code })
    assert.equal(filename, `RPT_STNK_${code}.pdf`)
    assert.equal(doc.getNumberOfPages(), 1)
    assert.ok(doc.internal.pageSize.width > doc.internal.pageSize.height)
    assert.ok(doc.output().startsWith('%PDF'))
  }
})

test('master vehicle areas resolve all ten local districts independently of plate suffix', () => {
  const areas = ['01', '02', '03', '04', '05', '06', '07', '08', '71', '72']
  areas.forEach((expected, i) => {
    const kodeKabKota = '1.27.' + String(i + 1).padStart(2, '0') + (i === 5 ? '' : '.')
    const { filename } = createStnkPdf({ kodelokasi: 'NU' }, { kodeKabKota })
    assert.equal(filename, `RPT_STNK_${expected}.pdf`)
  })
  assert.equal(stnkTemplate({ kodeKabKota: '82.71' }), 'RPT_STNK_71')
  assert.equal(createStnkPdf({ kodelokasi: '02' }, { kodeKabKota: '1.27.03.' }).filename, 'RPT_STNK_03.pdf')
})

test('missing or unsupported area never falls back to plate suffix', () => {
  for (const kodeKabKota of ['00', '10', '73', 'x01', '1.27.11.', '', null]) {
    assert.throws(() => createStnkPdf({ kodelokasi: '01' }, { kodeKabKota }), /Template STNK/)
  }
})
