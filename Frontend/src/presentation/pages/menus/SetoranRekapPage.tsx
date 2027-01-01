import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { getStoredAuth } from '../../../Api/appuser'
import { masterBendaharaApi } from '../../../Api/masterbendahara'
import { masterUptApi } from '../../../Api/masterupt'
import type { MasterUptRead } from '../../../Api/masterupt'
import { reportApi, type RekapPenerimaanParams } from '../../../Api/report'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type BendaharaOption = {
  value: string
  label: string
  idbend?: string
  nip?: string
}

type TableCell =
  | string
  | {
      content: string
      colSpan?: number
      rowSpan?: number
      summaryMonthLabel?: string
      summaryMonthValue?: string
      styles?: Record<string, unknown>
    }

const jenisPenerimaanOptions = [
  { value: 'S', label: 'Provinsi dan Opsen', reportTitle: 'Penerimaan Provinsi dan Opsen' },
  { value: 'P', label: 'Penerimaan Provinsi', reportTitle: 'Penerimaan Provinsi' },
  { value: 'K', label: 'Penerimaan Opsen', reportTitle: 'Penerimaan Opsen' },
]

const DETAIL_TABLE_MARGIN_X = 32
const DETAIL_TABLE_WIDTH = 529.5
const SUMMARY_TABLE_LEFT = 124.7
const SUMMARY_TABLE_WIDTH = 388.2
const REPORT_TABLE_FONT_SIZE = 7.1
const SUMMARY_TABLE_FONT_SIZE = 7.8

const getPdfFormat = (value: string) => {
  const normalized = value.toLowerCase()
  if (normalized === 'letter') return 'letter'
  if (normalized === 'legal') return 'legal'
  return 'a4'
}

const getTodayDateValue = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const pad2 = (value: string) => value.padStart(2, '0')

const formatPeriodeDisplay = (value: string) => {
  if (!value) return ''
  const [year, month, day] = value.split('-')
  if (!year || !month || !day) return value
  return `${day}/${month}/${year}`
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const rowFieldKeys = [
  'notice',
  'jp',
  'jph',
  'jns',
  'rek',
  'kdrek',
  'kode_rekening',
  'namarek',
  'nama_rekening',
  'namabadan',
  'vwau',
  'obn',
  'ini',
  'noseri',
  'no_seri',
  'noskp',
  'no_skp',
  'tnk',
  'tnkb',
  'namapemilik',
  'nama_pemilik',
  'namawp',
  'nopolisi',
  'nopol',
  'no_polisi',
  'pokok',
  'denda',
  'jumlah',
  'total',
  'totalbayar',
  'jumlahbayar',
  'uraian',
  'nilai',
  'nilai_rp',
  'nilairp',
  'rp',
  'nominal',
  'fisik',
  'jumlah_fisik',
  'jumlahfisik',
  'upl',
  'udl',
  'pyl',
  'dyl',
  'luar',
  'fluar',
  'reg',
  'freg',
  'jiw',
  'jrl',
  'js',
  'jn',
  'jb',
  'jt',
  'jk',
  'ji',
  'jl',
  'jskp',
  'jnotice',
  'jnot',
  'jkodebayar',
  'jkb',
  'jntpd',
  'jkendaraan',
  'jkend',
  'jinternal',
  'jluar',
  'merk',
  'merek',
  'tipe',
  'model',
  'norangka',
  'nomesin',
  'nobpkb',
  'bbnkb',
  'pajaksd',
]

const normalizeKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

const looksLikeReportRow = (row: Record<string, unknown>) => {
  const keys = new Set(Object.keys(row).map(normalizeKey))
  return rowFieldKeys.some((key) => keys.has(normalizeKey(key)))
}

const rowsFromResponse = (payload: unknown): Array<Record<string, unknown>> => {
  if (Array.isArray(payload)) {
    const rows = payload.filter(isRecord)
    if (rows.length === 1 && !looksLikeReportRow(rows[0])) {
      const nestedRows = rowsFromRecord(rows[0])
      if (nestedRows.length > 0) return nestedRows
    }
    return rows
  }

  if (isRecord(payload)) {
    return rowsFromRecord(payload)
  }

  return []
}

const rowsFromRecord = (source: Record<string, unknown>): Array<Record<string, unknown>> => {
  const preferredKeys = ['data', 'items', 'results', 'rows', 'records', 'detail', 'details', 'payload', 'value']

  for (const key of preferredKeys) {
    const rows = rowsFromResponse(source[key])
    if (rows.length > 0) return rows
  }

  let largestRows: Array<Record<string, unknown>> = []
  Object.values(source).forEach((value) => {
    const rows = rowsFromResponse(value)
    if (rows.length > largestRows.length) largestRows = rows
  })

  return largestRows
}

const allRowsFromResponse = (payload: unknown, seen = new WeakSet<object>()): Array<Record<string, unknown>> => {
  if (Array.isArray(payload)) {
    return payload.flatMap((item) => {
      if (!isRecord(item)) return []
      if (looksLikeReportRow(item)) return [item]
      return allRowsFromResponse(item, seen)
    })
  }

  if (!isRecord(payload) || seen.has(payload)) return []
  seen.add(payload)

  const directRow = looksLikeReportRow(payload) ? [payload] : []
  return [...directRow, ...Object.values(payload).flatMap((value) => allRowsFromResponse(value, seen))]
}

const getFirstValue = (row: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const value = row[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }
  const normalizedEntries = Object.entries(row).map(([key, value]) => [normalizeKey(key), value] as const)
  for (const key of keys) {
    const normalizedKey = normalizeKey(key)
    const value = normalizedEntries.find(([entryKey]) => entryKey === normalizedKey)?.[1]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }
  return ''
}

const getFirstMatchingValue = (row: Record<string, unknown>, keys: string[], tokenGroups: string[][]) => {
  const directValue = getFirstValue(row, keys)
  if (directValue) return directValue

  const normalizedEntries = Object.entries(row).map(([key, value]) => [normalizeKey(key), value] as const)
  for (const tokens of tokenGroups) {
    const normalizedTokens = tokens.map(normalizeKey)
    const value = normalizedEntries.find(([entryKey]) =>
      normalizedTokens.every((token) => entryKey.includes(token)),
    )?.[1]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }
  return ''
}

const formatNumber = (value: string | number) =>
  new Intl.NumberFormat('id-ID').format(
    typeof value === 'number' ? value : Number(String(value).replace(/[^\d-]/g, '')) || 0,
  )
const formatNumberOrDash = (value: number) =>
  value === 0 ? '-' : value < 0 ? `(${formatNumber(Math.abs(value))})` : formatNumber(value)
const formatNumberOrZero = (value: number) =>
  value === 0 ? '0' : value < 0 ? `(${formatNumber(Math.abs(value))})` : formatNumber(value)

const toNumber = (value: string | number) =>
  typeof value === 'number' ? value : Number(String(value).replace(/[^\d-]/g, '')) || 0

const formatReportDate = (value: string) => {
  const raw = value.trim()
  if (!raw) return ''

  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/)
  if (dmy) {
    const [, day, month, year] = dmy
    const normalizedYear = year.length === 2 ? `20${year}` : year
    return `${pad2(day)}/${pad2(month)}/${normalizedYear}`
  }

  const ymd = raw.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/)
  if (ymd) {
    const [, year, month, day] = ymd
    return `${pad2(day)}/${pad2(month)}/${year}`
  }

  const compactYmd = raw.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (compactYmd) {
    const [, year, month, day] = compactYmd
    return `${day}/${month}/${year}`
  }

  const date = new Date(raw)
  if (!Number.isNaN(date.getTime())) {
    return `${pad2(String(date.getDate()))}/${pad2(String(date.getMonth() + 1))}/${date.getFullYear()}`
  }

  return raw
}

const parseReportDateParts = (value: string) => {
  const formatted = formatReportDate(value)
  const match = formatted.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!match) return null
  const [, day, month, year] = match
  return { day, month, year, formatted }
}

const formatReportDateLong = (value: string) => {
  const parts = parseReportDateParts(value)
  if (!parts) return value
  const date = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

const compareReportDates = (a: string, b: string) => {
  const left = parseReportDateParts(a)
  const right = parseReportDateParts(b)
  if (!left || !right) {
    return a.localeCompare(b, 'id-ID', { numeric: true, sensitivity: 'base' })
  }
  return `${left.year}-${left.month}-${left.day}`.localeCompare(`${right.year}-${right.month}-${right.day}`)
}

const getPokokAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['pokok', 'pkb_pokok', 'nilai_pokok', 'jumlah_pokok', 'nominal_pokok', 'ini']))

const getDendaAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['denda', 'pkb_denda', 'nilai_denda', 'jumlah_denda', 'nominal_denda']))

const getNamaAlamatWajibPajak = (row: Record<string, unknown>) =>
  [
    getFirstValue(row, ['namabadan']),
    getFirstValue(row, ['vwau', 'alamat', 'alamatwp', 'alamat_wajib_pajak']),
  ].filter(Boolean).join('\n')

const getPerObjekPkbAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['ini', 'pkb', 'pokok_pkb', 'pkbpokok', 'pkb_pokok', 'pkb_sanksi_adm', 'pokok']))

const getPerObjekPkbDendaAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['denda', 'dendapkb', 'denda_pkb', 'pkb_denda', 'pkbdenda', 'sanksi_pkb', 'sanksipkb']))

const getPerObjekBbnKbAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['bbn', 'bbi', 'bbnkb', 'bbn_kb', 'bbnkb_pokok', 'bbnkbpokok', 'bbnkb_sanksi_adm']))

const getPerObjekBbnKbDendaAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['bbndenda', 'dbi', 'dendabbnkb', 'denda_bbnkb', 'bbnkb_denda', 'bbnkbdenda', 'denda_bbn_kb']))

const getBapSkpNoSeri = (row: Record<string, unknown>) =>
  formatNoSeri(getFirstValue(row, ['notice', 'noseri', 'no_seri', 'nomor_seri', 'nomorseri']))

const getBapSkpNoPolisi = (row: Record<string, unknown>) =>
  getFirstValue(row, ['obn', 'nopolisi', 'nopol', 'no_polisi', 'nomor_polisi', 'nomorpolisi'])

const getBapSkpNamaWajibPajak = (row: Record<string, unknown>) =>
  getFirstValue(row, ['namabadan', 'namapemilik', 'nama_pemilik', 'namawp', 'nama_wp', 'nama'])

const getSummaryAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['nilai_rp', 'nilairp', 'nilai', 'rp', 'nominal', 'jumlah', 'total', 'totalbayar', 'jumlahbayar']))

const getUplUdlAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['upl'])) + toNumber(getFirstValue(row, ['udl']))

const getPylDylAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, ['pyl'])) + toNumber(getFirstValue(row, ['dyl']))

const getFirstMetricFromRows = (
  rows: Array<Record<string, unknown>>,
  amountKeys: string[],
  fisikKeys: string[],
) => {
  const row = rows.find((item) => getFirstValue(item, amountKeys) || getFirstValue(item, fisikKeys))
  return {
    amount: row ? toNumber(getFirstValue(row, amountKeys)) : 0,
    fisik: row ? toNumber(getFirstValue(row, fisikKeys)) : 0,
  }
}

const getFirstNumberFromRows = (rows: Array<Record<string, unknown>>, keys: string[], fallback: number) => {
  const row = rows.find((item) => getFirstValue(item, keys))
  return row ? toNumber(getFirstValue(row, keys)) : fallback
}

const formatTnkFromJp = (value: string) => {
  const jp = value.trim()
  if (!jp) return ''

  const golongan = jp.match(/\bGol\s+([A-Z0-9-]+)/i)?.[1]?.toUpperCase() ?? ''
  if (golongan === 'DP') return 'DP Pribadi'
  if (golongan === 'C1') return 'C1 Pribadi'
  if (golongan === 'F') return 'F Umum'

  const code = jp.match(/\b(A-1|C-1|C1|DP|F|[A-E])\b/i)?.[1]?.toUpperCase() ?? ''
  const jenis = jp.match(/\(([^)]+)\)/)?.[1]?.trim() ?? ''
  const normalizedJenis = jenis.toLowerCase() === 'pemerintah daerah' ? 'Merah' : jenis

  return [code, normalizedJenis].filter(Boolean).join(' ')
}

const getRowTnk = (row: Record<string, unknown>) =>
  formatTnkFromJp(getFirstValue(row, ['jp'])) || getFirstValue(row, ['jnh', 'tnk', 'tnkb'])

const getPerObjekTnkName = (row: Record<string, unknown>) =>
  getFirstValue(row, ['tnk', 'jnh', 'tnkb', 'jenis_kendaraan', 'jeniskendaraan', 'jp']) ||
  getRowTnk(row) ||
  'Lainnya'

const normalizeJenisKendaraanGroupName = (value: string) =>
  value.trim().replace(/^(penerimaan\s+)?pkb\s+/i, '').trim()

const toProperCase = (value: string) =>
  value.toLowerCase().replace(/\b([a-z])/g, (letter) => letter.toUpperCase())

const formatRoBayarJenisLabel = (value: string) =>
  normalizeJenisKendaraanGroupName(toProperCase(value))
    .replace(/Pemerintah Daerah/g, 'Pemda')
    .replace(/Roda Dua/g, 'R2')
    .replace(/Roda Tiga/g, 'R3')
    .replace(/Kendaraan /g, '')
    .replace(/Sepeda/g, 'Spd')
    .replace(/Pemerintah Pusat/g, 'Pusat')

const getPerObjekJenisKendaraanGroupName = (row: Record<string, unknown>) =>
  normalizeJenisKendaraanGroupName(
    getFirstValue(row, ['jp', 'jenis_pendaftaran', 'jenispendaftaran']) ||
    [getFirstValue(row, ['tnk', 'tnkb']), getFirstValue(row, ['jnh', 'jenis_kendaraan', 'jeniskendaraan'])]
    .filter(Boolean)
    .join(' ') ||
    getPerObjekTnkName(row),
  )

const getTnkGroupName = (value: string) => value.trim().split(/\s+/)[0] || 'Lainnya'

const getTnkGroupOrder = (value: string) => {
  const normalized = getTnkGroupName(value).toUpperCase()
  const order = ['A-1', 'C-1', 'C1', 'A', 'B', 'C', 'D', 'DP', 'E', 'F']
  const index = order.indexOf(normalized)
  return index === -1 ? 999 : index
}

const getJenisKendaraanSortParts = (value: string) => {
  const normalized = normalizeJenisKendaraanGroupName(value)
  const code = normalized.match(/^(A-1|C-1|C1|DP|F|[A-E])\b/i)?.[1]?.toUpperCase() ?? ''
  const withoutCode = code ? normalized.replace(new RegExp(`^${code.replace('-', '\\-')}\\b\\s*`, 'i'), '') : normalized
  const owner = withoutCode.match(/\(([^)]+)\)/)?.[1]?.trim() ?? ''
  const jenis = withoutCode.replace(/\([^)]*\)/g, '').trim()
  const ownerOrder = ['PEMERINTAH DAERAH', 'PEMERINTAH PUSAT', 'PRIBADI', 'UMUM']
  const ownerIndex = ownerOrder.indexOf(owner.toUpperCase())

  return {
    codeOrder: getTnkGroupOrder(code || normalized),
    jenis,
    ownerOrder: ownerIndex === -1 ? 999 : ownerIndex,
    owner,
    label: normalized,
  }
}

const compareJenisKendaraanGroups = (a: string, b: string) => {
  const left = getJenisKendaraanSortParts(a)
  const right = getJenisKendaraanSortParts(b)
  if (left.codeOrder !== right.codeOrder) return left.codeOrder - right.codeOrder

  const jenisDiff = left.jenis.localeCompare(right.jenis, 'id-ID', {
    numeric: true,
    sensitivity: 'base',
  })
  if (jenisDiff !== 0) return jenisDiff

  if (left.ownerOrder !== right.ownerOrder) return left.ownerOrder - right.ownerOrder

  const ownerDiff = left.owner.localeCompare(right.owner, 'id-ID', {
    numeric: true,
    sensitivity: 'base',
  })
  if (ownerDiff !== 0) return ownerDiff

  return left.label.localeCompare(right.label, 'id-ID', {
    numeric: true,
    sensitivity: 'base',
  })
}

const formatNoSeri = (value: string) => value.trim().slice(2)

const sortRowsByNotice = (rows: Array<Record<string, unknown>>) =>
  [...rows].sort((a, b) =>
    getFirstValue(a, ['notice']).localeCompare(getFirstValue(b, ['notice']), 'id-ID', {
      numeric: true,
      sensitivity: 'base',
    }),
  )

const normalizeJphGroupName = (value: string) => value.trim().replace(/^\d+\.\s*/, '').trim()

const getJphGroupOrder = (value: string) => {
  const normalized = normalizeJphGroupName(value).toUpperCase()
  if (normalized.includes('PKB') && !normalized.includes('BBN')) return 10
  if (normalized.includes('BBN') && (normalized.includes('II') || normalized.includes(' 2') || normalized.endsWith('2'))) return 30
  if (normalized.includes('BBN')) return 20
  if (normalized.includes('SWDKLLJ')) return 40
  if (normalized.includes('IWKBU')) return 50
  if (normalized.includes('PNBP') && normalized.includes('PENERBITAN STNK')) return 60
  if (normalized.includes('PNBP') && normalized.includes('PERPANJANGAN STNK')) return 61
  if (normalized.includes('PNBP') && normalized.includes('PENERBITAN TNKB')) return 62
  if (normalized.includes('PNBP')) return 69
  return 999
}

const formatJphGroupTitle = (value: string) => {
  const jph = normalizeJphGroupName(value)
  if (!jph) return 'Penerimaan'
  return jph.toLowerCase().startsWith('penerimaan') ? jph : `Penerimaan ${jph}`
}

const isPnbpGroup = (value: string) => {
  const normalized = normalizeJphGroupName(value).toUpperCase()
  return normalized.includes('PNBP')
}

const isPkbBbnGroup = (value: string) => {
  const normalized = normalizeJphGroupName(value).toUpperCase()
  return !normalized.includes('PNBP') && (normalized.includes('PKB') || normalized.includes('BBN'))
}

const getFisikReportLabel = (row: Record<string, unknown>, fallbackIndex: number) =>
  getFirstValue(row, [
    'uraian',
    'jph',
    'jns',
    'jenis',
    'jenis_kendaraan',
    'jeniskendaraan',
    'jp',
    'tnk',
    'wilayah',
    'lokasi',
    'namarek',
    'nama_rekening',
    'rek',
    'kdrek',
  ]) || `Data ${fallbackIndex + 1}`

const getFisikReportFisik = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, [
    'fisik',
    'jumlah_fisik',
    'jumlahfisik',
    'jmlfisik',
    'jml_fisik',
    'jml',
    'jumlah',
    'unit',
  ]))

const getFisikReportAmount = (row: Record<string, unknown>) =>
  toNumber(getFirstValue(row, [
    'nilai',
    'nilai_rp',
    'nilairp',
    'rp',
    'nominal',
    'total',
    'jumlah_rp',
    'jumlahrp',
    'jumlahbayar',
    'totalbayar',
    'pokok',
    'ini',
  ]))

const monthNames = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
]

const getReportMonthIndex = (row: Record<string, unknown>) => {
  const raw = getFirstValue(row, ['bl', 'bulan', 'bln', 'month', 'periode', 'tanggal', 'tglbayar'])
  if (!raw) return -1
  const digitText = String(raw).replace(/[^\d]/g, '')
  if (digitText.length >= 6) {
    const monthFromYearMonth = Number(digitText.slice(4, 6))
    if (Number.isFinite(monthFromYearMonth) && monthFromYearMonth >= 1 && monthFromYearMonth <= 12) {
      return monthFromYearMonth - 1
    }
  }
  const numeric = Number(digitText)
  if (Number.isFinite(numeric) && numeric >= 1 && numeric <= 12) return numeric - 1
  const upper = raw.toUpperCase()
  return monthNames.findIndex((monthName) => upper.includes(monthName))
}

const getFisikCategory = (row: Record<string, unknown>) => {
  const label = getFisikReportLabel(row, 0).toUpperCase()
  if (label.includes('ALAT') && label.includes('BERAT')) return 'heavy'
  if (label.includes('R4') || label.includes('R6')) return 'r4'
  if (label.includes('R2') || label.includes('R3')) return 'r2'
  return ''
}

const getFisikValueFromRow = (row: Record<string, unknown>, keys: string[]) =>
  toNumber(getFirstValue(row, keys))

const getMonthlyFisikMetric = (
  rows: Array<Record<string, unknown>>,
  monthIndex: number,
  category: 'r2' | 'r4' | 'heavy' | 'total',
  metric: 'unit' | 'amount',
): number => {
  const rowsWithMonth = rows.filter((row) => getReportMonthIndex(row) === monthIndex)
  const monthRows = rowsWithMonth.length > 0 ? rowsWithMonth : rows[monthIndex] ? [rows[monthIndex]] : []
  const metricKeys =
    category === 'r2'
      ? metric === 'unit'
        ? ['u23', 'r2r3_unit', 'unit_r2_r3', 'unitr2r3', 'r2_unit', 'unit_r2', 'unitr2', 'r2', 'r3', 'fr2', 'fr3']
        : ['n23', 'r2r3_realisasi', 'realisasi_r2_r3', 'nilair2r3', 'r2_realisasi', 'realisasi_r2', 'nilair2', 'rpr2']
      : category === 'r4'
      ? metric === 'unit'
        ? ['u46', 'r4r6_unit', 'unit_r4_r6', 'unitr4r6', 'r4_unit', 'unit_r4', 'unitr4', 'r4', 'r6', 'fr4', 'fr6']
        : ['n46', 'r4r6_realisasi', 'realisasi_r4_r6', 'nilair4r6', 'r4_realisasi', 'realisasi_r4', 'nilair4', 'rpr4']
      : category === 'heavy'
      ? metric === 'unit'
        ? ['uab', 'alatberat_unit', 'unit_alat_berat', 'unitalatberat', 'alat_berat_unit', 'unit_ab', 'unitab', 'ab']
        : ['nab', 'alatberat_realisasi', 'realisasi_alat_berat', 'nilaialatberat', 'alat_berat_realisasi', 'nilai_ab', 'rpab']
      : metric === 'unit'
      ? ['total_unit', 'unit_total', 'jumunit', 'jumlah_unit', 'jumlahunit', 'totalfisik', 'fisik']
      : ['total_realisasi', 'realisasi_total', 'jumrealisasi', 'jumlah_realisasi', 'jumlahrealisasi', 'total', 'nilai']

  const directValue = monthRows.reduce((sum, row) => sum + getFisikValueFromRow(row, metricKeys), 0)
  if (directValue > 0) return directValue
  if (category === 'total') {
    return (['r2', 'r4', 'heavy'] as const).reduce<number>(
      (sum, item) => sum + getMonthlyFisikMetric(rows, monthIndex, item, metric),
      0,
    )
  }

  return monthRows
    .filter((row) => getFisikCategory(row) === category)
    .reduce((sum, row) => sum + (metric === 'unit' ? getFisikReportFisik(row) : getFisikReportAmount(row)), 0)
}

const getRoBayarLabel = (row: Record<string, unknown>, fallbackIndex: number) =>
  formatRoBayarJenisLabel(
    getFirstValue(row, [
      'jns',
      'kendaraan',
      'rekeningobyek',
      'rekening_obyek',
      'obyek',
      'objek',
      'jp',
      'jenis_kendaraan',
      'jeniskendaraan',
      'jnh',
      'uraian',
      'namarek',
      'nama_rekening',
    ]) || `Data ${fallbackIndex + 1}`,
  )

const getRoBayarGroupName = (row: Record<string, unknown>) =>
  getFirstValue(row, ['grp', 'group', 'kelompok']).trim()

const getRoBayarRek = (row: Record<string, unknown>) =>
  getFirstValue(row, ['rek', 'kdrek', 'kode_rekening', 'koderek'])

const getRoBayarGroupOrder = (groupName: string) => {
  const normalized = groupName.trim().toUpperCase().replace(/\s+/g, '').replace(/-/g, '')
  if (!normalized) return 0
  if (normalized === 'PKB') return 1
  if (normalized === 'BBNKB') return 2
  return 99
}

const getRoBayarGroupDisplayName = (groupName: string) => {
  const normalized = groupName.trim().toUpperCase().replace(/\s+/g, '').replace(/-/g, '')
  if (!normalized) return 'Kendaraan'
  if (normalized === 'M') return 'Kendaraan'
  if (normalized === 'PKB') return 'PKB'
  if (normalized === 'BBNKB') return 'BBN-KB'
  return groupName
}

const getRoBayarSummaryLabels = (groupName: string): [string, string] => {
  const displayName = getRoBayarGroupDisplayName(groupName)
  if (displayName === 'PKB' || displayName === 'BBN-KB') {
    return [`Pokok ${displayName}`, `Denda ${displayName}`]
  }
  return ['Realisasi (Rp)', 'Fisik Kendaraan']
}

const compareRoBayarRowsByRek = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  getRoBayarRek(a).localeCompare(getRoBayarRek(b), 'id-ID', {
    numeric: true,
    sensitivity: 'base',
  })

const getRoBayarAmount = (row: Record<string, unknown>) =>
  getFisikValueFromRow(row, ['n', 'nilai', 'realisasi', 'nilai_rp', 'nilairp', 'rp', 'nominal', 'total'])

const getRoBayarUnit = (row: Record<string, unknown>) =>
  getFisikValueFromRow(row, ['u', 'unit', 'fisik', 'jumlah_fisik', 'jumlahfisik'])

const getRoBayarMonthlyAmount = (row: Record<string, unknown>, monthIndex: number) => {
  const month = String(monthIndex + 1)
  const paddedMonth = pad2(month)
  return getFisikValueFromRow(row, [
    `r${paddedMonth}`,
    `r${month}`,
    `nilai${month}`,
    `nilai${paddedMonth}`,
    `realisasi${month}`,
    `realisasi${paddedMonth}`,
  ])
}

const getRoBayarMonthlyUnit = (row: Record<string, unknown>, monthIndex: number) => {
  const month = String(monthIndex + 1)
  const paddedMonth = pad2(month)
  return getFisikValueFromRow(row, [
    `n${paddedMonth}`,
    `n${month}`,
    `u${month}`,
    `u${paddedMonth}`,
    `unit${month}`,
    `unit${paddedMonth}`,
    `fisik${month}`,
    `fisik${paddedMonth}`,
  ])
}

const getRoRegistrasiBbnMonthlyAmount = (row: Record<string, unknown>, monthIndex: number, bbnLevel: 1 | 2) => {
  const paddedMonth = pad2(String(monthIndex + 1))
  return getFisikValueFromRow(row, [`n${bbnLevel}${paddedMonth}`])
}

const getRoRegistrasiBbnMonthlyUnit = (row: Record<string, unknown>, monthIndex: number, bbnLevel: 1 | 2) => {
  const paddedMonth = pad2(String(monthIndex + 1))
  return getFisikValueFromRow(row, [`b${bbnLevel}${paddedMonth}`])
}

const getKendaraanBaruLabel = (row: Record<string, unknown>, fallbackIndex: number) =>
  formatRoBayarJenisLabel(
    getFirstValue(row, [
      'jns',
      'jenis',
      'jenis_kendaraan',
      'jeniskendaraan',
      'kendaraan',
      'jp',
      'uraian',
    ]) || `Data ${fallbackIndex + 1}`,
  )

const getKendaraanBaruCategory = (label: string) => {
  const normalized = label.toUpperCase()
  if (normalized.includes('MICROBUS') || normalized.includes('BUS')) return 'Mobil Bus'
  if (normalized.includes('PICK UP') || normalized.includes('TRUCK')) return 'Mobil Beban'
  if (normalized.includes('SPD MOTOR') || normalized.includes('SEPEDA MOTOR') || normalized.includes('MOTOR')) return 'Sepeda Motor'
  return 'Umum/Pribadi'
}

const getKendaraanBaruCategoryOrder = (category: string) => {
  const order = ['Umum/Pribadi', 'Mobil Bus', 'Mobil Beban', 'Sepeda Motor']
  const index = order.indexOf(category)
  return index === -1 ? 99 : index
}

const getKendaraanBaruRowYear = (row: Record<string, unknown>) => {
  const rawYear = getFirstValue(row, ['tahun', 'thn', 'year'])
  if (/^\d{4}$/.test(rawYear)) return rawYear
  const bl = getFirstValue(row, ['bl', 'bulan', 'periode'])
  if (/^\d{6}$/.test(bl)) return bl.slice(0, 4)
  return ''
}

const getKendaraanBaruAmount = (row: Record<string, unknown>) =>
  getFisikValueFromRow(row, ['realisasi', 'nilai', 'nilai_rp', 'nilairp', 'rp', 'nominal', 'jumlah', 'total', 'n', 'r'])

const getKendaraanBaruUnit = (row: Record<string, unknown>) =>
  getFisikValueFromRow(row, ['fisik', 'unit', 'jumlah_fisik', 'jumlahfisik', 'jmlfisik', 'jml_fisik', 'b', 'u'])

const getKendaraanBaruYearAmount = (row: Record<string, unknown>, year: string, position: 'current' | 'previous') =>
  getFisikValueFromRow(row, [
    `realisasi${year}`,
    `nilai${year}`,
    `rp${year}`,
    `n${year}`,
    `r${year}`,
    position === 'current' ? 'realisasi_ini' : 'realisasi_lalu',
    position === 'current' ? 'nilai_ini' : 'nilai_lalu',
    position === 'current' ? 'rp_ini' : 'rp_lalu',
    position === 'current' ? 'r_ini' : 'r_lalu',
    position === 'current' ? 'r1' : 'r2',
    position === 'current' ? 'n1' : 'n2',
    position === 'previous' ? 'rlalu' : 'rini',
  ])

const getKendaraanBaruYearUnit = (row: Record<string, unknown>, year: string, position: 'current' | 'previous') =>
  getFisikValueFromRow(row, [
    `fisik${year}`,
    `unit${year}`,
    `b${year}`,
    `u${year}`,
    position === 'current' ? 'fisik_ini' : 'fisik_lalu',
    position === 'current' ? 'unit_ini' : 'unit_lalu',
    position === 'current' ? 'b_ini' : 'b_lalu',
    position === 'current' ? 'u_ini' : 'u_lalu',
    position === 'current' ? 'b1' : 'b2',
    position === 'current' ? 'u1' : 'u2',
    position === 'previous' ? 'blalu' : 'bini',
  ])

const formatTanggalPanjang = (value: string) => {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

const formatBulanTahun = (value: string) => {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  })
}

const getPreviousDateValue = (value: string) => {
  const d = new Date(`${value}T00:00:00`)
  if (Number.isNaN(d.getTime())) return value
  d.setDate(d.getDate() - 1)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const countUniqueNotice = (rows: Array<Record<string, unknown>>) => {
  const notices = new Set<string>()
  rows.forEach((row, index) => {
    const notice = getFirstValue(row, ['notice']) || `row-${index}`
    notices.add(notice)
  })
  return notices.size
}

const countExistingUniqueNotice = (rows: Array<Record<string, unknown>>) => {
  const notices = new Set<string>()
  rows.forEach((row) => {
    const notice = getFirstValue(row, ['notice'])
    if (notice) notices.add(notice)
  })
  return notices.size
}

const countUniqueDendaNotice = (rows: Array<Record<string, unknown>>) =>
  countUniqueNotice(rows.filter((row) => getDendaAmount(row) > 0))

const countUniquePokokNotice = (rows: Array<Record<string, unknown>>) =>
  countUniqueNotice(rows.filter((row) => getPokokAmount(row) > 0))

const formatFilterStatusTitle = (value: string) => {
  if (value === '0') return 'BANK PERSEPSI'
  if (value === '1') return 'NON BANK PERSEPSI'
  return 'SEMUA DATA'
}

const drawReportHeader = (
  doc: jsPDF,
  pageWidth: number,
  title: string,
  filterStatus: string,
  selectedUptLabel: string,
  tanggalPenerimaan: string,
  bendaharaLabel: string,
) => {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('PEMERINTAH PROVINSI MALUKU UTARA', pageWidth / 2, 20, { align: 'center' })
  doc.text('BUKU REKAPITULASI PENERIMAAN HARIAN', pageWidth / 2, 31, { align: 'center' })
  doc.text(`( ${formatFilterStatusTitle(filterStatus)} )`, pageWidth / 2, 42, { align: 'center' })
  doc.text(title.toUpperCase(), pageWidth / 2, 62, { align: 'center' })

  doc.setFontSize(8)
  doc.text('UPTD SAMSAT Penerima', DETAIL_TABLE_MARGIN_X, 96)
  doc.text(`: ${selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat'}`, DETAIL_TABLE_MARGIN_X + 170, 96)
  doc.text('Tanggal Penerimaan', DETAIL_TABLE_MARGIN_X, 108)
  doc.text(`: ${formatTanggalPanjang(tanggalPenerimaan)}`, DETAIL_TABLE_MARGIN_X + 170, 108)
  doc.text('Bendahara Penerima', DETAIL_TABLE_MARGIN_X, 120)
  doc.text(`: ${bendaharaLabel}`, DETAIL_TABLE_MARGIN_X + 170, 120)
}

const drawSummaryHeader = (
  doc: jsPDF,
  pageWidth: number,
  title: string,
  filterStatus: string,
  selectedUptLabel: string,
  tanggalPenerimaan: string,
  bendaharaLabel: string,
  hideMetadata = false,
) => {
  const tableLeft = Math.max(SUMMARY_TABLE_LEFT, (pageWidth - SUMMARY_TABLE_WIDTH) / 2)
  const labelX = tableLeft
  const colonX = tableLeft + 108
  const valueX = colonX + 8

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(SUMMARY_TABLE_FONT_SIZE)
  doc.text('PEMERINTAH PROVINSI MALUKU UTARA', pageWidth / 2, 22, { align: 'center' })
  doc.text('BUKU REKAPITULASI PENERIMAAN HARIAN', pageWidth / 2, 32, { align: 'center' })
  doc.text(`( ${formatFilterStatusTitle(filterStatus)} )`, pageWidth / 2, 42, { align: 'center' })
  doc.text(title.toUpperCase(), pageWidth / 2, 64, { align: 'center' })

  if (hideMetadata) return

  doc.setFontSize(SUMMARY_TABLE_FONT_SIZE)
  doc.text('UPTD SAMSAT Penerima', labelX, 86)
  doc.text(':', colonX, 86)
  doc.text(selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat', valueX, 86)
  doc.text('Tanggal Penerimaan', labelX, 97)
  doc.text(':', colonX, 97)
  doc.text(formatTanggalPanjang(tanggalPenerimaan), valueX, 97)
  doc.text('Bendahara Penerima', labelX, 108)
  doc.text(':', colonX, 108)
  doc.text(bendaharaLabel, valueX, 108)
}

export const SetoranRekapPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const periodeInputRef = useRef<HTMLInputElement | null>(null)
  const bapTanggalInputRef = useRef<HTMLInputElement | null>(null)
  const now = new Date()

  const [laporanPeriode, setLaporanPeriode] = useState('harian')
  const [selectedDate, setSelectedDate] = useState(getTodayDateValue)
  const [bapBeritaAcara, setBapBeritaAcara] = useState('')
  const [bapTanggal, setBapTanggal] = useState(getTodayDateValue)
  const [bapNomorSeriAwal, setBapNomorSeriAwal] = useState('')
  const [bapNomorSeriAkhir, setBapNomorSeriAkhir] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [isPerObjek, setIsPerObjek] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1))
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()))
  const [lokasiBayar, setLokasiBayar] = useState('lokasi_bayar')
  const [isSkpLuarWilayah, setIsSkpLuarWilayah] = useState(false)
  const [jenisPenerimaan, setJenisPenerimaan] = useState('S')
  const [uptOptions, setUptOptions] = useState<MasterUptRead[]>([])
  const [selectedUptId, setSelectedUptId] = useState('')
  const [mengetahuiOptions] = useState<BendaharaOption[]>([
    { value: '', label: '- Mengetahui -' },
    { value: 'ditlantas', label: 'DITLANTAS' },
    { value: 'iman_zulfikar_radjaloa', label: 'Iman Zulfikar Radjaloa' },
    { value: 'syahril_ismail', label: 'SYAHRIL ISMAIL' },
  ])
  const [bendaharaOptions, setBendaharaOptions] = useState<BendaharaOption[]>([
    { value: '', label: '- Bendahara -' },
  ])
  const [selectedMengetahui, setSelectedMengetahui] = useState('')
  const [selectedBendahara, setSelectedBendahara] = useState('')
  const [paperSize, setPaperSize] = useState('Legal')
  const [reportFormat, setReportFormat] = useState('pdf')
  const [reportLoading, setReportLoading] = useState(false)

  const wilayahModeValues = [
    'rekap_bayar',
    'rekap_registrasi',
    'ro_bayar',
    'ro_registrasi',
    'jenis_kendaraan',
    'kendaraan_baru',
  ]

  const bulananCheckboxLabel = (() => {
    if (lokasiBayar === 'lokasi_registrasi') return 'Bayar Luar Wilayah'
    if (wilayahModeValues.includes(lokasiBayar)) return 'Semua Wilayah'
    return 'SKP Luar Wilayah'
  })()

  const isRekapByWilayah = wilayahModeValues.includes(lokasiBayar)
  const activeIsPerObjek = laporanPeriode === 'harian' && isPerObjek
  const shouldShowBulananCheckbox = !isRekapByWilayah
  const shouldHideFilterStatus =
    laporanPeriode === 'bap_skp' || activeIsPerObjek || isRekapByWilayah || (laporanPeriode === 'bulanan' && isSkpLuarWilayah)

  const inputSurfaceClass = isDarkMode
    ? 'bg-slate-900 border-slate-500 text-slate-100'
    : 'bg-white border-gray-300 text-gray-800'

  const sideLabelClass = isDarkMode
    ? 'border-slate-600 bg-slate-700 text-slate-100'
    : 'border-gray-300 bg-gray-100 text-gray-800'

  const selectedUptLabel = useMemo(
    () => uptOptions.find((item) => String(item.idupt) === selectedUptId)?.nmupt ?? '',
    [uptOptions, selectedUptId],
  )
  const selectedJenisPenerimaanTitle = useMemo(
    () =>
      jenisPenerimaanOptions.find((item) => item.value === jenisPenerimaan)?.reportTitle ??
      'Penerimaan Provinsi dan Opsen',
    [jenisPenerimaan],
  )

  useEffect(() => {
    const controller = new AbortController()

    const loadWilayah = async () => {
      try {
        const auth = getStoredAuth()
        if (!auth) {
          setUptOptions([])
          return
        }

        const mapped = (await masterUptApi.list(auth, undefined, { signal: controller.signal }))
          .filter((item): item is MasterUptRead => Number.isFinite(Number(item.idupt)))
        setUptOptions(mapped)
      } catch {
        setUptOptions([])
      }
    }

    void loadWilayah()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    const loadBendahara = async () => {
      setSelectedBendahara('')

      if (!selectedUptId) {
        setBendaharaOptions([{ value: '', label: '- Bendahara -' }])
        return
      }

      try {
        const auth = getStoredAuth()
        if (!auth) {
          setBendaharaOptions([{ value: '', label: '- Bendahara -' }])
          return
        }

        const rows = await masterBendaharaApi.listByIdupt(auth, { idupt: selectedUptId }, { signal: controller.signal })
        const mapped = rows
          .map((row): BendaharaOption | null => {
            const idpegawai = getFirstValue(row, ['idpegawai', 'pegawai_id', 'id_pegawai'])
            if (!idpegawai) return null
            const idbend = getFirstValue(row, ['idbend', 'id'])
            const nip = getFirstValue(row, ['pegawai_nip', 'nip', 'uid', 'uidpegawai'])
            const label =
              getFirstValue(row, ['pegawai_nama', 'nama_pegawai', 'namapegawai', 'nama', 'namarek']) ||
              `Pegawai ${idpegawai}`
            return { value: idpegawai, label, idbend, nip }
          })
          .filter((item): item is BendaharaOption => Boolean(item))

        setBendaharaOptions([{ value: '', label: '- Bendahara -' }, ...mapped])
      } catch {
        if (!controller.signal.aborted) {
          setBendaharaOptions([{ value: '', label: '- Bendahara -' }])
        }
      }
    }

    void loadBendahara()
    return () => controller.abort()
  }, [selectedUptId])

  useEffect(() => {
    const exists = bendaharaOptions.some((option) => option.value === selectedBendahara)
    if (!exists) {
      setSelectedBendahara('')
    }
  }, [bendaharaOptions, selectedBendahara])

  const handleCetakData = async () => {
    if (!selectedBendahara) {
      window.alert('Pilih Bendahara terlebih dahulu.')
      return
    }

    setReportLoading(true)
    try {
      const auth = getStoredAuth()
      if (!auth) {
        window.alert('Belum login (token tidak ditemukan).')
        return
      }

      const createReportParams = (pCek: string, pHarini: string): RekapPenerimaanParams => {
        const reportParams: RekapPenerimaanParams = {
          p_idtahu: `${jenisPenerimaan}${selectedBendahara}`,
          p_idpegawai: selectedBendahara,
          p_badan: selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat',
          p_pemda: 'Provinsi Maluku Utara',
          p_alamat: laporanPeriode === 'bap_skp' ? bapBeritaAcara : shouldHideFilterStatus ? '' : filterStatus,
          p_telepon: laporanPeriode === 'bap_skp' ? bapTanggal : '',
          p_kota: 'Sofifi',
          p_harini: pHarini,
        }
        if (laporanPeriode === 'bap_skp') {
          const bapYearPrefix = selectedYear.slice(-2)
          reportParams.p_awal = `${bapYearPrefix}${bapNomorSeriAwal}`
          reportParams.p_akhir = `${bapYearPrefix}${bapNomorSeriAkhir}`
        }
        if (pCek) {
          reportParams.p_cek = pCek
        }
        return reportParams
      }
      const tanggalPenerimaan =
        laporanPeriode === 'bulanan' ? `${selectedYear}-${pad2(selectedMonth)}-01` : selectedDate
      const pCek =
        laporanPeriode === 'harian'
          ? 'H'
          : laporanPeriode === 'bulanan' && lokasiBayar === 'lokasi_bayar'
          ? isSkpLuarWilayah ? 'L' : ''
          : laporanPeriode === 'bulanan' && lokasiBayar === 'lokasi_registrasi'
          ? isSkpLuarWilayah ? 'O' : 'W'
          : laporanPeriode === 'bulanan' && lokasiBayar === 'rekap_registrasi'
          ? 'B'
          : laporanPeriode === 'bulanan' && lokasiBayar === 'ro_registrasi'
          ? 'E'
          : laporanPeriode === 'bulanan' && lokasiBayar === 'ro_bayar'
          ? 'K'
          : laporanPeriode === 'bulanan' && lokasiBayar === 'jenis_kendaraan'
          ? 'M'
          : laporanPeriode === 'bulanan'
          ? 'B'
          : 'S'
      const reportParams = createReportParams(pCek, tanggalPenerimaan)
      const isBulananFisikEndpoint =
        laporanPeriode === 'bulanan' && ['rekap_bayar', 'ro_bayar', 'jenis_kendaraan'].includes(lokasiBayar)
      const isBulananRegistrasiEndpoint =
        laporanPeriode === 'bulanan' && ['rekap_registrasi', 'ro_registrasi'].includes(lokasiBayar)
      const isBulananRekapRegistrasiEndpoint =
        laporanPeriode === 'bulanan' && lokasiBayar === 'rekap_registrasi'
      const isBulananRoRegistrasiEndpoint =
        laporanPeriode === 'bulanan' && lokasiBayar === 'ro_registrasi'
      const isBulananPortraitRekapEndpoint =
        laporanPeriode === 'bulanan' && ['rekap_bayar', 'rekap_registrasi', 'kendaraan_baru'].includes(lokasiBayar)
      const response = laporanPeriode === 'bap_skp'
        ? await reportApi.rekapPenerimaanSkpd(auth, reportParams)
        : activeIsPerObjek
        ? await reportApi.rekapPenerimaanHari(auth, reportParams)
        : isBulananFisikEndpoint
        ? await reportApi.rekapPenerimaanFisik(auth, reportParams)
        : isBulananRegistrasiEndpoint
        ? await reportApi.rekapPenerimaanReg(auth, reportParams)
        : laporanPeriode === 'bulanan'
        ? await reportApi.rekapPenerimaanBulan(auth, reportParams)
        : await reportApi.rekapPenerimaan(auth, reportParams)
      const rows = rowsFromResponse(response)

      if (reportFormat === 'xlsx') {
        const worksheet = XLSX.utils.json_to_sheet(rows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Penerimaan')
        XLSX.writeFile(workbook, `rekap-penerimaan-${Date.now()}.xlsx`)
        return
      }

      let cumulativePreviousRows: Array<Record<string, unknown>> = []
      let cumulativeCurrentRows: Array<Record<string, unknown>> = []
      let cumulativePreviousSummaryRows: Array<Record<string, unknown>> = []
      let cumulativeCurrentSummaryRows: Array<Record<string, unknown>> = []
      if (laporanPeriode === 'harian' && !activeIsPerObjek) {
        const previousDate = getPreviousDateValue(tanggalPenerimaan)
        try {
          const [previousResponse, currentResponse] = await Promise.all([
            reportApi.rekapPenerimaan(auth, createReportParams('S', previousDate)),
            reportApi.rekapPenerimaan(auth, createReportParams('S', tanggalPenerimaan)),
          ])
          cumulativePreviousRows = rowsFromResponse(previousResponse)
          cumulativeCurrentRows = rowsFromResponse(currentResponse)
          cumulativePreviousSummaryRows = allRowsFromResponse(previousResponse)
          cumulativeCurrentSummaryRows = allRowsFromResponse(currentResponse)
        } catch (error) {
          console.warn('Gagal mengambil data kumulatif rekap penerimaan', error)
        }
      }

      const doc = new jsPDF({
        orientation: laporanPeriode === 'bap_skp' || activeIsPerObjek || (laporanPeriode === 'bulanan' && !isBulananPortraitRekapEndpoint) ? 'landscape' : 'portrait',
        unit: 'pt',
        format: getPdfFormat(paperSize),
      })
      const pageWidth = doc.internal.pageSize.getWidth()
      const pageHeight = doc.internal.pageSize.getHeight()
      const tableStartY = 134
      const tableStartYWithoutHeader = 40
      const summaryStartY = 122
      const tableTopMargin = 38
      const pageTableStartY: Record<number, number> = {}
      const detailHeaderPages = new Set<number>()
      const pagesWithoutPageNumber = new Set<number>()

      const selectedBendaharaOption = bendaharaOptions.find((x) => x.value === selectedBendahara)
      const bendaharaLabel = selectedBendaharaOption?.label || '-'
      const bendaharaNip = selectedBendaharaOption?.nip || ''
      const mengetahuiLabel =
        mengetahuiOptions.find((x) => x.value === selectedMengetahui)?.label || bendaharaLabel

      const sortedRows = sortRowsByNotice(rows)
      const rowsByJph = new Map<string, Array<Record<string, unknown>>>()
      sortedRows.forEach((row) => {
        const jph = normalizeJphGroupName(getFirstValue(row, ['jph'])) || 'Lainnya'
        rowsByJph.set(jph, [...(rowsByJph.get(jph) ?? []), row])
      })
      const orderedGroups = Array.from(rowsByJph.entries()).sort(([a], [b]) => {
        const orderDiff = getJphGroupOrder(a) - getJphGroupOrder(b)
        if (orderDiff !== 0) return orderDiff
        return a.localeCompare(b, 'id-ID', { numeric: true, sensitivity: 'base' })
      })

      if (laporanPeriode === 'bap_skp') {
        const bapYearPrefix = selectedYear.slice(-2)
        const nomorSeriAwal = `${bapYearPrefix}${bapNomorSeriAwal}`
        const nomorSeriAkhir = `${bapYearPrefix}${bapNomorSeriAkhir}`
        let totalPkbPokok = 0
        let totalPkbDenda = 0
        let totalBbnPokok = 0
        let totalBbnDenda = 0
        const tableRows: TableCell[][] = sortedRows.length > 0
          ? sortedRows.map((row, index) => {
            const pkbPokok = getPerObjekPkbAmount(row)
            const pkbDenda = getPerObjekPkbDendaAmount(row)
            const bbnPokok = getPerObjekBbnKbAmount(row)
            const bbnDenda = getPerObjekBbnKbDendaAmount(row)
            const pkbJumlah = pkbPokok + pkbDenda
            const bbnJumlah = bbnPokok + bbnDenda
            const jumlah = pkbJumlah + bbnJumlah
            totalPkbPokok += pkbPokok
            totalPkbDenda += pkbDenda
            totalBbnPokok += bbnPokok
            totalBbnDenda += bbnDenda
            return [
              String(index + 1),
              getBapSkpNoSeri(row),
              { content: getBapSkpNoPolisi(row), styles: { fontStyle: 'bold' } },
              getBapSkpNamaWajibPajak(row),
              { content: formatNumberOrDash(pkbPokok), styles: { halign: 'right' } },
              { content: formatNumberOrDash(pkbDenda), styles: { halign: 'right' } },
              { content: formatNumberOrDash(pkbJumlah), styles: { halign: 'right', fontStyle: 'bold' } },
              { content: formatNumberOrDash(bbnPokok), styles: { halign: 'right' } },
              { content: formatNumberOrDash(bbnDenda), styles: { halign: 'right' } },
              { content: formatNumberOrDash(bbnJumlah), styles: { halign: 'right', fontStyle: 'bold' } },
              { content: formatNumberOrDash(jumlah), styles: { halign: 'right', fontStyle: 'bold' } },
            ]
          })
          : [[
            '',
            '',
            '',
            'Data tidak tersedia',
            '-',
            '-',
            '-',
            '-',
            '-',
            '-',
            '-',
          ]]
        const totalPkbJumlah = totalPkbPokok + totalPkbDenda
        const totalBbnJumlah = totalBbnPokok + totalBbnDenda
        tableRows.push([
          { content: 'JUMLAH TOTAL', colSpan: 4, styles: { halign: 'center', fontStyle: 'bold' } },
          { content: formatNumberOrDash(totalPkbPokok), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNumberOrDash(totalPkbDenda), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNumberOrDash(totalPkbJumlah), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNumberOrDash(totalBbnPokok), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNumberOrDash(totalBbnDenda), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNumberOrDash(totalBbnJumlah), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNumberOrDash(totalPkbJumlah + totalBbnJumlah), styles: { halign: 'right', fontStyle: 'bold' } },
        ])

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.text('PEMERINTAH PROVINSI MALUKU UTARA', pageWidth / 2, 24, { align: 'center' })
        doc.text(`PENGGUNAAN SKPD PERIODE TAHUN ${selectedYear}`, pageWidth / 2, 36, { align: 'center' })
        doc.text(`NOMOR SERI : ${nomorSeriAwal} S.D. ${nomorSeriAkhir}`, pageWidth / 2, 48, { align: 'center' })
        doc.text(selectedJenisPenerimaanTitle.toUpperCase(), pageWidth / 2, 72, { align: 'center' })
        doc.text('BERDASARKAN BERITA ACARA PENYERAHAN', pageWidth / 2, 96, { align: 'center' })
        doc.text(`NOMOR : ${bapBeritaAcara || '-'}`, pageWidth / 2, 108, { align: 'center' })
        doc.text(`TANGGAL : ${formatTanggalPanjang(bapTanggal).toUpperCase()}`, pageWidth / 2, 120, { align: 'center' })

        autoTable(doc, {
          startY: 150,
          head: [
            [
              'No.',
              'Nomor Seri\nSKP',
              'Nomor\nPolisi',
              'Nama Wajib Pajak',
              'PKB\nPokok',
              'PKB\nDenda',
              'PKB\nPokok + Denda',
              'BBN-KB\nPokok',
              'BBN-KB\nDenda',
              'BBN-KB\nPokok + Denda',
              'JUMLAH',
            ],
            ['1', '2', '3', '4', '5', '6', '7 = (5+6)', '8', '9', '10 = (8+9)', '11 = (7+10)'],
          ],
          body: tableRows,
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 6.8,
            cellPadding: { top: 2, right: 2, bottom: 2, left: 2 },
            lineWidth: 0.25,
            lineColor: [70, 70, 70],
            textColor: [20, 20, 20],
            valign: 'middle',
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [20, 20, 20],
            fontStyle: 'bold',
            halign: 'center',
            valign: 'middle',
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 28 },
            1: { halign: 'center', cellWidth: 58 },
            2: { halign: 'center', cellWidth: 58 },
            3: { cellWidth: pageWidth - 694 },
            4: { halign: 'right', cellWidth: 70 },
            5: { halign: 'right', cellWidth: 70 },
            6: { halign: 'right', cellWidth: 78 },
            7: { halign: 'right', cellWidth: 70 },
            8: { halign: 'right', cellWidth: 70 },
            9: { halign: 'right', cellWidth: 78 },
            10: { halign: 'right', cellWidth: 70 },
          },
          margin: { left: 32, right: 32, bottom: 28, top: 28 },
        })

        const bapState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
        const lastY = bapState.lastAutoTable?.finalY ?? 150
        const signatureY = lastY + 36 > pageHeight - 82 ? 62 : lastY + 36
        if (lastY + 36 > pageHeight - 82) doc.addPage(getPdfFormat(paperSize), 'landscape')
        doc.setPage(doc.getNumberOfPages())
        const leftSignatureX = 170
        const rightSignatureX = pageWidth - 170
        const signatureNameY = signatureY + 48
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text('Mengetahui', leftSignatureX, signatureY, { align: 'center' })
        doc.text(`Ternate, ${formatTanggalPanjang(bapTanggal)}`, rightSignatureX, signatureY - 12, { align: 'center' })
        doc.text('Bendahara Penerima', rightSignatureX, signatureY, { align: 'center' })
        doc.setFont('helvetica', 'bold')
        doc.text(mengetahuiLabel.toUpperCase(), leftSignatureX, signatureNameY, { align: 'center' })
        doc.text(bendaharaLabel.toUpperCase(), rightSignatureX, signatureNameY, { align: 'center' })
        doc.setLineWidth(0.35)
        doc.line(leftSignatureX - 46, signatureNameY + 2, leftSignatureX + 46, signatureNameY + 2)
        doc.line(rightSignatureX - 46, signatureNameY + 2, rightSignatureX + 46, signatureNameY + 2)
        doc.setFont('helvetica', 'normal')
        doc.text('Pengatur Tk I I/d', leftSignatureX, signatureNameY + 12, { align: 'center' })
        doc.text('Pengatur Tk I I/d', rightSignatureX, signatureNameY + 12, { align: 'center' })
        doc.text(`NIP. ${bendaharaNip}`, leftSignatureX, signatureNameY + 24, { align: 'center' })
        doc.text(`NIP. ${bendaharaNip}`, rightSignatureX, signatureNameY + 24, { align: 'center' })

        window.open(doc.output('bloburl'), '_blank')
        return
      }

      if (isBulananFisikEndpoint || isBulananRekapRegistrasiEndpoint || isBulananRoRegistrasiEndpoint) {
        const reportTitle =
          lokasiBayar === 'ro_bayar'
            ? 'RO Bayar'
            : lokasiBayar === 'ro_registrasi'
            ? 'RO Registrasi'
            : lokasiBayar === 'jenis_kendaraan'
            ? 'Jenis Kendaraan'
            : lokasiBayar === 'rekap_registrasi'
            ? 'Rekap Registrasi'
            : 'Rekap Bayar'
        if (lokasiBayar === 'rekap_bayar' || lokasiBayar === 'rekap_registrasi') {
          const quarterLabels = ['TRIWULAN I', 'TRIWULAN II', 'TRIWULAN III', 'TRIWULAN IV']
          const amountCell = (value: number, bold = false): TableCell => ({
            content: formatNumberOrDash(value),
            styles: { halign: 'right', fontStyle: bold ? 'bold' : 'normal' },
          })
          const unitCell = (value: number, bold = false): TableCell => ({
            content: value === 0 ? '-' : formatNumber(value),
            styles: { halign: 'right', fontStyle: bold ? 'bold' : 'normal' },
          })
          const rekapRows: TableCell[][] = []
          const totals = {
            r2Unit: 0,
            r2Amount: 0,
            r4Unit: 0,
            r4Amount: 0,
            heavyUnit: 0,
            heavyAmount: 0,
            totalUnit: 0,
            totalAmount: 0,
          }

          quarterLabels.forEach((quarterLabel, quarterIndex) => {
            rekapRows.push([
              {
                content: quarterLabel,
                styles: { fillColor: [210, 210, 210], fontStyle: 'bold', halign: 'left' },
              },
              ...Array.from({ length: 8 }, () => ({
                content: '',
                styles: { fillColor: [210, 210, 210] },
              })),
            ])

            const quarterTotals = {
              r2Unit: 0,
              r2Amount: 0,
              r4Unit: 0,
              r4Amount: 0,
              heavyUnit: 0,
              heavyAmount: 0,
              totalUnit: 0,
              totalAmount: 0,
            }

            for (let offset = 0; offset < 3; offset += 1) {
              const monthIndex = quarterIndex * 3 + offset
              const r2Unit = getMonthlyFisikMetric(rows, monthIndex, 'r2', 'unit')
              const r2Amount = getMonthlyFisikMetric(rows, monthIndex, 'r2', 'amount')
              const r4Unit = getMonthlyFisikMetric(rows, monthIndex, 'r4', 'unit')
              const r4Amount = getMonthlyFisikMetric(rows, monthIndex, 'r4', 'amount')
              const heavyUnit = getMonthlyFisikMetric(rows, monthIndex, 'heavy', 'unit')
              const heavyAmount = getMonthlyFisikMetric(rows, monthIndex, 'heavy', 'amount')
              const totalUnit = getMonthlyFisikMetric(rows, monthIndex, 'total', 'unit') || r2Unit + r4Unit + heavyUnit
              const totalAmount =
                getMonthlyFisikMetric(rows, monthIndex, 'total', 'amount') || r2Amount + r4Amount + heavyAmount

              quarterTotals.r2Unit += r2Unit
              quarterTotals.r2Amount += r2Amount
              quarterTotals.r4Unit += r4Unit
              quarterTotals.r4Amount += r4Amount
              quarterTotals.heavyUnit += heavyUnit
              quarterTotals.heavyAmount += heavyAmount
              quarterTotals.totalUnit += totalUnit
              quarterTotals.totalAmount += totalAmount

              rekapRows.push([
                monthNames[monthIndex],
                unitCell(r2Unit),
                amountCell(r2Amount),
                unitCell(r4Unit),
                amountCell(r4Amount),
                unitCell(heavyUnit),
                amountCell(heavyAmount),
                unitCell(totalUnit),
                amountCell(totalAmount),
              ])
            }

            totals.r2Unit += quarterTotals.r2Unit
            totals.r2Amount += quarterTotals.r2Amount
            totals.r4Unit += quarterTotals.r4Unit
            totals.r4Amount += quarterTotals.r4Amount
            totals.heavyUnit += quarterTotals.heavyUnit
            totals.heavyAmount += quarterTotals.heavyAmount
            totals.totalUnit += quarterTotals.totalUnit
            totals.totalAmount += quarterTotals.totalAmount

            rekapRows.push([
              { content: 'JUMLAH', styles: { fontStyle: 'bold' } },
              unitCell(quarterTotals.r2Unit, true),
              amountCell(quarterTotals.r2Amount, true),
              unitCell(quarterTotals.r4Unit, true),
              amountCell(quarterTotals.r4Amount, true),
              unitCell(quarterTotals.heavyUnit, true),
              amountCell(quarterTotals.heavyAmount, true),
              unitCell(quarterTotals.totalUnit, true),
              amountCell(quarterTotals.totalAmount, true),
            ])
          })

          rekapRows.push([
            { content: 'T O T A L', styles: { fontStyle: 'bold', halign: 'center' } },
            unitCell(totals.r2Unit, true),
            amountCell(totals.r2Amount, true),
            unitCell(totals.r4Unit, true),
            amountCell(totals.r4Amount, true),
            unitCell(totals.heavyUnit, true),
            amountCell(totals.heavyAmount, true),
            unitCell(totals.totalUnit, true),
            amountCell(totals.totalAmount, true),
          ])

          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8.5)
          doc.text('PEMERINTAH PROVINSI MALUKU UTARA', pageWidth / 2, 24, { align: 'center' })
          doc.text('REKAPITULASI PENERIMAAN FISIK DAN REALISASI', pageWidth / 2, 36, { align: 'center' })
          doc.text(
            lokasiBayar === 'rekap_registrasi'
              ? 'BERDASARKAN WILAYAH REGISTRASI'
              : 'BERDASARKAN LOKASI PEMBAYARAN',
            pageWidth / 2,
            48,
            { align: 'center' },
          )
          doc.text((selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat').toUpperCase(), pageWidth / 2, 60, { align: 'center' })
          doc.text(`TAHUN ${selectedYear}`, pageWidth / 2, 72, { align: 'center' })
          doc.text(selectedJenisPenerimaanTitle.toUpperCase(), pageWidth / 2, 94, { align: 'center' })

          autoTable(doc, {
            startY: 112,
            head: [
              [
                { content: 'BULAN', rowSpan: 2 },
                { content: 'Kendaraan R2 & R3', colSpan: 2 },
                { content: 'Kendaraan R4, R6 dst', colSpan: 2 },
                { content: 'Kendaraan Alat Berat', colSpan: 2 },
                { content: 'JUMLAH', colSpan: 2 },
              ],
              ['Unit', 'Realisasi', 'Unit', 'Realisasi', 'Unit', 'Realisasi', 'Unit', 'Realisasi'],
            ],
            body: rekapRows,
            theme: 'grid',
            styles: {
              font: 'helvetica',
              fontSize: 7.2,
              cellPadding: { top: 2.6, right: 2, bottom: 2.6, left: 2 },
              lineWidth: 0.2,
              lineColor: [70, 70, 70],
              textColor: [20, 20, 20],
              valign: 'middle',
            },
            headStyles: {
              fillColor: [255, 255, 255],
              textColor: [20, 20, 20],
              fontStyle: 'bold',
              halign: 'center',
            },
            columnStyles: {
              0: { cellWidth: 82 },
              1: { halign: 'right', cellWidth: 36 },
              2: { halign: 'right', cellWidth: 68 },
              3: { halign: 'right', cellWidth: 36 },
              4: { halign: 'right', cellWidth: 68 },
              5: { halign: 'right', cellWidth: 36 },
              6: { halign: 'right', cellWidth: 68 },
              7: { halign: 'right', cellWidth: 36 },
              8: { halign: 'right', cellWidth: 68 },
            },
            margin: { left: 52, right: 52, bottom: 26, top: 34 },
          })

          const rekapTableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
          const signatureBaseY = (rekapTableState.lastAutoTable?.finalY ?? 112) + 36
          const leftSignatureX = 150
          const rightSignatureX = pageWidth - 150
          const signatureNameY = signatureBaseY + 50
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7)
          doc.text('Mengetahui', leftSignatureX, signatureBaseY, { align: 'center' })
          doc.text(`Ternate, ${formatTanggalPanjang(tanggalPenerimaan)}`, rightSignatureX, signatureBaseY - 10, { align: 'center' })
          doc.text('Bendahara Penerima', rightSignatureX, signatureBaseY + 2, { align: 'center' })
          doc.setFont('helvetica', 'bold')
          doc.text(mengetahuiLabel.toUpperCase(), leftSignatureX, signatureNameY, { align: 'center' })
          doc.text(bendaharaLabel.toUpperCase(), rightSignatureX, signatureNameY, { align: 'center' })
          doc.setLineWidth(0.35)
          doc.line(leftSignatureX - 46, signatureNameY + 2, leftSignatureX + 46, signatureNameY + 2)
          doc.line(rightSignatureX - 46, signatureNameY + 2, rightSignatureX + 46, signatureNameY + 2)
          doc.setFont('helvetica', 'normal')
          doc.text('Pengatur Tk I I/d', leftSignatureX, signatureNameY + 12, { align: 'center' })
          doc.text('Pengatur Tk I I/d', rightSignatureX, signatureNameY + 12, { align: 'center' })
          doc.text(`NIP. ${bendaharaNip}`, leftSignatureX, signatureNameY + 24, { align: 'center' })
          doc.text(`NIP. ${bendaharaNip}`, rightSignatureX, signatureNameY + 24, { align: 'center' })

          window.open(doc.output('bloburl'), '_blank')
          return
        }
        if (lokasiBayar === 'ro_bayar' || lokasiBayar === 'ro_registrasi' || lokasiBayar === 'jenis_kendaraan') {
          const renderRoBayarHeader = (groupName: string) => {
            const groupDisplayName = getRoBayarGroupDisplayName(groupName)
            const rekeningTitle = groupDisplayName === 'Kendaraan' ? 'OBYEK' : groupDisplayName
            const reportBasisTitle = lokasiBayar === 'jenis_kendaraan' ? 'PER JENIS KENDARAAN' : `PER REKENING ${rekeningTitle.toUpperCase()}`
            const lokasiTitle =
              lokasiBayar === 'ro_registrasi'
                ? 'BERDASARKAN LOKASI REGISTRASI'
                : lokasiBayar === 'jenis_kendaraan'
                ? 'BERDASARKAN LOKASI PEMBAYARAN'
                : 'BERDASARKAN LOKASI PEMBAYARAN'
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(8)
            doc.text('PEMERINTAH PROVINSI MALUKU UTARA', pageWidth / 2, 22, { align: 'center' })
            doc.text('REKAPITULASI PENERIMAAN FISIK DAN REALISASI', pageWidth / 2, 32, { align: 'center' })
            doc.text(reportBasisTitle, pageWidth / 2, 42, { align: 'center' })
            doc.text(lokasiTitle, pageWidth / 2, 62, { align: 'center' })
            doc.text((selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat').toUpperCase(), pageWidth / 2, 72, { align: 'center' })
            doc.text(`TAHUN ${selectedYear}`, pageWidth / 2, 82, { align: 'center' })
            doc.text(selectedJenisPenerimaanTitle.toUpperCase(), pageWidth / 2, 104, { align: 'center' })
          }

          const rowsByGroup = new Map<string, Array<Record<string, unknown>>>()
          rows.forEach((row) => {
            const groupName = getRoBayarGroupName(row)
            rowsByGroup.set(groupName, [...(rowsByGroup.get(groupName) ?? []), row])
          })
          if (rowsByGroup.size === 0) rowsByGroup.set('', [])

          const orderedRoGroups = Array.from(rowsByGroup.entries()).sort(([aGroup, aRows], [bGroup, bRows]) => {
            const groupOrderDiff = getRoBayarGroupOrder(aGroup) - getRoBayarGroupOrder(bGroup)
            if (groupOrderDiff !== 0) return groupOrderDiff
            const firstA = [...aRows].sort(compareRoBayarRowsByRek)[0]
            const firstB = [...bRows].sort(compareRoBayarRowsByRek)[0]
            const rekDiff = (firstA ? getRoBayarRek(firstA) : '').localeCompare(firstB ? getRoBayarRek(firstB) : '', 'id-ID', {
              numeric: true,
              sensitivity: 'base',
            })
            if (rekDiff !== 0) return rekDiff
            return aGroup.localeCompare(bGroup, 'id-ID', { numeric: true, sensitivity: 'base' })
          })

          orderedRoGroups.forEach(([groupName, groupRows], groupIndex) => {
            if (groupIndex > 0) doc.addPage(getPdfFormat(paperSize), 'landscape')
            renderRoBayarHeader(groupName)
            const groupDisplayName = getRoBayarGroupDisplayName(groupName)
            const [summaryAmountLabel, summaryUnitLabel] = getRoBayarSummaryLabels(groupName)

            const groupedRowsByRek = new Map<string, Array<Record<string, unknown>>>()
            groupRows.sort(compareRoBayarRowsByRek).forEach((row, index) => {
              const label = getRoBayarLabel(row, index)
              const key = `${getRoBayarRek(row)}|${label}`
              groupedRowsByRek.set(key, [...(groupedRowsByRek.get(key) ?? []), row])
            })
            const summaryAmountByMonth = Array.from({ length: 12 }, () => 0)
            const summaryUnitByMonth = Array.from({ length: 12 }, () => 0)
            let summaryTotalAmount = 0
            let summaryTotalUnit = 0
            const shouldShowBbnBreakdown = lokasiBayar === 'ro_registrasi' && groupDisplayName === 'BBN-KB'
            const bbnDetailSummaryByLevel = {
              1: {
                amountByMonth: Array.from({ length: 12 }, () => 0),
                unitByMonth: Array.from({ length: 12 }, () => 0),
                totalAmount: 0,
                totalUnit: 0,
              },
              2: {
                amountByMonth: Array.from({ length: 12 }, () => 0),
                unitByMonth: Array.from({ length: 12 }, () => 0),
                totalAmount: 0,
                totalUnit: 0,
              },
            }
            const roRows: TableCell[][] = Array.from(groupedRowsByRek.values()).flatMap((vehicleRows, index) => {
              const label = vehicleRows[0] ? getRoBayarLabel(vehicleRows[0], index) : `Data ${index + 1}`
              let rowTotalAmount = 0
              let rowTotalUnit = 0
              const monthCells = monthNames.map((_, monthIndex) => {
                const monthRows = vehicleRows.filter((row) => getReportMonthIndex(row) === monthIndex)
                const directAmount = vehicleRows.reduce((sum, row) => sum + getRoBayarMonthlyAmount(row, monthIndex), 0)
                const directUnit = vehicleRows.reduce((sum, row) => sum + getRoBayarMonthlyUnit(row, monthIndex), 0)
                const amount = directAmount || monthRows.reduce((sum, row) => sum + getRoBayarAmount(row), 0)
                const unit = directUnit || monthRows.reduce((sum, row) => sum + getRoBayarUnit(row), 0)
                rowTotalAmount += amount
                rowTotalUnit += unit
                summaryAmountByMonth[monthIndex] += amount
                summaryUnitByMonth[monthIndex] += unit
                return {
                  content: `${formatNumberOrDash(amount)}\n${unit === 0 ? '-' : formatNumber(unit)}`,
                  styles: { halign: 'right' },
                }
              })

              summaryTotalAmount += rowTotalAmount
              summaryTotalUnit += rowTotalUnit
              const mainRow: TableCell[] = [
                label,
                ...monthCells,
                {
                  content: `${formatNumberOrDash(rowTotalAmount)}\n${rowTotalUnit === 0 ? '-' : formatNumber(rowTotalUnit)}`,
                  styles: { halign: 'right', fontStyle: 'bold' },
                },
              ]
              if (!shouldShowBbnBreakdown || (rowTotalAmount === 0 && rowTotalUnit === 0)) return [mainRow]

              const detailRows = ([1, 2] as const).map((bbnLevel) => {
                let detailTotalAmount = 0
                let detailTotalUnit = 0
                const detailMonthCells = monthNames.map((_, monthIndex) => {
                  const amount = vehicleRows.reduce(
                    (sum, row) => sum + getRoRegistrasiBbnMonthlyAmount(row, monthIndex, bbnLevel),
                    0,
                  )
                  const unit = vehicleRows.reduce(
                    (sum, row) => sum + getRoRegistrasiBbnMonthlyUnit(row, monthIndex, bbnLevel),
                    0,
                  )
                  detailTotalAmount += amount
                  detailTotalUnit += unit
                  bbnDetailSummaryByLevel[bbnLevel].amountByMonth[monthIndex] += amount
                  bbnDetailSummaryByLevel[bbnLevel].unitByMonth[monthIndex] += unit
                  return {
                    content: `${formatNumberOrDash(amount)}\n${unit === 0 ? '-' : formatNumber(unit)}`,
                    styles: { halign: 'right' },
                  }
                })

                bbnDetailSummaryByLevel[bbnLevel].totalAmount += detailTotalAmount
                bbnDetailSummaryByLevel[bbnLevel].totalUnit += detailTotalUnit
                return [
                  `BBN${bbnLevel}`,
                  ...detailMonthCells,
                  {
                    content: `${formatNumberOrDash(detailTotalAmount)}\n${detailTotalUnit === 0 ? '-' : formatNumber(detailTotalUnit)}`,
                    styles: { halign: 'right', fontStyle: detailTotalAmount || detailTotalUnit ? 'bold' : 'normal' },
                  },
                ] as TableCell[]
              })

              return [mainRow, ...detailRows]
            })

            if (roRows.length === 0) {
              roRows.push([
                'Data tidak tersedia',
                ...Array.from({ length: 13 }, () => ({ content: '-\n-', styles: { halign: 'right' } })),
              ])
            }
            roRows.push([
              {
                content: `${summaryAmountLabel}\n${summaryUnitLabel}`,
                styles: {
                  fontStyle: 'bold',
                  fillColor: [235, 235, 235],
                  minCellHeight: 16,
                  cellPadding: { top: 3, right: 1.5, bottom: 3, left: 1.5 },
                },
              },
              ...summaryAmountByMonth.map((amount, monthIndex) => ({
                content: `${formatNumberOrDash(amount)}\n${summaryUnitByMonth[monthIndex] === 0 ? '-' : formatNumber(summaryUnitByMonth[monthIndex])}`,
                styles: {
                  halign: 'right',
                  fontStyle: 'bold',
                  fillColor: [235, 235, 235],
                  minCellHeight: 16,
                  cellPadding: { top: 3, right: 1.5, bottom: 3, left: 1.5 },
                },
              })),
              {
                content: `${formatNumberOrDash(summaryTotalAmount)}\n${summaryTotalUnit === 0 ? '-' : formatNumber(summaryTotalUnit)}`,
                styles: {
                  halign: 'right',
                  fontStyle: 'bold',
                  fillColor: [235, 235, 235],
                  minCellHeight: 16,
                  cellPadding: { top: 3, right: 1.5, bottom: 3, left: 1.5 },
                },
              },
            ])
            if (shouldShowBbnBreakdown) {
              ;([1, 2] as const).forEach((bbnLevel) => {
                const detailSummary = bbnDetailSummaryByLevel[bbnLevel]
                roRows.push([
                  {
                    content: `BBN${bbnLevel}`,
                    styles: {
                      fontStyle: 'bold',
                      fillColor: [235, 235, 235],
                      minCellHeight: 16,
                      cellPadding: { top: 3, right: 1.5, bottom: 3, left: 1.5 },
                    },
                  },
                  ...detailSummary.amountByMonth.map((amount, monthIndex) => ({
                    content: `${formatNumberOrDash(amount)}\n${detailSummary.unitByMonth[monthIndex] === 0 ? '-' : formatNumber(detailSummary.unitByMonth[monthIndex])}`,
                    styles: {
                      halign: 'right',
                      fontStyle: 'bold',
                      fillColor: [235, 235, 235],
                      minCellHeight: 16,
                      cellPadding: { top: 3, right: 1.5, bottom: 3, left: 1.5 },
                    },
                  })),
                  {
                    content: `${formatNumberOrDash(detailSummary.totalAmount)}\n${detailSummary.totalUnit === 0 ? '-' : formatNumber(detailSummary.totalUnit)}`,
                    styles: {
                      halign: 'right',
                      fontStyle: 'bold',
                      fillColor: [235, 235, 235],
                      minCellHeight: 16,
                      cellPadding: { top: 3, right: 1.5, bottom: 3, left: 1.5 },
                    },
                  },
                ])
              })
            }

            autoTable(doc, {
              startY: 118,
              head: [
                [
                  { content: groupDisplayName, rowSpan: 2 },
                  { content: 'Triwulan I', colSpan: 3 },
                  { content: 'Triwulan II', colSpan: 3 },
                  { content: 'Triwulan III', colSpan: 3 },
                  { content: 'Triwulan IV', colSpan: 3 },
                  { content: 'Jumlah', rowSpan: 2 },
                ],
                [
                  'Januari',
                  'Februari',
                  'Maret',
                  'April',
                  'Mei',
                  'Juni',
                  'Juli',
                  'Agustus',
                  'September',
                  'Oktober',
                  'November',
                  'Desember',
                ],
              ],
              body: roRows,
              theme: 'grid',
              styles: {
                font: 'helvetica',
                fontSize: 7,
                cellPadding: { top: 2, right: 1.5, bottom: 2, left: 1.5 },
                lineWidth: 0.2,
                lineColor: [70, 70, 70],
                textColor: [20, 20, 20],
                valign: 'middle',
              },
              headStyles: {
                fillColor: [255, 255, 255],
                textColor: [20, 20, 20],
                fontStyle: 'bold',
                halign: 'center',
              },
              alternateRowStyles: { fillColor: [235, 235, 235] },
              columnStyles: {
                0: { cellWidth: 70, fontSize: 6.5 },
                13: { halign: 'right', cellWidth: 58 },
              },
              margin: { left: 30, right: 30, bottom: 24, top: 32 },
            })
          })

          const roTableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
          const roLastY = roTableState.lastAutoTable?.finalY ?? 118
          const roSignatureY = roLastY + 34 > pageHeight - 78 ? 62 : roLastY + 34
          if (roLastY + 34 > pageHeight - 78) {
            doc.addPage(getPdfFormat(paperSize), 'landscape')
          }
          doc.setPage(doc.getNumberOfPages())
          const leftSignatureX = 150
          const rightSignatureX = pageWidth - 150
          const signatureNameY = roSignatureY + 50
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7)
          doc.text('Mengetahui', leftSignatureX, roSignatureY, { align: 'center' })
          doc.text(`Ternate, ${formatTanggalPanjang(tanggalPenerimaan)}`, rightSignatureX, roSignatureY - 10, { align: 'center' })
          doc.text('Bendahara Penerima', rightSignatureX, roSignatureY + 2, { align: 'center' })
          doc.setFont('helvetica', 'bold')
          doc.text(mengetahuiLabel.toUpperCase(), leftSignatureX, signatureNameY, { align: 'center' })
          doc.text(bendaharaLabel.toUpperCase(), rightSignatureX, signatureNameY, { align: 'center' })
          doc.setLineWidth(0.35)
          doc.line(leftSignatureX - 46, signatureNameY + 2, leftSignatureX + 46, signatureNameY + 2)
          doc.line(rightSignatureX - 46, signatureNameY + 2, rightSignatureX + 46, signatureNameY + 2)
          doc.setFont('helvetica', 'normal')
          doc.text('Pengatur Tk I I/d', leftSignatureX, signatureNameY + 12, { align: 'center' })
          doc.text('Pengatur Tk I I/d', rightSignatureX, signatureNameY + 12, { align: 'center' })
          doc.text(`NIP. ${bendaharaNip}`, leftSignatureX, signatureNameY + 24, { align: 'center' })
          doc.text(`NIP. ${bendaharaNip}`, rightSignatureX, signatureNameY + 24, { align: 'center' })

          window.open(doc.output('bloburl'), '_blank')
          return
        }
        const tableRows: TableCell[][] = rows.length > 0
          ? rows.map((row, index) => {
            const fisik = getFisikReportFisik(row)
            const nilai = getFisikReportAmount(row)
            return [
              String(index + 1),
              getFisikReportLabel(row, index),
              fisik === 0 ? '-' : formatNumber(fisik),
              formatNumberOrDash(nilai),
            ]
          })
          : [['', 'Data tidak tersedia', '-', '-']]
        const totalFisik = rows.reduce((sum, row) => sum + getFisikReportFisik(row), 0)
        const totalNilai = rows.reduce((sum, row) => sum + getFisikReportAmount(row), 0)
        tableRows.push([
          {
            content: 'JUMLAH TOTAL',
            colSpan: 2,
            styles: { halign: 'center', fontStyle: 'bold' },
          },
          { content: totalFisik === 0 ? '-' : formatNumber(totalFisik), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNumberOrDash(totalNilai), styles: { halign: 'right', fontStyle: 'bold' } },
        ])

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8.5)
        doc.text('PEMERINTAH PROVINSI MALUKU UTARA', pageWidth / 2, 24, { align: 'center' })
        doc.text(`LAPORAN ${reportTitle.toUpperCase()}`, pageWidth / 2, 36, { align: 'center' })
        doc.text((selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat').toUpperCase(), pageWidth / 2, 48, { align: 'center' })
        doc.text(`PERIODE  :  ${formatBulanTahun(tanggalPenerimaan).toUpperCase()}`, pageWidth / 2, 60, { align: 'center' })
        doc.text(selectedJenisPenerimaanTitle.toUpperCase(), pageWidth / 2, 78, { align: 'center' })

        autoTable(doc, {
          startY: 96,
          head: [['No', 'Uraian', 'Fisik', 'Nilai (Rp)']],
          body: tableRows,
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 8,
            cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
            lineWidth: 0.2,
            lineColor: [90, 90, 90],
            textColor: [20, 20, 20],
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [20, 20, 20],
            fontStyle: 'bold',
            halign: 'center',
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 36 },
            1: { cellWidth: pageWidth - 330 },
            2: { halign: 'right', cellWidth: 90 },
            3: { halign: 'right', cellWidth: 130 },
          },
          margin: { left: 38, right: 38, bottom: 24, top: 34 },
        })

        const fisikTableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
        const fisikLastY = fisikTableState.lastAutoTable?.finalY ?? 96
        const fisikSignatureY = fisikLastY + 42 > pageHeight - 80 ? 62 : fisikLastY + 42
        if (fisikLastY + 42 > pageHeight - 80) {
          doc.addPage(getPdfFormat(paperSize), 'landscape')
        }
        const fisikSignaturePage = doc.getNumberOfPages()
        doc.setPage(fisikSignaturePage)
        const rightSignatureX = pageWidth - 150
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text(`Ternate, ${formatTanggalPanjang(tanggalPenerimaan)}`, rightSignatureX, fisikSignatureY, { align: 'center' })
        doc.text('Bendahara Penerima', rightSignatureX, fisikSignatureY + 12, { align: 'center' })
        doc.setFont('helvetica', 'bold')
        doc.text(bendaharaLabel.toUpperCase(), rightSignatureX, fisikSignatureY + 54, { align: 'center' })
        doc.setLineWidth(0.35)
        doc.line(rightSignatureX - 46, fisikSignatureY + 56, rightSignatureX + 46, fisikSignatureY + 56)
        doc.setFont('helvetica', 'normal')
        doc.text('Pengatur Tk I I/d', rightSignatureX, fisikSignatureY + 66, { align: 'center' })
        doc.text(`NIP. ${bendaharaNip}`, rightSignatureX, fisikSignatureY + 78, { align: 'center' })

        const totalPages = doc.getNumberOfPages()
        for (let i = 1; i <= totalPages; i += 1) {
          doc.setPage(i)
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7)
          doc.text(`Hal. ${i} / ${totalPages}`, pageWidth - 38, 88, { align: 'right' })
        }

        window.open(doc.output('bloburl'), '_blank')
        return
      }

      if (laporanPeriode === 'bulanan' && lokasiBayar === 'kendaraan_baru') {
        const currentYear = selectedYear
        const previousYear = String(Number(selectedYear) - 1)
        type KendaraanBaruTotals = {
          label: string
          category: string
          currentAmount: number
          currentUnit: number
          previousAmount: number
          previousUnit: number
        }
        const rowsByLabel = new Map<string, KendaraanBaruTotals>()
        rows.forEach((row, index) => {
          const label = getKendaraanBaruLabel(row, index)
          const category = getKendaraanBaruCategory(label)
          const existing = rowsByLabel.get(label) ?? {
            label,
            category,
            currentAmount: 0,
            currentUnit: 0,
            previousAmount: 0,
            previousUnit: 0,
          }
          const rowYear = getKendaraanBaruRowYear(row)
          if (rowYear === currentYear) {
            existing.currentAmount += getKendaraanBaruAmount(row)
            existing.currentUnit += getKendaraanBaruUnit(row)
          } else if (rowYear === previousYear) {
            existing.previousAmount += getKendaraanBaruAmount(row)
            existing.previousUnit += getKendaraanBaruUnit(row)
          } else {
            existing.currentAmount += getKendaraanBaruYearAmount(row, currentYear, 'current')
            existing.currentUnit += getKendaraanBaruYearUnit(row, currentYear, 'current')
            existing.previousAmount += getKendaraanBaruYearAmount(row, previousYear, 'previous')
            existing.previousUnit += getKendaraanBaruYearUnit(row, previousYear, 'previous')
          }
          rowsByLabel.set(label, existing)
        })

        const orderedVehicleRows = Array.from(rowsByLabel.values()).sort((a, b) => {
          const categoryDiff = getKendaraanBaruCategoryOrder(a.category) - getKendaraanBaruCategoryOrder(b.category)
          if (categoryDiff !== 0) return categoryDiff
          return a.label.localeCompare(b.label, 'id-ID', { numeric: true, sensitivity: 'base' })
        })
        const categories = Array.from(new Set(orderedVehicleRows.map((row) => row.category)))
          .sort((a, b) => getKendaraanBaruCategoryOrder(a) - getKendaraanBaruCategoryOrder(b))
        const tableRows: TableCell[][] = []
        let grandCurrentAmount = 0
        let grandCurrentUnit = 0
        let grandPreviousAmount = 0
        let grandPreviousUnit = 0

        categories.forEach((category) => {
          const categoryRows = orderedVehicleRows.filter((row) => row.category === category)
          const categoryCurrentAmount = categoryRows.reduce((sum, row) => sum + row.currentAmount, 0)
          const categoryCurrentUnit = categoryRows.reduce((sum, row) => sum + row.currentUnit, 0)
          const categoryPreviousAmount = categoryRows.reduce((sum, row) => sum + row.previousAmount, 0)
          const categoryPreviousUnit = categoryRows.reduce((sum, row) => sum + row.previousUnit, 0)
          grandCurrentAmount += categoryCurrentAmount
          grandCurrentUnit += categoryCurrentUnit
          grandPreviousAmount += categoryPreviousAmount
          grandPreviousUnit += categoryPreviousUnit
          tableRows.push([
            { content: category, styles: { fontStyle: 'bold' } },
            { content: formatNumberOrDash(categoryCurrentAmount), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: categoryCurrentUnit === 0 ? '-' : formatNumber(categoryCurrentUnit), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: formatNumberOrDash(categoryPreviousAmount), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: categoryPreviousUnit === 0 ? '-' : formatNumber(categoryPreviousUnit), styles: { halign: 'right', fontStyle: 'bold' } },
          ])
          categoryRows.forEach((row) => {
            tableRows.push([
              row.label,
              { content: formatNumberOrDash(row.currentAmount), styles: { halign: 'right' } },
              { content: row.currentUnit === 0 ? '-' : formatNumber(row.currentUnit), styles: { halign: 'right' } },
              { content: formatNumberOrDash(row.previousAmount), styles: { halign: 'right' } },
              { content: row.previousUnit === 0 ? '-' : formatNumber(row.previousUnit), styles: { halign: 'right' } },
            ])
          })
        })
        if (tableRows.length === 0) {
          tableRows.push(['Data tidak tersedia', '-', '-', '-', '-'])
        }
        tableRows.push([
          { content: 'Jumlah Total', styles: { halign: 'center', fontStyle: 'bold' } },
          { content: formatNumberOrDash(grandCurrentAmount), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: grandCurrentUnit === 0 ? '-' : formatNumber(grandCurrentUnit), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNumberOrDash(grandPreviousAmount), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: grandPreviousUnit === 0 ? '-' : formatNumber(grandPreviousUnit), styles: { halign: 'right', fontStyle: 'bold' } },
        ])

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10)
        doc.text('PEMERINTAH PROVINSI MALUKU UTARA', pageWidth / 2, 34, { align: 'center' })
        doc.text('PENERIMAAN FISIK DAN REALISASI KENDARAAN BARU', pageWidth / 2, 48, { align: 'center' })
        doc.text('PER JENIS KENDARAAN', pageWidth / 2, 62, { align: 'center' })
        doc.text('BERDASARKAN WILAYAH REGISTRASI', pageWidth / 2, 76, { align: 'center' })
        doc.text((selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat').toUpperCase(), pageWidth / 2, 90, { align: 'center' })
        doc.text(`TAHUN ${currentYear} DAN TAHUN ${previousYear}`, pageWidth / 2, 104, { align: 'center' })
        doc.text(selectedJenisPenerimaanTitle.toUpperCase(), pageWidth / 2, 132, { align: 'center' })

        autoTable(doc, {
          startY: 154,
          head: [
            [
              { content: 'Jenis Kendaraan', rowSpan: 2 },
              { content: `Tahun ${currentYear}`, colSpan: 2 },
              { content: `Tahun ${previousYear}`, colSpan: 2 },
            ],
            ['Realisasi', 'Fisik', 'Realisasi', 'Fisik'],
          ],
          body: tableRows,
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 9,
            cellPadding: { top: 3, right: 4, bottom: 3, left: 4 },
            lineWidth: 0.25,
            lineColor: [80, 80, 80],
            textColor: [20, 20, 20],
            valign: 'middle',
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [20, 20, 20],
            fontStyle: 'bold',
            halign: 'center',
            fontSize: 10,
          },
          columnStyles: {
            0: { cellWidth: pageWidth - 250 },
            1: { halign: 'right', cellWidth: 86 },
            2: { halign: 'right', cellWidth: 42 },
            3: { halign: 'right', cellWidth: 86 },
            4: { halign: 'right', cellWidth: 42 },
          },
          margin: { left: 42, right: 42, bottom: 34, top: 34 },
        })

        const kendaraanBaruState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
        const lastY = kendaraanBaruState.lastAutoTable?.finalY ?? 154
        const signatureY = lastY + 42 > pageHeight - 82 ? 72 : lastY + 42
        if (lastY + 42 > pageHeight - 82) doc.addPage(getPdfFormat(paperSize), 'portrait')
        doc.setPage(doc.getNumberOfPages())
        const leftSignatureX = 170
        const rightSignatureX = pageWidth - 170
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9)
        doc.text('Mengetahui', leftSignatureX, signatureY, { align: 'center' })
        doc.text(`Ternate, ${formatTanggalPanjang(tanggalPenerimaan)}`, rightSignatureX, signatureY - 12, { align: 'center' })
        doc.text('Bendahara Penerimaan', rightSignatureX, signatureY, { align: 'center' })
        doc.setFont('helvetica', 'bold')
        doc.text(mengetahuiLabel.toUpperCase(), leftSignatureX, signatureY + 58, { align: 'center' })
        doc.text(bendaharaLabel.toUpperCase(), rightSignatureX, signatureY + 58, { align: 'center' })
        doc.setFont('helvetica', 'normal')
        doc.text(`NIP. ${bendaharaNip}`, leftSignatureX, signatureY + 70, { align: 'center' })
        doc.text(`NIP. ${bendaharaNip}`, rightSignatureX, signatureY + 70, { align: 'center' })

        window.open(doc.output('bloburl'), '_blank')
        return
      }

      if (activeIsPerObjek || laporanPeriode === 'bulanan') {
        const isBulananVehicleReport = laporanPeriode === 'bulanan'
        const isBulananLokasiBayarPerJenisKendaraan =
          isBulananVehicleReport && lokasiBayar === 'lokasi_bayar' && !isSkpLuarWilayah
        const isBulananWilayahRegistrasi =
          isBulananVehicleReport && lokasiBayar === 'lokasi_registrasi'
        const isBulananWilayahRegistrasiBayarLuar =
          isBulananWilayahRegistrasi && isSkpLuarWilayah
        const perObjekMarginX = 26
        const perObjekTableWidth = pageWidth - perObjekMarginX * 2
        const perObjekHeaderY = 22
        const perObjekTableStartY = 98
        const perObjekTableTopMargin = 34
        const perObjekHeaderPages = new Set<number>()

        const perObjekRows = sortedRows.filter((row) => {
          const groupName = normalizeJphGroupName(getFirstValue(row, ['jph'])).toUpperCase()
          const hasVehicleIdentity =
            getFirstValue(row, ['notice', 'noseri', 'no_seri', 'noskp', 'no_skp']) ||
            getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'obn'])
          return Boolean(hasVehicleIdentity) && !groupName.includes('SWDKLLJ') && !groupName.includes('IWKBU') && !groupName.includes('PNBP')
        })
        const rowsByTnk = new Map<string, Array<Record<string, unknown>>>()
        perObjekRows.forEach((row) => {
          const tnk = isBulananWilayahRegistrasi
            ? formatReportDate(getFirstMatchingValue(
              row,
              ['tglbayar', 'tgl_bayar', 'tanggalbayar', 'tanggal_bayar', 'tanggal', 'tgl'],
              [['tanggal', 'bayar'], ['tgl', 'bayar']],
            ))
            : isBulananLokasiBayarPerJenisKendaraan
            ? getPerObjekJenisKendaraanGroupName(row)
            : getPerObjekTnkName(row)
          const groupName = tnk || 'Lainnya'
          rowsByTnk.set(groupName, [...(rowsByTnk.get(groupName) ?? []), row])
        })
        const orderedTnkGroups = Array.from(rowsByTnk.entries()).sort(([a], [b]) => {
          if (isBulananWilayahRegistrasi) {
            return compareReportDates(a, b)
          }
          if (isBulananLokasiBayarPerJenisKendaraan) {
            return compareJenisKendaraanGroups(a, b)
          }
          const orderDiff = getTnkGroupOrder(a) - getTnkGroupOrder(b)
          if (orderDiff !== 0) return orderDiff
          return a.localeCompare(b, 'id-ID', { numeric: true, sensitivity: 'base' })
        })
        const renderedTnkGroups: Array<[string, Array<Record<string, unknown>>]> =
          isBulananWilayahRegistrasi || isBulananLokasiBayarPerJenisKendaraan
            ? orderedTnkGroups.length > 0 ? orderedTnkGroups : [['', []]]
            : isBulananVehicleReport
            ? [['', perObjekRows]]
            : orderedTnkGroups.length > 0 ? orderedTnkGroups : [['', []]]

        const drawPerObjekHeader = (groupTitle: string) => {
          const currentPage = doc.getCurrentPageInfo().pageNumber
          perObjekHeaderPages.add(currentPage)
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8.2)
          doc.text('PEMERINTAH PROVINSI MALUKU UTARA', pageWidth / 2, perObjekHeaderY, { align: 'center' })
          if (isBulananVehicleReport) {
            doc.text(
              isBulananWilayahRegistrasi
                ? 'PENERIMAAN BERDASARKAN WILAYAH REGISTRASI'
                : 'PENERIMAAN BERDASARKAN LOKASI PEMBAYARAN',
              pageWidth / 2,
              perObjekHeaderY + 10,
              { align: 'center' },
            )
            doc.text(
              isBulananLokasiBayarPerJenisKendaraan && filterStatus === '1'
                ? 'SEMUA WILAYAH'
                : (selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat').toUpperCase(),
              pageWidth / 2,
              perObjekHeaderY + 20,
              { align: 'center' },
            )
            if (isBulananWilayahRegistrasiBayarLuar) {
              doc.text('PEMBAYARAN LUAR WILAYAH', pageWidth / 2, perObjekHeaderY + 30, { align: 'center' })
            } else if (!isBulananWilayahRegistrasi) {
              doc.text(
                isBulananLokasiBayarPerJenisKendaraan && groupTitle
                ? `KENDARAAN ${groupTitle.toUpperCase()}`
                : 'KENDARAAN LUAR WILAYAH',
                pageWidth / 2,
                perObjekHeaderY + 30,
                { align: 'center' },
              )
            }
            doc.text(
              isBulananWilayahRegistrasi
                ? `TANGGAL  :  ${formatReportDateLong(groupTitle).toUpperCase()}`
                : `PERIODE  :  ${formatBulanTahun(tanggalPenerimaan).toUpperCase()}`,
              pageWidth / 2,
              isBulananWilayahRegistrasi && !isBulananWilayahRegistrasiBayarLuar
                ? perObjekHeaderY + 30
                : perObjekHeaderY + 40,
              { align: 'center' },
            )
            if (isBulananWilayahRegistrasi && !isBulananWilayahRegistrasiBayarLuar) {
              doc.text(`( ${formatFilterStatusTitle(filterStatus)} )`, pageWidth / 2, perObjekHeaderY + 40, { align: 'center' })
            }
            if (isBulananLokasiBayarPerJenisKendaraan) {
              doc.text(`( ${formatFilterStatusTitle(filterStatus)} )`, pageWidth / 2, perObjekHeaderY + 52, { align: 'center' })
            }
          } else {
            doc.text('REKAPITULASI PENERIMAAN PER OBYEK PKB DAN BBN-KB', pageWidth / 2, perObjekHeaderY + 10, { align: 'center' })
            doc.text(`KENDARAAN ${groupTitle.toUpperCase()}`, pageWidth / 2, perObjekHeaderY + 20, { align: 'center' })
            doc.text((selectedUptLabel || 'UPTD Pengelolaan Pendapatan Daerah Halmahera Barat').toUpperCase(), pageWidth / 2, perObjekHeaderY + 30, { align: 'center' })
            doc.text(`TANGGAL  :  ${formatTanggalPanjang(tanggalPenerimaan).toUpperCase()}`, pageWidth / 2, perObjekHeaderY + 40, { align: 'center' })
          }
          doc.text(selectedJenisPenerimaanTitle.toUpperCase(), pageWidth / 2, perObjekHeaderY + 62, { align: 'center' })
        }

        const amountCell = (value: number, bold = false): TableCell => ({
          content: formatNumberOrDash(value),
          styles: { halign: 'right', fontStyle: bold ? 'bold' : 'normal' },
        })
        const centeredCell = (content: string, rowSpan?: number): TableCell => ({
          content,
          rowSpan,
          styles: { halign: 'center', valign: 'top' },
        })
        const perObjekBodyRows = (groupRows: Array<Record<string, unknown>>): TableCell[][] => {
          const bodyRows: TableCell[][] = []
          groupRows.forEach((row, index) => {
            const pkb = getPerObjekPkbAmount(row)
            const pkbDenda = getPerObjekPkbDendaAmount(row)
            const pkbTotal = pkb + pkbDenda
            const bbnKb = getPerObjekBbnKbAmount(row)
            const bbnKbDenda = getPerObjekBbnKbDendaAmount(row)
            const bbnKbTotal = bbnKb + bbnKbDenda
            const total = pkbTotal + bbnKbTotal
            const nopol = getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'obn'])
            const namaPemilik = getFirstValue(row, ['namapemilik', 'nama_pemilik', 'namabadan', 'namawp'])
            const alamatPemilik = getFirstValue(row, ['alamat', 'alamatwp', 'alamat_wajib_pajak', 'vwau'])
            const merk = getFirstValue(row, ['merk', 'merek'])
            const tipe = getFirstValue(row, ['tipe', 'type'])
            const merkTipe = [merk, tipe].filter(Boolean).join(' / ') || getFirstValue(row, ['merk_tipe', 'merktipe', 'merk_tipe_model', 'merktipemodel'])
            const model = getFirstValue(row, ['model', 'jnsmodel', 'jenis_model', 'jenismodel'])
            const jenisKendaraan = getFirstValue(row, ['jenis', 'jenis_kendaraan', 'jeniskendaraan', 'jnh'])
            const tahunBuat = getFirstValue(row, ['thnbuat', 'tahunbuat', 'tahun_buat', 'thbuat', 'tahun'])
            const noRangka = getFirstValue(row, ['norangka', 'no_rangka', 'rangka'])
            const noMesin = getFirstValue(row, ['nomesin', 'no_mesin', 'mesin'])
            const noBpkb = getFirstValue(row, ['nobpkb', 'no_bpkb', 'bpkb'])
            const tanggalLaporan = formatReportDate(getFirstMatchingValue(
              row,
              [
                'tglbayar',
                'tgl_bayar',
                'tanggalbayar',
                'tanggal_bayar',
                'tglketetapan',
                'tglpenetapan',
                'tanggal_ketetapan',
                'tanggalpenetapan',
                'tgl_penetapan',
                'tgl_tetap',
                'tgltetap',
                'tgltetapan',
                'tglvalidasi',
                'tgl_validasi',
                'tanggal',
                'tgl',
              ],
              [['tanggal', 'bayar'], ['tgl', 'bayar'], ['tanggal', 'ketetapan'], ['tgl', 'ketetapan'], ['tanggal', 'penetapan'], ['tgl', 'penetapan'], ['tgl', 'tetap'], ['tgl', 'validasi']],
            ))
            const lokasiBayarLabel = getFirstValue(row, [
              'lokasi',
              'lokasibayar',
              'lokasi_bayar',
              'wilayah',
              'wilayahbayar',
              'wilayah_bayar',
              'nmuptbayar',
              'uptbayar',
              'nmwil',
              'namawilayah',
              'kota',
              'kabupaten',
            ])
            const tanggalLokasiLaporan =
              isBulananWilayahRegistrasi && lokasiBayarLabel
                ? `${tanggalLaporan}\n${lokasiBayarLabel.toUpperCase()}`
                : tanggalLaporan
            const pajakSd = formatReportDate(getFirstMatchingValue(
              row,
              [
                'pajaksd',
                'masaakhir',
                'pajak_sd',
                'pajaksampai',
                'pajak_sampai',
                'tglpajaksd',
                'tgl_pajak_sd',
                'tglakhirpajak',
                'tgl_akhir_pajak',
                'akhirpajak',
                'masa_pajak',
                'masapajak',
                'tgljatuhtempo',
                'tgl_jatuh_tempo',
                'jatuhtempo',
                'jatuh_tempo',
                'tgltempo',
                'tgl_tempo',
                'tglexpired',
                'expired',
                'tglakhir',
                'tgakhir',
              ],
              [['pajak', 'sd'], ['pajak', 'sampai'], ['tgl', 'pajak'], ['akhir', 'pajak'], ['jatuh', 'tempo'], ['tgl', 'tempo'], ['tgl', 'akhir']],
            ))

            bodyRows.push([
              centeredCell(String(index + 1), 3),
              centeredCell(formatNoSeri(getFirstValue(row, ['notice', 'noseri', 'no_seri'])), 3),
              centeredCell(getFirstValue(row, ['noskp', 'no_skp', 'skp']), 3),
              { content: nopol, styles: { halign: 'center', fontStyle: 'bold' } },
              { content: merkTipe, styles: { halign: 'center' } },
              { content: noRangka, styles: { halign: 'center' } },
              centeredCell(tanggalLokasiLaporan, 3),
              amountCell(pkb),
              amountCell(bbnKb),
              amountCell(pkb + bbnKb),
              centeredCell(pajakSd, 3),
            ])
            bodyRows.push([
              { content: namaPemilik, styles: { halign: 'center' } },
              { content: model || jenisKendaraan, styles: { halign: 'center' } },
              { content: noMesin, styles: { halign: 'center' } },
              amountCell(pkbDenda),
              amountCell(bbnKbDenda),
              amountCell(pkbDenda + bbnKbDenda),
            ])
            bodyRows.push([
              { content: alamatPemilik, styles: { halign: 'center' } },
              { content: tahunBuat, styles: { halign: 'center' } },
              { content: noBpkb, styles: { halign: 'center' } },
              amountCell(pkbTotal, true),
              amountCell(bbnKbTotal, true),
              amountCell(total, true),
            ])
          })
          return bodyRows
        }
        const emptyPerObjekBodyRows = (): TableCell[][] => [
          [
            centeredCell('0', 3),
            centeredCell('', 3),
            centeredCell('', 3),
            '',
            '',
            '',
            centeredCell('', 3),
            '',
            '',
            '',
            centeredCell('', 3),
          ],
          ['', '', '', '', '', ''],
          ['', '', '', '', '', ''],
          [
            {
              content: '',
              colSpan: 7,
              styles: { minCellHeight: 10 },
            },
            '',
            '',
            '',
            '',
          ],
        ]

        let grandPkb = 0
        let grandBbnKb = 0
        let grandTotal = 0
        renderedTnkGroups.forEach(([groupTitle, groupRows], groupIndex) => {
          if (groupIndex > 0) doc.addPage(getPdfFormat(paperSize), 'landscape')
          drawPerObjekHeader(groupTitle)
          const groupPkb = groupRows.reduce((sum, row) => sum + getPerObjekPkbAmount(row) + getPerObjekPkbDendaAmount(row), 0)
          const groupBbnKb = groupRows.reduce((sum, row) => sum + getPerObjekBbnKbAmount(row) + getPerObjekBbnKbDendaAmount(row), 0)
          const groupTotal = groupPkb + groupBbnKb
          grandPkb += groupPkb
          grandBbnKb += groupBbnKb
          grandTotal += groupTotal
          const body = groupRows.length > 0 ? perObjekBodyRows(groupRows) : emptyPerObjekBodyRows()
          if (
            groupRows.length > 0 &&
            (!isBulananVehicleReport || isBulananLokasiBayarPerJenisKendaraan || isBulananWilayahRegistrasi)
          ) {
            body.push([
              {
                content: isBulananWilayahRegistrasi
                  ? `Jumlah Penerimaan  ${formatReportDateLong(groupTitle)}`
                  : `Jumlah Penerimaan Kendaraan ${groupTitle}`,
                colSpan: 7,
                styles: { halign: 'center', fontStyle: 'bold' },
              },
              amountCell(groupPkb, true),
              amountCell(groupBbnKb, true),
              amountCell(groupTotal, true),
              '',
            ])
          }
          if (groupIndex === renderedTnkGroups.length - 1) {
            body.push([
              {
                content: 'JUMLAH TOTAL',
                colSpan: 7,
                styles: { halign: 'center', fontStyle: 'bold' },
              },
              amountCell(grandPkb, true),
              amountCell(grandBbnKb, true),
              amountCell(grandTotal, true),
              '',
            ])
          }

          autoTable(doc, {
            startY: perObjekTableStartY,
            head: [[
              'No',
              'No.Seri\nSKP',
              'Nomor\nSKP',
              'Nomor Polisi\nNama Pemilik / Alamat Pemilik',
              'Merk / Tipe / Model\nTahun Buat',
              'No.Rangka / No.Mesin\nNo.BPKB',
              isBulananWilayahRegistrasi
                ? 'Tgl Bayar\nLokasi'
                : isBulananVehicleReport ? 'Tanggal\nBayar' : 'Tanggal\nKetetapan',
              'PKB\nSanksi Adm',
              'BBN-KB\nSanksi Adm',
              'PKB + BBN-KB\nSanksi Adm',
              'Pajak\ns/d',
            ]],
            body,
            theme: 'grid',
            styles: {
              font: 'helvetica',
              fontSize: 6.6,
              cellPadding: { top: 2.2, right: 1.2, bottom: 2.2, left: 1.2 },
              lineWidth: 0.15,
              lineColor: [120, 120, 120],
              textColor: [20, 20, 20],
              valign: 'middle',
              minCellHeight: 12.5,
            },
            headStyles: {
              fillColor: [255, 255, 255],
              textColor: [20, 20, 20],
              fontStyle: 'bold',
              halign: 'center',
              valign: 'middle',
              lineWidth: 0.3,
              lineColor: [70, 70, 70],
              minCellHeight: 22,
            },
            columnStyles: {
              0: { halign: 'center', cellWidth: 18 },
              1: { halign: 'center', cellWidth: 38 },
              2: { halign: 'center', cellWidth: 38 },
              3: { cellWidth: 225 },
              4: { cellWidth: 94 },
              5: { cellWidth: 86 },
              6: { halign: 'center', cellWidth: 44 },
              7: { halign: 'right', cellWidth: 65 },
              8: { halign: 'right', cellWidth: 65 },
              9: { halign: 'right', cellWidth: 65 },
              10: { halign: 'center', cellWidth: perObjekTableWidth - 738 },
            },
            margin: { left: perObjekMarginX, right: perObjekMarginX, bottom: 22, top: perObjekTableTopMargin },
          })
        })

        const perObjekTableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
        const lastFinalY = perObjekTableState.lastAutoTable?.finalY ?? perObjekTableStartY
        const pagesBeforeSignature = doc.getNumberOfPages()
        if (lastFinalY + 82 > pageHeight - 16) {
          doc.addPage(getPdfFormat(paperSize), 'landscape')
        }
        const signaturePage = doc.getNumberOfPages()
        doc.setPage(signaturePage)
        const signatureBaseY = signaturePage === pagesBeforeSignature ? lastFinalY + 36 : 62
        const leftSignatureX = perObjekMarginX + 110
        const rightSignatureX = pageWidth - perObjekMarginX - 110
        const signatureNameY = signatureBaseY + 42
        const jabatan = 'Pengatur Tk I I/d'
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        if (!isBulananVehicleReport) {
          doc.text('Mengetahui', leftSignatureX, signatureBaseY, { align: 'center' })
        }
        doc.text(`Ternate, ${formatTanggalPanjang(tanggalPenerimaan)}`, rightSignatureX, signatureBaseY - 8, { align: 'center' })
        doc.text('Bendahara Penerima', rightSignatureX, signatureBaseY + 4, { align: 'center' })
        doc.setFont('helvetica', 'bold')
        if (!isBulananVehicleReport) {
          doc.text(mengetahuiLabel.toUpperCase(), leftSignatureX, signatureNameY, { align: 'center' })
        }
        doc.text(bendaharaLabel.toUpperCase(), rightSignatureX, signatureNameY, { align: 'center' })
        doc.setLineWidth(0.35)
        if (!isBulananVehicleReport) {
          doc.line(leftSignatureX - 46, signatureNameY + 2, leftSignatureX + 46, signatureNameY + 2)
        }
        doc.line(rightSignatureX - 46, signatureNameY + 2, rightSignatureX + 46, signatureNameY + 2)
        doc.setFont('helvetica', 'normal')
        if (!isBulananVehicleReport) {
          doc.text(jabatan, leftSignatureX, signatureNameY + 12, { align: 'center' })
        }
        doc.text(jabatan, rightSignatureX, signatureNameY + 12, { align: 'center' })
        if (!isBulananVehicleReport) {
          doc.text(`NIP. ${bendaharaNip}`, leftSignatureX, signatureNameY + 24, { align: 'center' })
        }
        doc.text(`NIP. ${bendaharaNip}`, rightSignatureX, signatureNameY + 24, { align: 'center' })

        const totalPages = doc.getNumberOfPages()
        for (let i = 1; i <= totalPages; i += 1) {
          doc.setPage(i)
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(6.8)
          if (!perObjekHeaderPages.has(i)) {
          doc.text(formatPeriodeDisplay(tanggalPenerimaan), perObjekMarginX, 20)
          }
          doc.text(
            `Hal. ${i} / ${totalPages}`,
            pageWidth - perObjekMarginX,
            perObjekHeaderPages.has(i) ? 93 : 20,
            { align: 'right' },
          )
          if (i !== signaturePage) {
            doc.setLineWidth(0.4)
            doc.line(perObjekMarginX, pageHeight - 10, pageWidth - perObjekMarginX, pageHeight - 10)
          }
        }

        window.open(doc.output('bloburl'), '_blank')
        return
      }

      const buildGroupBodyRows = (jph: string, groupRows: Array<Record<string, unknown>>): TableCell[][] => {
        const groupBodyRows: TableCell[][] = [[
          {
            content: formatJphGroupTitle(jph),
            colSpan: 9,
            styles: {
              fillColor: [230, 230, 230],
              fontStyle: 'bold',
              halign: 'left',
              textColor: [20, 20, 20],
            },
          },
        ]]

        const pushDetailRow = (row: Record<string, unknown>, index: number) => {
          const pokok = getPokokAmount(row)
          const denda = getDendaAmount(row)
          groupBodyRows.push([
            String(index + 1),
            formatNoSeri(getFirstValue(row, ['notice'])),
            getFirstValue(row, ['noskp', 'no_skp', 'skp']),
            getRowTnk(row),
            getNamaAlamatWajibPajak(row),
            getFirstValue(row, ['obn']),
            formatNumber(pokok),
            formatNumber(denda),
            formatNumber(pokok + denda),
          ])
        }

        const pushSubtotalRow = (label: string, subtotalRows: Array<Record<string, unknown>>) => {
          const totalPokok = subtotalRows.reduce((sum, row) => sum + getPokokAmount(row), 0)
          const totalDenda = subtotalRows.reduce((sum, row) => sum + getDendaAmount(row), 0)
          groupBodyRows.push([
            {
              content: label,
              colSpan: 6,
              styles: {
                fontStyle: 'bold',
                halign: 'center',
                textColor: [20, 20, 20],
              },
            },
            {
              content: formatNumber(totalPokok),
              styles: { fontStyle: 'bold', halign: 'right', textColor: [20, 20, 20] },
            },
            {
              content: formatNumber(totalDenda),
              styles: { fontStyle: 'bold', halign: 'right', textColor: [20, 20, 20] },
            },
            {
              content: formatNumber(totalPokok + totalDenda),
              styles: { fontStyle: 'bold', halign: 'right', textColor: [20, 20, 20] },
            },
          ])
        }

        const shouldGroupByTnk = isPnbpGroup(jph) || (activeIsPerObjek && isPkbBbnGroup(jph))

        if (shouldGroupByTnk) {
          const rowsByTnk = new Map<string, Array<Record<string, unknown>>>()
          groupRows.forEach((row) => {
            const tnkGroup = getTnkGroupName(getRowTnk(row))
            rowsByTnk.set(tnkGroup, [...(rowsByTnk.get(tnkGroup) ?? []), row])
          })

          Array.from(rowsByTnk.entries())
            .sort(([a], [b]) => {
              const orderDiff = getTnkGroupOrder(a) - getTnkGroupOrder(b)
              if (orderDiff !== 0) return orderDiff
              return a.localeCompare(b, 'id-ID', { numeric: true, sensitivity: 'base' })
            })
            .forEach(([tnkGroup, tnkRows]) => {
              tnkRows.forEach((row, index) => pushDetailRow(row, index))
              pushSubtotalRow(`Kendaraan ${tnkGroup}`, tnkRows)
            })
          pushSubtotalRow(formatJphGroupTitle(jph), groupRows)
        } else {
          groupRows.forEach((row, index) => pushDetailRow(row, index))
          pushSubtotalRow(formatJphGroupTitle(jph), groupRows)
        }

        return groupBodyRows
      }

      const renderDetailTable = (jph: string, groupRows: Array<Record<string, unknown>>, showReportHeader: boolean) => {
        const groupStartPage = doc.getNumberOfPages()
        const startY = showReportHeader ? tableStartY : tableStartYWithoutHeader
        if (showReportHeader) {
          detailHeaderPages.add(groupStartPage)
          drawReportHeader(
            doc,
            pageWidth,
            selectedJenisPenerimaanTitle,
            filterStatus,
            selectedUptLabel,
            tanggalPenerimaan,
            bendaharaLabel,
          )
        }
        pageTableStartY[groupStartPage] = startY
        autoTable(doc, {
          startY,
          head: [['No', 'No.Seri', 'No.SKP', 'TNK', 'Nama / Alamat Wajib Pajak', 'No.Polisi', 'Pokok', 'Denda', 'Jumlah']],
          body: buildGroupBodyRows(jph, groupRows),
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: REPORT_TABLE_FONT_SIZE,
            cellPadding: { top: 3, right: 1, bottom: 3, left: 1 },
            overflow: 'linebreak',
            lineWidth: 0.15,
            lineColor: [120, 120, 120],
            valign: 'top',
            minCellHeight: 16,
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [20, 20, 20],
            fontStyle: 'bold',
            halign: 'center',
            valign: 'middle',
            lineWidth: 0.3,
            lineColor: [90, 90, 90],
            minCellHeight: 29,
            cellPadding: { top: 9, right: 1, bottom: 9, left: 1 },
          },
          margin: { left: DETAIL_TABLE_MARGIN_X, right: DETAIL_TABLE_MARGIN_X, bottom: 24, top: tableTopMargin },
          columnStyles: {
            0: { halign: 'center', cellWidth: 16.2 },
            1: { cellWidth: 38.4 },
            2: { cellWidth: 38 },
            3: { halign: 'center', cellWidth: 38.4 },
            4: { cellWidth: 197.7 },
            5: { cellWidth: 54.9 },
            6: { halign: 'right', cellWidth: 48.6 },
            7: { halign: 'right', cellWidth: 48.6 },
            8: { halign: 'right', cellWidth: 48.7 },
          },
          didDrawPage: () => {
            const currentPage = doc.getCurrentPageInfo().pageNumber
            if (!pageTableStartY[currentPage]) {
              pageTableStartY[currentPage] = currentPage === groupStartPage ? startY : tableTopMargin
            }
          },
        })
      }

      if (orderedGroups.length === 0) {
        renderDetailTable('Lainnya', [], true)
      } else {
        orderedGroups.forEach(([jph, groupRows], groupIndex) => {
          if (groupIndex > 0) doc.addPage()
          renderDetailTable(jph, groupRows, groupIndex === 0)
        })
      }

      const rowsFor = (predicate: (name: string) => boolean) =>
        orderedGroups.flatMap(([jph, groupRows]) => (predicate(normalizeJphGroupName(jph).toUpperCase()) ? groupRows : []))
      const pkbBbnRowsFromRows = (items: Array<Record<string, unknown>>) =>
        items.filter((row) => {
          const name = normalizeJphGroupName(getFirstValue(row, ['jph'])).toUpperCase()
          return !name.includes('PNBP') && (name.includes('PKB') || name.includes('BBN'))
        })
      const sumPokok = (items: Array<Record<string, unknown>>) => items.reduce((sum, row) => sum + getPokokAmount(row), 0)
      const sumDenda = (items: Array<Record<string, unknown>>) => items.reduce((sum, row) => sum + getDendaAmount(row), 0)
      const getFirstUplUdlTotal = (items: Array<Record<string, unknown>>) => {
        const row = items.find((item) => getUplUdlAmount(item) > 0)
        return row ? getUplUdlAmount(row) : 0
      }
      const getFirstPylDylTotal = (items: Array<Record<string, unknown>>) => {
        const row = items.find((item) => getPylDylAmount(item) > 0)
        return row ? getPylDylAmount(row) : 0
      }
      const getCumulativePkbBbnTotal = (items: Array<Record<string, unknown>>) => {
        const detailRows = pkbBbnRowsFromRows(items)
        const detailTotal = sumPokok(detailRows) + sumDenda(detailRows)
        if (detailTotal > 0) return detailTotal

        const summaryRow = items.find((row) => {
          const label = getFirstValue(row, ['uraian', 'keterangan', 'label', 'nama', 'jph']).toUpperCase()
          return label.includes('PKB') && label.includes('BBN') && !label.includes('PNBP')
        })
        return summaryRow ? getSummaryAmount(summaryRow) : 0
      }
      const summaryLine = (label: string, value: number, fisik?: number): TableCell[] => [
        label,
        formatNumberOrDash(value),
        fisik === undefined ? '' : formatNumberOrDash(fisik),
      ]
      const summaryAmountLine = (label: string, value: number): TableCell[] => [
        label,
        formatNumberOrDash(value),
        '',
      ]
      const summaryMerged = (label: string, shaded = false): TableCell[] => [
        {
          content: label,
          colSpan: 3,
          styles: {
            fillColor: shaded ? [217, 217, 217] : [255, 255, 255],
            fontStyle: 'bold',
            halign: 'left',
            textColor: [0, 0, 0],
          },
        },
      ]
      const summaryMonthRow = (label: string, value: string): TableCell[] => [
        {
          content: '',
          colSpan: 2,
          summaryMonthLabel: label,
          summaryMonthValue: value,
          styles: {
            fillColor: [217, 217, 217],
            fontStyle: 'bold',
            halign: 'left',
            textColor: [0, 0, 0],
          },
        },
        {
          content: '',
          styles: {
            fillColor: [217, 217, 217],
            fontStyle: 'bold',
            halign: 'right',
            textColor: [0, 0, 0],
          },
        },
      ]
      const summarySpacerRow = (shaded = false, minCellHeight = 19): TableCell[] => [
        {
          content: '',
          colSpan: 3,
          styles: {
            fillColor: shaded ? [217, 217, 217] : [255, 255, 255],
            minCellHeight,
            textColor: [0, 0, 0],
          },
        },
      ]
      const summarySubtotal = (label: string, value: number, fisik?: number, shaded = false): TableCell[] => [
        {
          content: label,
          styles: {
            fillColor: shaded ? [217, 217, 217] : [255, 255, 255],
            fontStyle: 'bold',
            halign: 'left',
            cellPadding: label.startsWith('Sub Total')
              ? { top: 3.2, right: 1.5, bottom: 3.2, left: 63 }
              : undefined,
            textColor: [0, 0, 0],
          },
        },
        {
          content: formatNumberOrDash(value),
          styles: { fillColor: shaded ? [217, 217, 217] : [255, 255, 255], fontStyle: 'bold', halign: 'right', textColor: [0, 0, 0] },
        },
        {
          content: fisik === undefined ? '' : formatNumberOrDash(fisik),
          styles: { fillColor: shaded ? [217, 217, 217] : [255, 255, 255], fontStyle: 'bold', halign: 'right', textColor: [0, 0, 0] },
        },
      ]

      const pkbRows = rowsFor((name) => name.includes('PKB') && !name.includes('BBN') && !name.includes('PNBP'))
      const bbnIOnlyRows = rowsFor((name) => name.includes('BBN') && !(name.includes('II') || name.includes(' 2') || name.endsWith('2')))
      const bbnIIRows = rowsFor((name) => name.includes('BBN') && (name.includes('II') || name.includes(' 2') || name.endsWith('2')))
      const swdklljRows = rowsFor((name) => name.includes('SWDKLLJ'))
      const iwkbuRows = rowsFor((name) => name.includes('IWKBU'))
      const pnbpRows = rowsFor((name) => name.includes('PNBP'))
      const pkbBbnRows = [...pkbRows, ...bbnIOnlyRows, ...bbnIIRows]
      const allRows = orderedGroups.flatMap(([, groupRows]) => groupRows)

      const pkbTotal = sumPokok(pkbRows) + sumDenda(pkbRows)
      const bbnITotal = sumPokok(bbnIOnlyRows) + sumDenda(bbnIOnlyRows)
      const bbnIITotal = sumPokok(bbnIIRows) + sumDenda(bbnIIRows)
      const pkbBbnTotal = pkbTotal + bbnITotal + bbnIITotal
      const swdklljTotal = sumPokok(swdklljRows) + sumDenda(swdklljRows)
      const iwkbuTotal = sumPokok(iwkbuRows) + sumDenda(iwkbuRows)
      const penerimaanJasaRaharjaTotal = swdklljTotal + iwkbuTotal
      const pnbpTotal = sumPokok(pnbpRows) + sumDenda(pnbpRows)
      const totalPenerimaanHarian = pkbBbnTotal + swdklljTotal + iwkbuTotal
      const formattedTanggal = formatTanggalPanjang(tanggalPenerimaan)
      const previousTanggal = formatTanggalPanjang(getPreviousDateValue(tanggalPenerimaan))
      const shortTanggal = formattedTanggal
      const previousShortTanggal = previousTanggal
      const bulanTahun = formatBulanTahun(tanggalPenerimaan)
      const uplUdlTotal =
        getFirstUplUdlTotal(rows) || getFirstUplUdlTotal(cumulativeCurrentRows) || getFirstUplUdlTotal(cumulativeCurrentSummaryRows)
      const cumulativeCurrentPkbBbnTotal =
        uplUdlTotal > 0
          ? uplUdlTotal + pkbBbnTotal
          : cumulativeCurrentRows.length > 0 || cumulativeCurrentSummaryRows.length > 0
          ? getCumulativePkbBbnTotal([...cumulativeCurrentRows, ...cumulativeCurrentSummaryRows])
          : null
      const directPreviousPkbBbnTotal =
        cumulativePreviousRows.length > 0 || cumulativePreviousSummaryRows.length > 0
          ? getCumulativePkbBbnTotal([...cumulativePreviousRows, ...cumulativePreviousSummaryRows])
          : null
      const cumulativePreviousPkbBbnTotal =
        uplUdlTotal > 0
          ? uplUdlTotal
          : cumulativeCurrentPkbBbnTotal !== null && cumulativeCurrentPkbBbnTotal > pkbBbnTotal
          ? cumulativeCurrentPkbBbnTotal - pkbBbnTotal
          : directPreviousPkbBbnTotal
      const metricSourceRows = rows.length > 0 ? rows : cumulativeCurrentRows.length > 0 ? cumulativeCurrentRows : cumulativeCurrentSummaryRows
      const jiwTotal = getFirstMetricFromRows(metricSourceRows, ['jiw'], []).amount
      const jrlTotal = getFirstMetricFromRows(metricSourceRows, ['jrl'], []).amount
      const swdklljBulanTotal = penerimaanJasaRaharjaTotal + jrlTotal - jiwTotal
      const jumlahSkp = getFirstNumberFromRows(
        metricSourceRows,
        ['js', 'jskp', 'jumlah_skp', 'jumlahskp', 'skp', 'fskp'],
        countExistingUniqueNotice(pkbRows),
      )
      const jumlahNotice = getFirstNumberFromRows(
        metricSourceRows,
        ['jn', 'jnotice', 'jnot', 'jumlah_notice', 'jumlahnotice', 'notice_count', 'fnotice', 'fnot'],
        countExistingUniqueNotice(allRows),
      )
      const jumlahKodeBayar = getFirstNumberFromRows(
        metricSourceRows,
        ['jb', 'jkodebayar', 'jkode_bayar', 'jkode', 'jkdbyr', 'jkb', 'jumlah_kode_bayar', 'jumlahkodebayar', 'kodebayar_count', 'fkodebayar', 'fkb'],
        countExistingUniqueNotice(allRows),
      )
      const jumlahNtpd = getFirstNumberFromRows(
        metricSourceRows,
        ['jt', 'jntpd', 'jumlah_ntpd', 'jumlahntpd', 'ntpd_count', 'fntpd'],
        countExistingUniqueNotice(allRows),
      )
      const jumlahKendaraan = getFirstNumberFromRows(
        metricSourceRows,
        ['jk', 'jkendaraan', 'jumlah_kendaraan', 'jumlahkendaraan', 'jkend', 'kendaraan_count', 'fkendaraan', 'fkend'],
        countExistingUniqueNotice(allRows),
      )
      const kendaraanLuar = getFirstNumberFromRows(
        metricSourceRows,
        ['jl', 'jluar', 'kendaraan_luar', 'kendaraanluar', 'luar_count', 'fluarkendaraan', 'fluar_kendaraan'],
        0,
      )
      const kendaraanInternal = getFirstNumberFromRows(
        metricSourceRows,
        ['ji', 'jinternal', 'kendaraan_internal', 'kendaraaninternal', 'internal_count', 'finternal', 'fint'],
        Math.max(jumlahKendaraan - kendaraanLuar, 0),
      )
      const totalPenerimaanPreviousFromRecord =
        getFirstPylDylTotal(metricSourceRows) ||
        getFirstPylDylTotal(cumulativeCurrentRows) ||
        getFirstPylDylTotal(cumulativeCurrentSummaryRows)
      const kotaTernateDibayarWilayahLain = getFirstMetricFromRows(metricSourceRows, ['luar'], ['fluar'])
      const wilayahLainDibayarKotaTernateRaw = getFirstMetricFromRows(metricSourceRows, ['reg'], ['freg'])
      const wilayahLainDibayarKotaTernate = {
        amount: wilayahLainDibayarKotaTernateRaw.amount > 0
          ? -wilayahLainDibayarKotaTernateRaw.amount
          : wilayahLainDibayarKotaTernateRaw.amount,
        fisik: wilayahLainDibayarKotaTernateRaw.fisik > 0
          ? -wilayahLainDibayarKotaTernateRaw.fisik
          : wilayahLainDibayarKotaTernateRaw.fisik,
      }
      const penerimaanKotaTernateTotal =
        pkbBbnTotal + kotaTernateDibayarWilayahLain.amount + wilayahLainDibayarKotaTernate.amount
      const penerimaanKotaTernateFisik =
        countUniquePokokNotice(pkbBbnRows) + kotaTernateDibayarWilayahLain.fisik + wilayahLainDibayarKotaTernate.fisik
      const totalPenerimaanPrevious =
        totalPenerimaanPreviousFromRecord || (cumulativePreviousPkbBbnTotal ?? 0) + jrlTotal - jiwTotal
      const totalPenerimaanCurrent =
        totalPenerimaanPrevious > 0 ? totalPenerimaanPrevious + totalPenerimaanHarian : totalPenerimaanHarian

      const isBankPersepsi = filterStatus === '0'
      const isNonBankPersepsi = filterStatus === '1'
      const isProvinceOnlySummary = jenisPenerimaan === 'P' || jenisPenerimaan === 'K'
      const isPenerimaanProvinsiDanOpsen = jenisPenerimaan === 'S'
      const isPenerimaanProvinsi = jenisPenerimaan === 'P'
      const isPenerimaanOpsen = jenisPenerimaan === 'K'
      const isFilteredOpsenSummary = (isBankPersepsi || isNonBankPersepsi) && isPenerimaanOpsen
      const isFilteredCombinedSummary = (isBankPersepsi || isNonBankPersepsi) && isPenerimaanProvinsiDanOpsen
      const provinceSummaryRows: TableCell[][] = [
        summaryLine('Pokok  PKB', sumPokok(pkbRows), countUniquePokokNotice(pkbRows)),
        summaryLine('Denda  PKB', sumDenda(pkbRows), countUniqueDendaNotice(pkbRows)),
        summarySubtotal('Sub Total  PKB', pkbTotal, undefined),
        summaryLine('Pokok  BBN-KB I', sumPokok(bbnIOnlyRows), countUniquePokokNotice(bbnIOnlyRows)),
        summaryLine('Denda  BBN-KB I', sumDenda(bbnIOnlyRows), countUniqueDendaNotice(bbnIOnlyRows)),
        summarySubtotal('Sub Total  BBN-KB I', bbnITotal, undefined),
        summaryLine('Pokok  BBN-KB II', sumPokok(bbnIIRows), countUniquePokokNotice(bbnIIRows)),
        summaryLine('Denda  BBN-KB II', sumDenda(bbnIIRows), countUniqueDendaNotice(bbnIIRows)),
        summarySubtotal('Sub Total  BBN-KB II', bbnIITotal, undefined),
        summarySubtotal(`PKB / BBN-KB  ${shortTanggal}`, pkbBbnTotal, countUniquePokokNotice(pkbBbnRows)),
        ...(cumulativePreviousPkbBbnTotal !== null
          ? [summaryAmountLine(`PKB / BBN-KB    s.d. ${previousShortTanggal}`, cumulativePreviousPkbBbnTotal)]
          : []),
        ...(cumulativeCurrentPkbBbnTotal !== null
          ? [summarySubtotal(`PKB / BBN-KB    s.d. ${shortTanggal}`, cumulativeCurrentPkbBbnTotal, undefined, true)]
          : []),
        summaryLine(
          'Kendaraan Kota Ternate dibayar di Wilayah Lain',
          kotaTernateDibayarWilayahLain.amount,
          kotaTernateDibayarWilayahLain.fisik,
        ),
        summaryLine(
          'Kendaraan Wilayah Lain dibayar di Kota Ternate',
          wilayahLainDibayarKotaTernate.amount,
          wilayahLainDibayarKotaTernate.fisik,
        ),
        summarySubtotal(`Penerimaan Kota Ternate  ${shortTanggal}`, penerimaanKotaTernateTotal, penerimaanKotaTernateFisik, true),
      ]

      const filteredProvinceSummaryRows: TableCell[][] = [
        summaryLine('Pokok  PKB', sumPokok(pkbRows), countUniquePokokNotice(pkbRows)),
        summaryLine('Denda  PKB', sumDenda(pkbRows), countUniqueDendaNotice(pkbRows)),
        summarySubtotal('Sub Total  PKB', pkbTotal, undefined),
        summaryLine('Pokok  BBN-KB I', sumPokok(bbnIOnlyRows), countUniquePokokNotice(bbnIOnlyRows)),
        summaryLine('Denda  BBN-KB I', sumDenda(bbnIOnlyRows), countUniqueDendaNotice(bbnIOnlyRows)),
        summarySubtotal('Sub Total  BBN-KB I', bbnITotal, undefined),
        summaryLine('Pokok  BBN-KB II', sumPokok(bbnIIRows), countUniquePokokNotice(bbnIIRows)),
        summaryLine('Denda  BBN-KB II', sumDenda(bbnIIRows), countUniqueDendaNotice(bbnIIRows)),
        summarySubtotal('Sub Total  BBN-KB II', bbnIITotal, undefined),
        summarySubtotal(`PKB / BBN-KB  Provinsi  ${shortTanggal}`, pkbBbnTotal, countUniquePokokNotice(pkbBbnRows)),
        summarySpacerRow(false, 20),
        summarySpacerRow(true, 24),
        summarySpacerRow(false, 20),
        summarySpacerRow(false, 20),
        summarySpacerRow(true, 24),
      ]

      const filteredOpsenSummaryRows: TableCell[][] = [
        summaryLine('Pokok  PKB', sumPokok(pkbRows), undefined),
        summaryLine('Denda  PKB', sumDenda(pkbRows), undefined),
        summarySubtotal('Sub Total  PKB', pkbTotal, undefined),
        summaryLine('Pokok  BBN-KB I', sumPokok(bbnIOnlyRows), undefined),
        summaryLine('Denda  BBN-KB I', sumDenda(bbnIOnlyRows), undefined),
        summarySubtotal('Sub Total  BBN-KB I', bbnITotal, undefined),
        summaryLine('Pokok  BBN-KB II', sumPokok(bbnIIRows), undefined),
        summaryLine('Denda  BBN-KB II', sumDenda(bbnIIRows), undefined),
        summarySubtotal('Sub Total  BBN-KB II', bbnIITotal, undefined),
        summarySubtotal(`PKB / BBN-KB  Opsen  ${shortTanggal}`, pkbBbnTotal, undefined),
        summarySpacerRow(false, 20),
        summarySpacerRow(true, 24),
        summarySpacerRow(false, 20),
        summarySpacerRow(false, 20),
        summarySpacerRow(true, 24),
      ]

      const bankPersepsiSummaryRows: TableCell[][] = [
        summaryLine('Pokok  PKB', sumPokok(pkbRows), undefined),
        summaryLine('Denda  PKB', sumDenda(pkbRows), undefined),
        summarySubtotal('Sub Total  PKB', pkbTotal, undefined),
        summaryLine('Pokok  BBN-KB I', sumPokok(bbnIOnlyRows), undefined),
        summaryLine('Denda  BBN-KB I', sumDenda(bbnIOnlyRows), undefined),
        summarySubtotal('Sub Total  BBN-KB I', bbnITotal, undefined),
        summaryLine('Pokok  BBN-KB II', sumPokok(bbnIIRows), undefined),
        summaryLine('Denda  BBN-KB II', sumDenda(bbnIIRows), undefined),
        summarySubtotal('Sub Total  BBN-KB II', bbnIITotal, undefined),
        summarySubtotal(`PKB / BBN-KB  ${shortTanggal}`, pkbBbnTotal, undefined),
        summarySpacerRow(false, 20),
        summarySpacerRow(true, 22),
        summarySpacerRow(false, 20),
        summarySpacerRow(false, 20),
        summarySpacerRow(true, 22),
        summarySpacerRow(false, 16),
        summaryLine('Pokok  SWDKLLJ', sumPokok(swdklljRows), undefined),
        summaryLine('Denda  SWDKLLJ', sumDenda(swdklljRows), undefined),
        summarySubtotal('Sub Total  SWDKLLJ', swdklljTotal, undefined),
        summaryLine('Pokok dan Denda  IWKBU', iwkbuTotal, undefined),
        summarySubtotal(`Penerimaan Jasa Raharja  ${shortTanggal}`, penerimaanJasaRaharjaTotal, undefined),
        summaryMonthRow(
          `Penerimaan ${bulanTahun}`,
          `IWKBU : ${formatNumberOrZero(jiwTotal)}        SWDKLLJ : ${formatNumberOrZero(swdklljBulanTotal)}`,
        ),
        summarySpacerRow(false, 20),
        summarySpacerRow(false, 20),
        summarySpacerRow(true, 22),
        summarySpacerRow(false, 20),
        summarySpacerRow(false, 20),
        summarySubtotal(`Total Penerimaan   ${shortTanggal}`, totalPenerimaanHarian, undefined),
        ...(totalPenerimaanPrevious > 0
          ? [summaryAmountLine(`Total Penerimaan   s.d. ${previousShortTanggal}`, totalPenerimaanPrevious)]
          : []),
        summarySubtotal(`Total Penerimaan   s.d. ${shortTanggal}`, totalPenerimaanCurrent, undefined, true),
      ]

      const summaryRows: TableCell[][] = (isBankPersepsi || isNonBankPersepsi) && isPenerimaanProvinsi
        ? filteredProvinceSummaryRows
        : isFilteredOpsenSummary
        ? filteredOpsenSummaryRows
        : isFilteredCombinedSummary ? bankPersepsiSummaryRows : isProvinceOnlySummary ? provinceSummaryRows : [
        ...provinceSummaryRows,
        summaryLine('Pokok  SWDKLLJ', sumPokok(swdklljRows), countUniquePokokNotice(swdklljRows)),
        summaryLine('Denda  SWDKLLJ', sumDenda(swdklljRows), countUniqueDendaNotice(swdklljRows)),
        summarySubtotal('Sub Total  SWDKLLJ', swdklljTotal, undefined),
        summaryLine('Pokok dan Denda  IWKBU', iwkbuTotal, countUniqueNotice(iwkbuRows.filter((row) => getPokokAmount(row) + getDendaAmount(row) > 0))),
        summarySubtotal(`Penerimaan Jasa Raharja  ${shortTanggal}`, penerimaanJasaRaharjaTotal, undefined),
        summaryMonthRow(
          `Penerimaan ${bulanTahun}`,
          `IWKBU : ${formatNumberOrZero(jiwTotal)}        SWDKLLJ : ${formatNumberOrZero(swdklljBulanTotal)}`,
        ),
        summaryLine('Pokok  PNBP', sumPokok(pnbpRows), countUniquePokokNotice(pnbpRows)),
        summaryLine('Denda  PNBP', sumDenda(pnbpRows), countUniqueDendaNotice(pnbpRows)),
        summarySubtotal(`Penerimaan PNBP  ${shortTanggal}`, pnbpTotal, undefined, true),
        summaryMerged(`Jumlah SKP : ${formatNumber(jumlahSkp)}        Jumlah Notice : ${formatNumber(jumlahNotice)}        Kode Bayar : ${formatNumber(jumlahKodeBayar)}        NTPD : ${formatNumber(jumlahNtpd)}`),
        summaryMerged(`Jumlah Kendaraan : ${formatNumber(jumlahKendaraan)}        Kendaraan Internal : ${formatNumber(kendaraanInternal)}        Kendaraan Luar : ${formatNumber(kendaraanLuar)}`),
        summarySubtotal(`Total Penerimaan   ${shortTanggal}`, totalPenerimaanHarian, undefined),
        ...(totalPenerimaanPrevious > 0
          ? [summaryAmountLine(`Total Penerimaan   s.d. ${previousShortTanggal}`, totalPenerimaanPrevious)]
          : []),
        summarySubtotal(`Total Penerimaan   s.d. ${shortTanggal}`, totalPenerimaanCurrent, undefined, true),
      ]

      doc.addPage(getPdfFormat(paperSize), 'portrait')
      const summaryPage = doc.getNumberOfPages()
      const summaryPageWidth = doc.internal.pageSize.getWidth()
      const summaryPageHeight = doc.internal.pageSize.getHeight()
      const summaryTableWidth = SUMMARY_TABLE_WIDTH
      const summaryMarginLeft = Math.max(SUMMARY_TABLE_LEFT, (summaryPageWidth - summaryTableWidth) / 2)
      const summaryMarginRight = summaryPageWidth - summaryMarginLeft - summaryTableWidth
      const currentSummaryStartY = isFilteredOpsenSummary ? 166 : summaryStartY
      pagesWithoutPageNumber.add(summaryPage)
      pageTableStartY[summaryPage] = currentSummaryStartY
      drawSummaryHeader(
        doc,
        summaryPageWidth,
        selectedJenisPenerimaanTitle,
        filterStatus,
        selectedUptLabel,
        tanggalPenerimaan,
        bendaharaLabel,
        isFilteredOpsenSummary,
      )
      autoTable(doc, {
        startY: currentSummaryStartY,
        head: [['URAIAN', 'NILAI (Rp)', 'FISIK']],
        body: summaryRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: SUMMARY_TABLE_FONT_SIZE,
          cellPadding: { top: 3.2, right: 1.5, bottom: 3.2, left: 1.5 },
          overflow: 'linebreak',
          lineWidth: 0,
          lineColor: [120, 120, 120],
          valign: 'middle',
          minCellHeight: 16,
          textColor: [0, 0, 0],
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          lineWidth: 0,
          lineColor: [70, 70, 70],
          minCellHeight: 16,
        },
        columnStyles: {
          0: { cellWidth: 190 },
          1: { cellWidth: 149 },
          2: { cellWidth: 49.2 },
        },
        didParseCell: (data) => {
          if (data.section !== 'body') return
          if (data.column.index === 1 || data.column.index === 2) {
            data.cell.styles.halign = 'right'
          }
          if ((isFilteredCombinedSummary || isFilteredOpsenSummary) && data.column.index === 2) {
            data.cell.text = ['']
          }
          const rawCell = data.cell.raw as TableCell | undefined
          const cellContent = typeof rawCell === 'object' && rawCell !== null && 'content' in rawCell
            ? String(rawCell.content)
            : String(data.cell.text?.join(' ') ?? '')

          if (data.column.index > 0 && data.cell.text.join('').trim() === '0') {
            data.cell.text = ['-']
          }
          if (data.column.index === 2 && data.cell.text.join('').trim() === '-') {
            data.cell.text = ['0']
          }

          if (cellContent.startsWith('Sub Total')) {
            data.cell.styles.lineWidth = 0
            data.cell.styles.lineColor = [70, 70, 70]
          }

          if (
            cellContent.startsWith('PKB / BBN-KB') ||
            cellContent.startsWith('Penerimaan Kota') ||
            cellContent.startsWith('Penerimaan PNBP') ||
            cellContent.startsWith('Total Penerimaan') ||
            /^Penerimaan\s+\S+\s+\d{4}/.test(cellContent)
          ) {
            data.cell.styles.lineWidth = 0
            data.cell.styles.lineColor = [70, 70, 70]
          }
        },
        didDrawCell: (data) => {
          if (data.section !== 'body' && data.section !== 'head') return
          const { cell, doc: tableDoc } = data
          const lineColor = Array.isArray(cell.styles.lineColor)
            ? cell.styles.lineColor
            : [120, 120, 120]
          const rawCell = cell.raw as TableCell | undefined
          const cellContent = typeof rawCell === 'object' && rawCell !== null && 'content' in rawCell
            ? String(rawCell.content)
            : String(cell.text?.join(' ') ?? '')
          const summaryMonthLabel = typeof rawCell === 'object' && rawCell !== null && 'summaryMonthLabel' in rawCell
            ? String(rawCell.summaryMonthLabel)
            : ''
          const summaryMonthValue = typeof rawCell === 'object' && rawCell !== null && 'summaryMonthValue' in rawCell
            ? String(rawCell.summaryMonthValue)
            : ''
          if (summaryMonthLabel || summaryMonthValue) {
            tableDoc.setFont('helvetica', 'bold')
            tableDoc.setFontSize(SUMMARY_TABLE_FONT_SIZE)
            tableDoc.setTextColor(0, 0, 0)
            const textY = cell.y + cell.height / 2 + SUMMARY_TABLE_FONT_SIZE * 0.34
            tableDoc.text(summaryMonthLabel, cell.x + 1.5, textY, { align: 'left' })
            tableDoc.text(summaryMonthValue, cell.x + cell.width - 1.5, textY, { align: 'right' })
          }
          const isStrongLine =
            data.section === 'head' ||
            cellContent.startsWith('Sub Total') ||
            cellContent.startsWith('PKB / BBN-KB') ||
            cellContent.startsWith('Penerimaan Kota') ||
            cellContent.startsWith('Penerimaan PNBP') ||
            cellContent.startsWith('Total Penerimaan') ||
            Boolean(summaryMonthLabel) ||
            /^Penerimaan\s+\S+\s+\d{4}/.test(cellContent)
          const skipTopLine = cellContent.startsWith('Jumlah Kendaraan')
          const skipBottomLine = cellContent.startsWith('Jumlah SKP')
          const lineWidth = isStrongLine ? 0.25 : 0.15
          tableDoc.setDrawColor(lineColor[0], lineColor[1], lineColor[2])
          tableDoc.setLineWidth(lineWidth)
          if (!skipTopLine) {
            tableDoc.line(cell.x, cell.y, cell.x + cell.width, cell.y)
          }
          if (!skipBottomLine) {
            tableDoc.line(cell.x, cell.y + cell.height, cell.x + cell.width, cell.y + cell.height)
          }
        },
        margin: { left: summaryMarginLeft, right: summaryMarginRight, bottom: 24, top: tableTopMargin },
        didDrawPage: () => {
          const currentPage = doc.getCurrentPageInfo().pageNumber
          if (!pageTableStartY[currentPage]) {
            pageTableStartY[currentPage] = currentPage === summaryPage ? currentSummaryStartY : tableTopMargin
          }
          pagesWithoutPageNumber.add(currentPage)
        },
      })

      const summaryTableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
      let signatureY = (summaryTableState.lastAutoTable?.finalY ?? tableStartY) + 36
      const signatureHeight = 96

      if (signatureY + signatureHeight > summaryPageHeight - 24) {
        doc.addPage(getPdfFormat(paperSize), 'portrait')
        const signaturePage = doc.getNumberOfPages()
        pagesWithoutPageNumber.add(signaturePage)
        pageTableStartY[signaturePage] = 34
        signatureY = 54
      }

      const signaturePageWidth = doc.internal.pageSize.getWidth()
      const signatureTableLeft = Math.max(SUMMARY_TABLE_LEFT, (signaturePageWidth - summaryTableWidth) / 2)
      const leftSignatureX = signatureTableLeft + 54
      const rightSignatureX = signatureTableLeft + summaryTableWidth - 54
      const signatureNameY = signatureY + 52
      const jabatan = 'Pengatur Tk I I/d'

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.text('Mengetahui', leftSignatureX, signatureY, { align: 'center' })
      doc.text(formatTanggalPanjang(tanggalPenerimaan), rightSignatureX, signatureY - 14, { align: 'center' })
      doc.text('Bendahara Penerima', rightSignatureX, signatureY, { align: 'center' })

      doc.setFont('helvetica', 'bold')
      doc.text(mengetahuiLabel.toUpperCase(), leftSignatureX, signatureNameY, { align: 'center' })
      doc.text(bendaharaLabel.toUpperCase(), rightSignatureX, signatureNameY, { align: 'center' })
      doc.setLineWidth(0.4)
      doc.line(leftSignatureX - 48, signatureNameY + 2, leftSignatureX + 48, signatureNameY + 2)
      doc.line(rightSignatureX - 48, signatureNameY + 2, rightSignatureX + 48, signatureNameY + 2)

      doc.setFont('helvetica', 'normal')
      doc.text(jabatan, leftSignatureX, signatureNameY + 14, { align: 'center' })
      doc.text(jabatan, rightSignatureX, signatureNameY + 14, { align: 'center' })
      doc.text(`NIP. ${bendaharaNip}`, leftSignatureX, signatureNameY + 28, { align: 'center' })
      doc.text(`NIP. ${bendaharaNip}`, rightSignatureX, signatureNameY + 28, { align: 'center' })

      const totalPages = doc.getNumberOfPages()
      for (let i = 1; i <= totalPages; i += 1) {
        doc.setPage(i)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(REPORT_TABLE_FONT_SIZE)
        if (!pagesWithoutPageNumber.has(i)) {
          const pageNumberY = Math.max((pageTableStartY[i] ?? tableTopMargin) - 10, 18)
          const detailTableRightX = DETAIL_TABLE_MARGIN_X + DETAIL_TABLE_WIDTH
          if (!detailHeaderPages.has(i)) {
            doc.text(formatPeriodeDisplay(tanggalPenerimaan), DETAIL_TABLE_MARGIN_X, pageNumberY)
          }
          doc.text(`Hal. ${i} / ${totalPages}`, detailTableRightX, pageNumberY, { align: 'right' })
          doc.setLineWidth(0.5)
          doc.line(DETAIL_TABLE_MARGIN_X, pageHeight - 10, detailTableRightX, pageHeight - 10)
        }
      }

      window.open(doc.output('bloburl'), '_blank')
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Gagal mencetak report rekap penerimaan.')
    } finally {
      setReportLoading(false)
    }
  }

  return (
    <div className="w-full overflow-x-auto">
      <div
        className={`relative min-w-[980px] border rounded-md ${isDarkMode ? 'border-slate-600 bg-slate-800' : 'border-gray-300 bg-[#efefef]'
          }`}
      >
        {reportLoading && (
          <div
            className={`absolute inset-0 z-10 flex items-center justify-center rounded-md ${isDarkMode ? 'bg-slate-950/45' : 'bg-white/55'
              }`}
            role="status"
            aria-live="polite"
          >
            <div
              className={`flex items-center gap-3 rounded-md border px-4 py-3 shadow-md ${isDarkMode
                  ? 'border-slate-500 bg-slate-800 text-slate-100'
                  : 'border-gray-300 bg-white text-gray-800'
                }`}
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              <span className="text-xs font-semibold">Sedang memproses laporan...</span>
            </div>
          </div>
        )}
        <div
          className={`px-3 py-1 text-center text-[13px] font-bold rounded-t-md ${isDarkMode ? 'bg-slate-700 text-slate-100' : 'bg-[#9dbbe8] text-black'
            }`}
        >
          Rekap Penerimaan
        </div>

        <div className={`border-t px-3 py-1.5 text-center ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <select
            value={jenisPenerimaan}
            onChange={(event) => setJenisPenerimaan(event.target.value)}
            className={`h-6 min-w-[170px] px-1 border rounded-sm text-xs ${inputSurfaceClass}`}
          >
            {jenisPenerimaanOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className={`grid grid-cols-[200px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <div className={`px-3 py-2 border-r ${sideLabelClass}`}>Laporan</div>
          <div className="px-2 py-1.5 flex items-center gap-3">
            <select
              value={laporanPeriode}
              onChange={(event) => {
                const nextPeriode = event.target.value
                setLaporanPeriode(nextPeriode)
                if (nextPeriode !== 'harian') setIsPerObjek(false)
              }}
              className={`h-6 min-w-[86px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="harian">Harian</option>
              <option value="bulanan">Bulanan</option>
              <option value="bap_skp">BAP SKP</option>
            </select>

            {laporanPeriode === 'bulanan' ? (
              <>
                <select
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  className={`h-6 min-w-[110px] px-1 border rounded-sm ${inputSurfaceClass}`}
                >
                  <option value="1">Januari</option>
                  <option value="2">Februari</option>
                  <option value="3">Maret</option>
                  <option value="4">April</option>
                  <option value="5">Mei</option>
                  <option value="6">Juni</option>
                  <option value="7">Juli</option>
                  <option value="8">Agustus</option>
                  <option value="9">September</option>
                  <option value="10">Oktober</option>
                  <option value="11">November</option>
                  <option value="12">Desember</option>
                </select>
                <select
                  value={selectedYear}
                  onChange={(event) => setSelectedYear(event.target.value)}
                  className={`h-6 min-w-[76px] px-1 border rounded-sm ${inputSurfaceClass}`}
                >
                  <option value="2024">2024</option>
                  <option value="2025">2025</option>
                  <option value="2026">2026</option>
                  <option value="2027">2027</option>
                  <option value="2028">2028</option>
                </select>
              </>
            ) : laporanPeriode === 'bap_skp' ? (
              <select
                value={selectedYear}
                onChange={(event) => setSelectedYear(event.target.value)}
                className={`h-6 min-w-[76px] px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="2024">2024</option>
                <option value="2025">2025</option>
                <option value="2026">2026</option>
                <option value="2027">2027</option>
                <option value="2028">2028</option>
              </select>
            ) : (
              <div className="relative inline-flex items-center">
                <input
                  type="text"
                  readOnly
                  value={formatPeriodeDisplay(selectedDate)}
                  className={`h-6 w-[100px] px-2 pr-7 border rounded-none text-xs ${inputSurfaceClass}`}
                />
                <input
                  ref={periodeInputRef}
                  type="date"
                  value={selectedDate}
                  onChange={(event) => setSelectedDate(event.target.value)}
                  className="pointer-events-none absolute right-0 top-0 h-0 w-0 opacity-0"
                  tabIndex={-1}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => periodeInputRef.current?.showPicker?.()}
                  className={`absolute right-0 top-0 flex h-6 w-6 items-center justify-center border rounded-none ${isDarkMode
                      ? 'border-slate-500 bg-slate-700 text-slate-100'
                      : 'border-gray-300 bg-gray-100 text-gray-700'
                    }`}
                  aria-label="Pilih tanggal"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-none stroke-current" aria-hidden="true">
                    <rect x="2" y="3" width="12" height="11" rx="1" strokeWidth="1.2" />
                    <path d="M5 2v3M11 2v3M2 6.5h12" strokeWidth="1.2" />
                  </svg>
                </button>
              </div>
            )}

            {!shouldHideFilterStatus && (
              <select
                value={filterStatus}
                onChange={(event) => setFilterStatus(event.target.value)}
                className={`h-6 min-w-[76px] px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="">Semua</option>
                <option value="0">BPD</option>
                <option value="1">Online</option>
              </select>
            )}
          </div>
        </div>

        {laporanPeriode === 'bap_skp' && (
          <>
            <div className={`grid grid-cols-[200px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
              <div className={`px-3 py-2 border-r ${sideLabelClass}`}>Berita Acara</div>
              <div className="px-2 py-1.5 flex items-center gap-2">
                <input
                  type="text"
                  value={bapBeritaAcara}
                  onChange={(event) => setBapBeritaAcara(event.target.value)}
                  className={`h-6 w-[436px] px-2 border rounded-sm ${inputSurfaceClass}`}
                />
                <div className="relative inline-flex items-center">
                  <input
                    type="text"
                    readOnly
                    value={formatPeriodeDisplay(bapTanggal)}
                    className={`h-6 w-[100px] px-2 pr-7 border rounded-none text-xs ${inputSurfaceClass}`}
                  />
                  <input
                    ref={bapTanggalInputRef}
                    type="date"
                    value={bapTanggal}
                    onChange={(event) => setBapTanggal(event.target.value)}
                    className="pointer-events-none absolute right-0 top-0 h-0 w-0 opacity-0"
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => bapTanggalInputRef.current?.showPicker?.()}
                    className={`absolute right-0 top-0 flex h-6 w-6 items-center justify-center border rounded-none ${isDarkMode
                        ? 'border-slate-500 bg-slate-700 text-slate-100'
                        : 'border-gray-300 bg-gray-100 text-gray-700'
                      }`}
                    aria-label="Pilih tanggal berita acara"
                  >
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-none stroke-current" aria-hidden="true">
                      <rect x="2" y="3" width="12" height="11" rx="1" strokeWidth="1.2" />
                      <path d="M5 2v3M11 2v3M2 6.5h12" strokeWidth="1.2" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            <div className={`grid grid-cols-[200px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
              <div className={`px-3 py-2 border-r ${sideLabelClass}`}>Nomor Seri</div>
              <div className="px-2 py-1.5 flex items-center gap-2">
                <input
                  type="text"
                  value={bapNomorSeriAwal}
                  onChange={(event) => setBapNomorSeriAwal(event.target.value)}
                  className={`h-6 w-[94px] px-2 border rounded-sm ${inputSurfaceClass}`}
                />
                <span className={isDarkMode ? 'text-slate-100' : 'text-black'}>s.d.</span>
                <input
                  type="text"
                  value={bapNomorSeriAkhir}
                  onChange={(event) => setBapNomorSeriAkhir(event.target.value)}
                  className={`h-6 w-[94px] px-2 border rounded-sm ${inputSurfaceClass}`}
                />
              </div>
            </div>
          </>
        )}

        {laporanPeriode !== 'bap_skp' && (
          <div className={`grid grid-cols-[200px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
            <div className={`px-3 py-2 border-r ${sideLabelClass}`} />
            <div className="px-2 py-1.5">
              {laporanPeriode === 'bulanan' ? (
                <div className="flex items-center gap-6">
                  <select
                    value={lokasiBayar}
                    onChange={(event) => setLokasiBayar(event.target.value)}
                    className={`h-6 min-w-[146px] px-1 border rounded-sm ${inputSurfaceClass}`}
                  >
                    <option value="lokasi_bayar">Lokasi Bayar</option>
                    <option value="lokasi_registrasi">Lokasi Registrasi</option>
                    <option value="rekap_bayar">Rekap Bayar</option>
                    <option value="rekap_registrasi">Rekap Registrasi</option>
                    <option value="ro_bayar">RO Bayar</option>
                    <option value="ro_registrasi">RO Registrasi</option>
                    <option value="jenis_kendaraan">Jenis Kendaraan</option>
                    <option value="kendaraan_baru">Kendaraan Baru</option>
                  </select>
                  {shouldShowBulananCheckbox && (
                    <label className={`inline-flex items-center gap-2 ${isDarkMode ? 'text-slate-100' : 'text-black'}`}>
                      <input
                        type="checkbox"
                        checked={isSkpLuarWilayah}
                        onChange={(event) => setIsSkpLuarWilayah(event.target.checked)}
                        className="h-4 w-4"
                      />
                      <span>{bulananCheckboxLabel}</span>
                    </label>
                  )}
                </div>
              ) : (
                <label className={`inline-flex items-center gap-2 ${isDarkMode ? 'text-slate-100' : 'text-black'}`}>
                  <input
                    type="checkbox"
                    checked={isPerObjek}
                    onChange={(event) => setIsPerObjek(event.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>per Obyek PKB BBN-KB</span>
                </label>
              )}
            </div>
          </div>
        )}

        <div className={`grid grid-cols-[200px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <div className={`px-3 py-2 border-r ${sideLabelClass}`}>Wilayah</div>
          <div className="px-2 py-1.5">
            <select
              value={selectedUptId}
              onChange={(event) => setSelectedUptId(event.target.value)}
              className={`h-6 min-w-[450px] px-1 border rounded-sm ${inputSurfaceClass}`}
              title={selectedUptLabel}
            >
              <option value="">UPTD Pengelolaan Pendapatan Daerah Halmahera Barat</option>
              {uptOptions.map((item) => (
                <option key={String(item.idupt)} value={String(item.idupt)}>
                  {item.nmupt ?? item.kdupt ?? String(item.idupt)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={`grid grid-cols-[200px_1fr] text-xs border-t ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <div className={`px-3 py-2 border-r ${sideLabelClass}`}>Mengetahui</div>
          <div className="px-2 py-1.5">
            <select
              value={selectedMengetahui}
              onChange={(event) => setSelectedMengetahui(event.target.value)}
              className={`h-6 min-w-[180px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              {mengetahuiOptions.map((item) => (
                <option key={`mengetahui-${item.value || 'empty'}`} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={`grid grid-cols-[200px_1fr] text-xs border-y ${isDarkMode ? 'border-slate-600' : 'border-gray-300'}`}>
          <div className={`px-3 py-2 border-r ${sideLabelClass}`}>Bendahara</div>
          <div className="px-2 py-1.5">
            <select
              value={selectedBendahara}
              onChange={(event) => setSelectedBendahara(event.target.value)}
              className={`h-6 min-w-[120px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              {bendaharaOptions.map((item) => (
                <option key={`bendahara-${item.idbend || item.value || 'empty'}`} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end items-center gap-2 px-2 py-2">
          <select
            value={paperSize}
            onChange={(event) => setPaperSize(event.target.value)}
            className={`h-6 w-[66px] px-1 border rounded-sm text-xs ${inputSurfaceClass}`}
          >
            <option value="A4">A4</option>
            <option value="Letter">Letter</option>
            <option value="Legal">Legal</option>
          </select>
          <select
            value={reportFormat}
            onChange={(event) => setReportFormat(event.target.value)}
            className={`h-6 w-[56px] px-1 border rounded-sm text-xs ${inputSurfaceClass}`}
          >
            <option value="pdf">pdf</option>
            <option value="xlsx">xlsx</option>
          </select>
          <button
            type="button"
            onClick={() => void handleCetakData()}
            disabled={reportLoading}
            className={`inline-flex h-6 min-w-[116px] items-center justify-center gap-2 px-3 rounded-md border text-[11px] font-bold tracking-[0.16em] ${isDarkMode
                ? 'bg-slate-700 border-slate-500 text-slate-100'
                : 'bg-gradient-to-b from-white to-gray-200 border-gray-400 text-gray-700'
              } ${reportLoading ? 'cursor-wait opacity-75' : ''}`}
          >
            {reportLoading && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            )}
            <span>{reportLoading ? 'MEMPROSES...' : 'CETAK DATA'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
