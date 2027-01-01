import { MONTHS, type useFilterDaftarInduk } from './useFilterDaftarInduk'

type Props = { filter: ReturnType<typeof useFilterDaftarInduk>, controlClass: string }

export function PeriodeInduk({ filter, controlClass }: Props) {
  const { selectedBulan, setSelectedBulan, selectedTahun, setSelectedTahun } = filter
  const now = new Date()
  return (
    <div className="grid max-w-[16rem] gap-2 sm:grid-cols-[minmax(0,1fr)_6rem]">
      <select
        aria-label="Bulan"
        value={selectedBulan}
        onChange={(event) => setSelectedBulan(event.target.value)}
        className={controlClass}
      >
        <option value="0">Semua bulan</option>
        {MONTHS.map((month, index) => (
          <option key={month} value={String(index + 1).padStart(2, '0')}>
            {month}
          </option>
        ))}
      </select>
      <select
        aria-label="Tahun"
        value={selectedTahun}
        onChange={(event) => setSelectedTahun(event.target.value)}
        className={controlClass}
      >
        {[0, 1, 2].map((offset) => {
          const year = String(now.getFullYear() - offset)
          return <option key={year} value={year}>{year}</option>
        })}
      </select>
    </div>
  )
}

export function WilayahInduk({ filter, controlClass }: Props) {
  const {
    status, kabKotaOptions, selectedKabKotaId, handleKabKotaChange,
    kecamatanOptions, selectedKecamatanId, handleKecamatanChange,
    kelurahanOptions, selectedKelurahanId, setSelectedKelurahanId,
  } = filter
  if (status) return <span role="status">{status}</span>
  return (
    <div className="grid max-w-3xl gap-2 md:grid-cols-3">
      {kabKotaOptions.length === 1 ? (
        <input
          type="text"
          aria-label="Kabupaten atau kota"
          value={kabKotaOptions[0].nmkabkota ?? ''}
          readOnly
          className={controlClass}
        />
      ) : (
        <select
          aria-label="Kabupaten atau kota"
          value={selectedKabKotaId}
          onChange={(event) => handleKabKotaChange(event.target.value)}
          className={controlClass}
        >
          <option value="">Semua kabupaten/kota</option>
          {kabKotaOptions.map((item) => (
            <option key={item.idkabkota} value={String(item.idkabkota)}>
              {item.nmkabkota}
            </option>
          ))}
        </select>
      )}
      <select
        aria-label="Kecamatan"
        value={selectedKecamatanId}
        onChange={(event) => handleKecamatanChange(event.target.value)}
        disabled={!selectedKabKotaId}
        className={controlClass}
      >
        <option value="">Semua kecamatan</option>
        {kecamatanOptions.length === 0 && <option disabled>Data kecamatan tidak tersedia</option>}
        {kecamatanOptions.map((item) => (
          <option key={item.idkecamatan} value={String(item.idkecamatan)}>
            {item.nmkecamatan}
          </option>
        ))}
      </select>
      <select
        aria-label="Kelurahan"
        value={selectedKelurahanId}
        onChange={(event) => setSelectedKelurahanId(event.target.value)}
        disabled={!selectedKecamatanId}
        className={controlClass}
      >
        <option value="">Semua kelurahan</option>
        {kelurahanOptions.length === 0 && <option disabled>Data kelurahan tidak tersedia</option>}
        {kelurahanOptions.map((item) => (
          <option key={item.idkelurahan} value={String(item.idkelurahan)}>
            {item.nmkelurahan}
          </option>
        ))}
      </select>
    </div>
  )
}
