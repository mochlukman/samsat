import type { MasterWp } from './masterwp'

export type MasterWpDraft = Partial<MasterWp> & {
  kodepolisi: string
  objekbadanno: string
  kodelokasi: string
}

export const formatNopol = (value: Pick<MasterWp, 'kodepolisi' | 'objekbadanno' | 'kodelokasi'>) => {
  const normalizedObjek = String(value.objekbadanno ?? '')
    .replace(/\s+/g, '')
    .toUpperCase()

  if (parseNopol(normalizedObjek)) return normalizedObjek

  return `${value.kodepolisi ?? ''}${value.objekbadanno ?? ''}${value.kodelokasi ?? ''}`
    .replace(/\s+/g, '')
    .toUpperCase()
}

export const parseNopol = (raw: string): { kodepolisi: string; objekbadanno: string; kodelokasi: string } | null => {
  const normalized = raw.replace(/\s+/g, '').toUpperCase()
  const match = /^([A-Z]+)([0-9]+)([A-Z0-9]*)$/.exec(normalized)
  if (!match) return null
  const [, kodepolisi, objekbadanno, kodelokasi] = match
  return { kodepolisi, objekbadanno, kodelokasi }
}

const nowIso = () => new Date().toISOString()

const toNumberOrZero = (value: unknown) => {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

const toNumberOrNull = (value: unknown): number | null => {
  const resolved = toNumberOrZero(value)
  return resolved === 0 ? null : resolved
}

const buildMasterWp = (draft: MasterWpDraft, idwp: number | string): MasterWp => {
  const createdAt = typeof draft.created_at === 'string' && draft.created_at ? draft.created_at : nowIso()
  const updatedAt = nowIso()

  return {
    idwp,
    objekbadanno: draft.objekbadanno ?? '',
    namabadan: draft.namabadan ?? '',
    idgroupusaha: draft.idgroupusaha ?? '',
    kodepolisi: draft.kodepolisi ?? '',
    kodelokasi: draft.kodelokasi ?? '',
    idbadan: toNumberOrNull(draft.idbadan),
    idklasifikasi: draft.idklasifikasi ?? '',
    idlokasi: draft.idlokasi ?? '',
    alamat: draft.alamat ?? '',
    idkabkokta: toNumberOrNull(draft.idkabkokta),
    idkecamatan: toNumberOrNull(draft.idkecamatan),
    idkelurahan: toNumberOrNull(draft.idkelurahan),
    idrw: toNumberOrNull(draft.idrw),
    idrt: toNumberOrNull(draft.idrt),
    telepon: draft.telepon ?? '',
    fax: draft.fax ?? '',
    namapemilik: draft.namapemilik ?? '',
    idktp: toNumberOrNull(draft.idktp),
    pekerjaan: draft.pekerjaan ?? '',
    tgldaftar: draft.tgldaftar ?? null,
    tglsah: draft.tglsah ?? null,
    keteblokir: draft.keteblokir ?? '',
    tglhapus: draft.tglhapus ?? null,
    tglblokir: draft.tglblokir ?? draft.tglhapus ?? null,
    groupblokir: draft.groupblokir ?? '',
    insidentil: draft.insidentil ?? '0',
    nopollama: draft.nopollama ?? '',
    lastskp: draft.lastskp ?? '',
    jnskendid: draft.jnskendid ?? '',
    idmerk: toNumberOrNull(draft.idmerk),
    merk: draft.merk ?? '',
    tipe: draft.tipe ?? '',
    tahunbuat: toNumberOrZero(draft.tahunbuat),
    kodebbm: draft.kodebbm ?? '',
    bbm: draft.bbm ?? '',
    cylinder: toNumberOrZero(draft.cylinder),
    norangka: draft.norangka ?? '',
    nomesin: draft.nomesin ?? '',
    nobpkb: draft.nobpkb ?? '',
    kdmilik: draft.kdmilik ?? '',
    kdguna: draft.kdguna ?? '',
    kendke: toNumberOrZero(draft.kendke),
    warna: draft.warna ?? '',
    kdplat: draft.kdplat ?? '',
    nostnkb: draft.nostnkb ?? '',
    daftarstnk: draft.daftarstnk ?? '',
    tglcetakstnk: draft.tglcetakstnk ?? null,
    tglstnk: draft.tglstnk ?? null,
    sdstnk: draft.sdstnk ?? null,
    tglskp: draft.tglskp ?? null,
    awalskp: draft.awalskp ?? null,
    akhirskp: draft.akhirskp ?? null,
    tglmutasi: draft.tglmutasi ?? null,
    tgljualbeli: draft.tgljualbeli ?? null,
    nodaftar: draft.nodaftar ?? '',
    nosah1: draft.nosah1 ?? '',
    tglsah1: draft.tglsah1 ?? null,
    nosah2: draft.nosah2 ?? '',
    tglsah2: draft.tglsah2 ?? null,
    nosah3: draft.nosah3 ?? '',
    tglsah3: draft.tglsah3 ?? null,
    nosah4: draft.nosah4 ?? '',
    tglsah4: draft.tglsah4 ?? null,
    laporjual: draft.laporjual ?? null,
    nikpemilik: draft.nikpemilik ?? '',
    notelppemilik: draft.notelppemilik ?? '',
    putih: draft.putih ?? '',
    status: draft.status ?? '',
    statint: draft.statint ?? '',
    created_at: createdAt,
    created_by: draft.created_by ?? 'dummy',
    updated_at: updatedAt,
    updated_by: draft.updated_by ?? 'dummy',

    nmkabkota: draft.nmkabkota ?? null,
    nmkecamatan: draft.nmkecamatan ?? null,
    nmkelurahan: draft.nmkelurahan ?? null,
  }
}

let nextId = 10
let store: MasterWp[] = [
  buildMasterWp(
    {
      kodepolisi: 'DG',
      objekbadanno: '2324',
      kodelokasi: 'QX',
      namapemilik: 'RINI ASTININGSIH',
      nmkabkota: 'Kota Ternate',
      alamat: 'KOTA TERNATE - TERNATE SELATAN - JATI',
      nopollama: 'DG2943KD',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-01',
    },
    1,
  ),
  buildMasterWp(
    {
      kodepolisi: 'DG',
      objekbadanno: '2479',
      kodelokasi: 'QY',
      namapemilik: 'RUDIYANTO',
      nmkabkota: 'Kota Ternate',
      alamat: 'KOTA TERNATE - TERNATE TENGAH - MAKASSAR BARAT',
      nopollama: 'DG5036MH',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-02',
    },
    2,
  ),
  buildMasterWp(
    {
      kodepolisi: 'DG',
      objekbadanno: '2896',
      kodelokasi: 'QW',
      namapemilik: 'JULKIFLI UMATERNATE',
      nmkabkota: 'Kota Ternate',
      alamat: 'KOTA TERNATE - TERNATE SELATAN - SASA',
      nopollama: 'DG5036MH',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-03',
    },
    3,
  ),
  buildMasterWp(
    {
      kodepolisi: 'DG',
      objekbadanno: '5792',
      kodelokasi: 'TE',
      namapemilik: 'SAING HADI SUWITO',
      nmkabkota: 'Kab. Halmahera Timur',
      alamat: 'DS. BATU RAJA KEC. WASILE KAB. HALMAHERA TIMUR',
      nopollama: 'DG0000AA',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-04',
      created_by: 'admin_halmaheratimur',
    },
    4,
  ),
  buildMasterWp(
    {
      kodepolisi: 'DG',
      objekbadanno: '6001',
      kodelokasi: 'TM',
      namapemilik: 'NURUL HIKMA',
      nmkabkota: 'Kab. Halmahera Timur',
      alamat: 'KEC. MABA KAB. HALMAHERA TIMUR',
      nopollama: 'DG1111BB',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-05',
      created_by: 'admin_halmaheratimur',
    },
    5,
  ),
  buildMasterWp(
    {
      kodepolisi: 'DB',
      objekbadanno: '1234',
      kodelokasi: 'KT',
      namapemilik: 'ANDI SAPUTRA',
      nmkabkota: 'Kota Kotamobagu',
      alamat: 'KOTA KOTAMOBAGU - KOTAMOBAGU UTARA',
      nopollama: 'DB9876ZZ',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-06',
      created_by: 'admin_kotamobagu',
    },
    6,
  ),
  buildMasterWp(
    {
      kodepolisi: 'DG',
      objekbadanno: '7007',
      kodelokasi: 'HU',
      namapemilik: 'FIRMAN RAHMAN',
      nmkabkota: 'Kab. Halmahera Utara',
      alamat: 'KEC. TOBELO KAB. HALMAHERA UTARA',
      nopollama: 'DG2222CC',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-07',
      created_by: 'admin_halut',
    },
    7,
  ),
  buildMasterWp(
    {
      kodepolisi: 'DG',
      objekbadanno: '7010',
      kodelokasi: 'HB',
      namapemilik: 'SITI AMINAH',
      nmkabkota: 'Kab. Halmahera Utara',
      alamat: 'KAB. HALMAHERA UTARA',
      nopollama: 'DG3333DD',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-08',
      created_by: 'admin_halut',
    },
    8,
  ),
  buildMasterWp(
    {
      kodepolisi: 'DG',
      objekbadanno: '8008',
      kodelokasi: 'HS',
      namapemilik: 'MUHAMMAD ALI',
      nmkabkota: 'Kab. Halmahera Selatan',
      alamat: 'KAB. HALMAHERA SELATAN',
      nopollama: 'DG4444EE',
      jnskendid: 'PKB E Sepeda Motor Roda Dua (Pribadi)',
      kendke: 1,
      kdplat: 'H',
      putih: '1',
      tgldaftar: '2026-01-09',
      created_by: 'admin_halsel',
    },
    9,
  ),
]

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export const masterWpDummyApi = {
  list: async (): Promise<MasterWp[]> => clone(store),

  getById: async (idwp: number | string): Promise<MasterWp | null> => {
    const found = store.find((item) => String(item.idwp) === String(idwp))
    return found ? clone(found) : null
  },

  getByNopolParts: async (
    kodepolisi: string,
    objekbadanno: string,
    kodelokasi: string,
  ): Promise<MasterWp | null> => {
    const needle = formatNopol({ kodepolisi, objekbadanno, kodelokasi })
    const found = store.find((item) => formatNopol(item) === needle)
    return found ? clone(found) : null
  },

  upsert: async (draft: MasterWpDraft): Promise<MasterWp> => {
    const existingById =
      draft.idwp !== undefined ? store.find((item) => String(item.idwp) === String(draft.idwp)) : undefined

    const existingByNopol = store.find((item) => formatNopol(item) === formatNopol(draft))

    const existing = existingById ?? existingByNopol
    const idwp = existing?.idwp ?? nextId++
    const merged: MasterWpDraft = { ...(existing ?? ({} as MasterWp)), ...draft, idwp }

    const built = buildMasterWp(merged, idwp)
    if (existing) {
      store = store.map((item) => (String(item.idwp) === String(idwp) ? built : item))
    } else {
      store = [...store, built]
    }
    return clone(built)
  },

  remove: async (idwp: number | string): Promise<boolean> => {
    const before = store.length
    store = store.filter((item) => String(item.idwp) !== String(idwp))
    return store.length !== before
  },
}
