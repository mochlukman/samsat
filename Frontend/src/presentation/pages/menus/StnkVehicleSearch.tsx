import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { masterWpApi, type MasterWp } from '../../../Api/masterwp'
import { stnkStyles } from './stnkStyles'

export type StnkVehicle = MasterWp & { idwp: number | string }

type Props = {
  title: string
  isDarkMode: boolean
  disabled: boolean
  onReset: () => void
  onFound: (vehicle: StnkVehicle) => void | Promise<void>
}

export function StnkVehicleSearch({ title, isDarkMode, disabled, onReset, onFound }: Props) {
  const { cardClass, labelClass, inputClass } = stnkStyles(isDarkMode)
  const [plate, setPlate] = useState('')
  const [searching, setSearching] = useState(false)
  const [message, setMessage] = useState('')
  const busy = disabled || searching

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    onReset()
    setSearching(true)
    setMessage('')
    try {
      const result = await masterWpApi.list({
        objekbadanno: plate.replace(/\s/g, '').toUpperCase(), is_match: true, limit: 2,
      })
      if (result.data.length !== 1) throw new Error('Masukkan nopol lengkap yang terdaftar untuk satu kendaraan.')
      const match = result.data[0]
      if (!match.idwp) throw new Error('ID kendaraan tidak tersedia.')
      await onFound({ ...match, idwp: match.idwp })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Gagal mencari data kendaraan.')
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className={`rounded-lg border p-6 shadow-sm ${cardClass}`}>
      <h1 className="mb-4 text-lg font-bold">{title}</h1>
      <form className="flex flex-col items-end gap-4 sm:flex-row" onSubmit={search}>
        <label className="w-full flex-1">
          <span className={labelClass}>Masukkan Nomor Polisi untuk Mencari Data</span>
          <input aria-label="Nomor polisi" className={inputClass} required disabled={busy}
            placeholder="Contoh: DG 1234 XX" value={plate}
            onChange={event => {
              setPlate(event.target.value.toUpperCase())
              onReset()
              setMessage('')
            }} />
        </label>
        <button type="submit" disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-60 sm:w-auto">
          {searching ? <><Loader2 className="h-4 w-4 animate-spin" /> Mencari Data...</> : 'Cari Data'}
        </button>
      </form>
      {message && <p role="alert" className="mt-4 text-sm">{message}</p>}
    </div>
  )
}
