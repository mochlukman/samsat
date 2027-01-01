import type { MasterWpDraft } from '../../Api/masterwpDummy'

export const mergeSimeriVehicle = (original: MasterWpDraft, simeri: MasterWpDraft, oldPlate: string): MasterWpDraft => {
  const populated = Object.fromEntries(Object.entries(simeri).filter(([, value]) =>
    value !== undefined && value !== null && value !== '' && value !== 0,
  ))
  return { ...original, ...populated, idwp: original.idwp, nopollama: oldPlate }
}

export const requiredNopolFields = [
  ['kdplat', 'Warna Plat', 1], ['idjnsd', 'Jenis Pajak', 1],
  ['namabadan', 'Nama Pemilik', 1], ['nikpemilik', 'NIK Pemilik', 1], ['alamat', 'Alamat Pemilik', 1],
  ['idkecamatan', 'Wilayah (Kecamatan)', 1], ['idkelurahan', 'Kelurahan/Desa', 1],
  ['jnskendid', 'Jenis Kendaraan', 2], ['idmerk', 'Merk', 2], ['tipe', 'Tipe Kendaraan', 2],
  ['norangka', 'Nomor Rangka', 2], ['nomesin', 'Nomor Mesin', 2], ['warna', 'Warna Kendaraan', 2],
  ['kendke', 'Kendaraan ke', 2], ['tahunbuat', 'Tahun Pembuatan', 2],
  ['kdmilik', 'Asal kendaraan', 2], ['kdguna', 'Kepemilikan', 2],
  ['nobpkb', 'Nomor BPKB', 3], ['nostnkb', 'Nomor STNK', 3], ['tglstnk', 'Tanggal Awal Berlaku STNK', 3], ['sdstnk', 'Tanggal Akhir Berlaku STNK', 3],
] as const

export const validateNopolDraft = (draft: MasterWpDraft) => {
  const missing = requiredNopolFields.filter(([key]) => {
    const value = draft[key]
    return value === undefined || value === null || !String(value).trim() || String(value).trim() === '0'
  })
  if (missing.length > 0) {
    return {
      message: missing.length === 1
        ? `${missing[0][1]} wajib diisi.`
        : `Data belum lengkap. Kolom wajib yang belum diisi: ${missing.map(([, label]) => label).join(', ')}.`,
      tab: missing[0][2],
    }
  }
  if (['-', '.'].includes(draft.namabadan?.trim() ?? '') || !/^[0-9]{16}$/.test(draft.nikpemilik?.trim() ?? '')) {
    return { message: 'Isi nama pemilik dan NIK 16 digit.', tab: 1 as const }
  }
  if (draft.tglstnk && draft.sdstnk && draft.tglstnk > draft.sdstnk) {
    return { message: 'Periksa masa berlaku STNK.', tab: 3 as const }
  }
  return null
}
