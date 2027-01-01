import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { StnkVehicleSearch } from './StnkVehicleSearch'
import { actionClass, stnkStyles } from './stnkStyles'
import { masterWpApi, type MasterWp } from '../../../Api/masterwp'

type Field = { key: keyof MasterWp, label: string, date?: boolean }
const endorsements = ([1, 2, 3, 4] as const).flatMap<Field>(i => [
  { key: `nosah${i}`, label: `Nomor pengesahan ${i}` },
  { key: `tglsah${i}`, label: `Tanggal pengesahan ${i}`, date: true },
])

export function KendaraanPengesahanPage({ readOnly = true }: { readOnly?: boolean }) {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const { cardClass, divider, labelClass, inputClass } = stnkStyles(isDarkMode)
  const [vehicle, setVehicle] = useState<MasterWp>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(false)

  function reset() {
    setVehicle(undefined)
    setSaved(false)
    setMessage('')
  }

  const blocked = Boolean(vehicle && (
    String(vehicle.stblokir) === '1' || vehicle.tglblokir || vehicle.groupblokir || vehicle.keteblokir
  ))

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (readOnly) return
    if (!vehicle?.idwp || busy || saved || blocked) return
    const data = new FormData(event.currentTarget)
    const body = Object.fromEntries(endorsements.map(({ key }) => [key, String(data.get(key) ?? '').trim() || null]))
    setBusy(true)
    setMessage('')
    try {
      setVehicle(await masterWpApi.saveStnk(vehicle.idwp, true, body))
      setSaved(true)
      setMessage('Pengesahan STNK berhasil disimpan.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Gagal menyimpan pengesahan STNK.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={`min-h-screen p-4 transition-colors duration-300 ${isDarkMode ? 'bg-slate-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
      <div className="mx-auto max-w-5xl">
        <StnkVehicleSearch title="Pengesahan STNK" isDarkMode={isDarkMode} disabled={busy}
          onReset={reset} onFound={setVehicle} />

        {vehicle && (
          <form key={vehicle.idwp} className={`mt-8 rounded-lg border p-4 shadow-md sm:p-8 ${cardClass}`}
            onSubmit={save} onChange={() => { setSaved(false); setMessage('') }}>
            <h2 className={`mb-4 border-b pb-2 font-bold uppercase text-blue-500 ${divider}`}>
              Form Pengesahan STNK
            </h2>
            <p className="mb-4 break-words font-semibold">{vehicle.objekbadanno} · {vehicle.namabadan}</p>
            <div className="mb-5 text-sm">
              {readOnly ? <p>Data pengesahan STNK hanya dapat dilihat.</p> : blocked ? <p role="alert">Kendaraan diblokir. Data pengesahan STNK hanya dapat dilihat.</p> :
                <p>Isi nomor 10 karakter beserta tanggal, atau kosongkan keduanya.</p>}
            </div>
            <fieldset disabled={readOnly || busy || blocked} className="grid min-w-0 grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
              {endorsements.map(({ key, label, date }) => (
                <label key={key} className="min-w-0">
                  <span className={labelClass}>{label}</span>
                  <input className={inputClass} name={key} type={date ? 'date' : 'text'}
                    style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                    minLength={!date ? 10 : undefined}
                    maxLength={10}
                    defaultValue={String(vehicle[key] ?? '')} />
                </label>
              ))}
            </fieldset>
            {message && <p role="status" className="mt-4 text-sm">{message}</p>}
            <div className={`mt-10 flex flex-wrap justify-end gap-3 border-t pt-6 ${divider}`}>
              <button hidden={readOnly} type="submit" className={`${actionClass} bg-green-600 text-white hover:bg-green-700`}
                disabled={busy || blocked || saved}>
                {busy ? 'MEMPROSES...' : 'SIMPAN'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
