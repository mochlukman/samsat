import { Search } from 'lucide-react'
import { useInfoPemdaValue } from '../../../shared/hooks/useInfoPemdaValue'
import { REGION_NAME } from '../../../shared/config/env'

type LandingHeroProps = {
  nopol: string
  searchError: string
  isSearching: boolean
  onSearch: () => void
  onNopolChange: (value: string) => void
}

export const LandingHero = ({
  nopol, searchError, isSearching, onSearch, onNopolChange,
}: LandingHeroProps) => {
  const pemdaName = useInfoPemdaValue('nama_pemda', `Provinsi ${REGION_NAME}`)

  return (
    <header id="hero" className="brand-band">
      <div className="mx-auto grid max-w-7xl items-center gap-7 px-5 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-20">
        <div>
          <p className="text-sm font-semibold text-blue-100 sm:text-base">{pemdaName}</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl sm:leading-tight">
            Cek pajak kendaraan
          </h1>
          <p className="mt-4 max-w-lg leading-relaxed text-blue-50">
            Lihat rincian tagihan, tanggal jatuh tempo pajak, dan masa berlaku STNK kendaraan Anda.
          </p>
        </div>
        <form
          className="rounded-2xl bg-white p-5 text-slate-900 sm:p-7 dark:bg-slate-900 dark:text-white"
          onSubmit={event => {
            event.preventDefault()
            if (!isSearching) onSearch()
          }}
        >
          <label htmlFor="plate" className="block text-base font-bold">Nomor polisi</label>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              id="plate" type="text" value={nopol} placeholder="DG 1234 AB" autoComplete="off"
              autoCapitalize="characters" autoCorrect="off" spellCheck={false}
              aria-invalid={Boolean(searchError)} aria-describedby={searchError ? 'plate-error' : undefined}
              onChange={event => {
                const value = event.currentTarget.value
                const { inputType } = event.nativeEvent as InputEvent
                // Some mobile keyboards replace the composing prefix with the first digit.
                const replacedPrefix =
                  (inputType === 'insertCompositionText' || inputType === 'insertReplacementText') &&
                  /^[a-z]{1,2} *$/i.test(nopol) && /^\d+$/.test(value)
                onNopolChange(replacedPrefix ? nopol + value : value)
              }}
              className="min-w-0 flex-1 rounded-xl border border-slate-400 bg-slate-50 px-4 py-3 font-bold uppercase tracking-wider placeholder:text-slate-500 dark:bg-slate-800 dark:placeholder:text-slate-300"
            />
            <button type="submit" disabled={isSearching}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800">
              <Search size={19} aria-hidden="true" />
              {isSearching ? 'Mencari...' : 'Cari'}
            </button>
          </div>
          {searchError && <p role="alert" id="plate-error" className="mt-3 text-sm text-red-700 dark:text-red-300">{searchError}</p>}
        </form>
      </div>
    </header>
  )
}
