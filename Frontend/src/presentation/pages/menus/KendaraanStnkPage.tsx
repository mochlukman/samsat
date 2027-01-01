import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { StnkVehicleSearch, type StnkVehicle } from './StnkVehicleSearch'
import { actionClass, stnkStyles } from './stnkStyles'
import { jnsModelApi } from '../../../Api/jnsmodel'
import { masterKecamatanApi } from '../../../Api/masterkecamatan'
import { masterKabKotaApi } from '../../../Api/masterkabkota'
import { createStnkPdf, displayDate, stnkTemplate, type StnkLabels } from './stnkPdf'
import { masterWpApi, type MasterWp } from '../../../Api/masterwp'
import { jnsKendaraanApi } from '../../../Api/jnskendaraan'
import { jnsMilikApi } from '../../../Api/jnsmilik'
import { jnsGunaApi } from '../../../Api/jnsguna'
import { masterMerkApi } from '../../../Api/mastermerk'

type Field = { key: keyof MasterWp, label: string, date?: boolean, optional?: boolean }
const registrations: Field[] = [
  { key: 'daftarstnk', label: 'Daftar STNK' },
  { key: 'nodaftar', label: 'Nomor daftar', optional: true },
  { key: 'nostnkb', label: 'Nomor STNK' },
  { key: 'nobpkb', label: 'Nomor BPKB' },
  { key: 'tglcetakstnk', label: 'Tanggal cetak', date: true },
  { key: 'tglstnk', label: 'Berlaku mulai', date: true },
  { key: 'sdstnk', label: 'Berlaku sampai', date: true },
]
const tabs = ['Data Kendaraan', 'BPKB dan STNK']

async function loadVehicleArea(wp: MasterWp) {
  let id = wp.idkabkokta
  if (!id && wp.idkecamatan) {
    const kecamatan = await masterKecamatanApi.getById(wp.idkecamatan)
    id = kecamatan.idkabkota
  }
  return id ? masterKabKotaApi.getById(id) : null
}

async function loadStnkLabels(wp: MasterWp): Promise<StnkLabels> {
  const [jenis, merk, asal, kepemilikan, model, area] = await Promise.all([
    wp.jnskendid ? jnsKendaraanApi.getById(wp.jnskendid).catch(() => null) : null,
    !wp.merk?.trim() && wp.idmerk ? masterMerkApi.getById(wp.idmerk).catch(() => null) : null,
    wp.kdmilik ? jnsMilikApi.getById(wp.kdmilik).catch(() => null) : null,
    wp.kdguna ? jnsGunaApi.getById(wp.kdguna).catch(() => null) : null,
    wp.modelid ? jnsModelApi.getById(wp.modelid).catch(() => null) : null,
    loadVehicleArea(wp),
  ])
  return {
    jenis: jenis?.jnskend, merk: merk?.nmmerk, asal: asal?.milik, kepemilikan: kepemilikan?.guna,
    model: model?.model, kodeKabKota: area?.kdkabkota, lokasi: area?.nmkabkota,
  }
}

function vehicleRows(wp: MasterWp, labels: StnkLabels) {
  return [
    ['Jenis kendaraan', labels.jenis || wp.jnskendid],
    ['Merek', wp.merk?.trim() || labels.merk || wp.idmerk],
    ['Tipe kendaraan', wp.tipe],
    ['Tahun pembuatan', wp.tahunbuat],
    ['Isi silinder', wp.cylinder != null ? `${wp.cylinder} cc` : null],
    ['Bahan bakar', wp.bbm || wp.kodebbm],
    ['Nomor rangka', wp.norangka],
    ['Nomor mesin', wp.nomesin],
    ['Warna kendaraan', wp.warna],
    ['Asal kendaraan', labels.asal || wp.kdmilik],
    ['Kepemilikan', labels.kepemilikan || wp.kdguna],
    ['Kendaraan ke', wp.kendke],
    ['Pajak terakhir', wp.awalskp || wp.akhirskp ? `${displayDate(wp.awalskp)} s.d. ${displayDate(wp.akhirskp)}` : null],
    ['SKP terakhir', wp.lastskp],
    ['Tanggal SKP', displayDate(wp.tglskp)],
  ] as const
}

export function KendaraanStnkPage({ readOnly = true }: { readOnly?: boolean }) {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const { cardClass, divider, labelClass, inputClass } = stnkStyles(isDarkMode)
  const [vehicle, setVehicle] = useState<MasterWp>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(false)

  const [activeTab, setActiveTab] = useState(0)
  const [labels, setLabels] = useState<StnkLabels>({})
  const template = vehicle ? stnkTemplate(labels) : null
  const showDetails = activeTab === 0

  function reset() {
    setVehicle(undefined)
    setSaved(false)
    setMessage('')
  }

  async function loadVehicle(match: StnkVehicle) {
    const detail = await masterWpApi.getById(match.idwp)
    setLabels(await loadStnkLabels(detail))
    setActiveTab(0)
    setVehicle(detail)
  }

  async function printStnk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (readOnly) return
    if (busy || !vehicle?.idwp || !template) return
    // Open synchronously while the click still has browser permission.
    const preview = window.open('about:blank', '_blank')
    if (preview) preview.opener = null
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      let current = vehicle
      if (!saved) {
        const body = Object.fromEntries(registrations.map(({ key }) => [key, String(data.get(key) ?? '').trim() || null]))
        current = await masterWpApi.saveStnk(vehicle.idwp, false, body)
        setVehicle(current)
        setSaved(true)
        setMessage('Data dan riwayat cetak STNK berhasil disimpan.')
      }
      const { doc, filename } = createStnkPdf(current, labels)
      if (preview && !preview.closed) {
        const url = URL.createObjectURL(doc.output('blob'))
        preview.location.replace(url)
        window.setTimeout(() => URL.revokeObjectURL(url), 60000)
      } else {
        doc.save(filename)
      }
    } catch (error) {
      preview?.close()
      setMessage(error instanceof Error ? error.message : 'Gagal memproses data STNK.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={`min-h-screen p-4 transition-colors duration-300 ${isDarkMode ? 'bg-slate-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
      <div className="mx-auto max-w-5xl">
        <StnkVehicleSearch title="Cetak STNK" isDarkMode={isDarkMode} disabled={busy}
          onReset={reset} onFound={loadVehicle} />

        {vehicle && (
          <div className="mt-8">
            <div className="mb-6 flex" role="tablist" aria-label="Data STNK">
              {tabs.map((tab, index) => (
                <button key={tab} type="button" role="tab" id={`stnk-tab-${index}`}
                  aria-selected={activeTab === index} aria-controls={`stnk-panel-${index}`}
                  tabIndex={activeTab === index ? 0 : -1}
                  onClick={() => setActiveTab(index)}
                  onKeyDown={event => {
                    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                    event.preventDefault()
    if (readOnly) return
                    const next = 1 - index
                    setActiveTab(next)
                    document.getElementById(`stnk-tab-${next}`)?.focus()
                  }}
                  className={`flex-1 border-b-2 py-3 text-center text-xs font-bold uppercase tracking-widest transition-colors ${
                    activeTab === index ? 'border-blue-500 text-blue-500'
                      : isDarkMode ? 'border-slate-700 text-slate-400' : 'border-gray-200 text-gray-500'
                  }`}>
                  {index + 1}. {tab}
                </button>
              ))}
            </div>
            <div className={`rounded-lg border p-4 shadow-md sm:p-8 ${cardClass}`}>
              <h2 className={`mb-4 border-b pb-2 font-bold uppercase text-blue-500 ${divider}`}>
                Form {tabs[activeTab]}
              </h2>
              <p className="mb-4 break-words font-semibold">{vehicle.objekbadanno} · {vehicle.namabadan}</p>
              <div role="tabpanel" id="stnk-panel-0" aria-labelledby="stnk-tab-0" hidden={!showDetails}>
                <dl className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
                  {vehicleRows(vehicle, labels).map(([label, value]) => (
                    <div key={label}>
                      <dt className={labelClass}>{label}</dt>
                      <dd className={`${inputClass} break-words`}>{String(value ?? '').trim() || '–'}</dd>
                    </div>
                  ))}
                </dl>
                <div className={`mt-10 flex justify-end border-t pt-6 ${divider}`}>
                  <button type="button" className={`${actionClass} bg-blue-600 text-white hover:bg-blue-700`}
                    onClick={() => setActiveTab(1)}>LANJUT</button>
                </div>
              </div>
              <form key={vehicle.idwp} hidden={showDetails} id="stnk-panel-1"
                role="tabpanel" aria-labelledby="stnk-tab-1"
                onSubmit={printStnk}
                onChange={() => { setSaved(false); setMessage('') }}>
                <div className="mb-5 text-sm">
                  {readOnly ? <p>Data STNK hanya dapat dilihat.</p> : template ? <p>{labels.lokasi} · Template <strong>{template}</strong> · Salinan pemeriksaan PDF</p> :
                    <p role="alert">Periksa kabupaten/kota di master kendaraan. Kode wilayah {labels.kodeKabKota || 'belum tersedia'}.</p>}
                </div>
                <fieldset disabled={readOnly || busy} className="grid min-w-0 grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
                  {registrations.map(({ key, label, date, optional }) => (
                    <label key={key} className="min-w-0">
                      <span className={labelClass}>{label}</span>
                      <input className={inputClass} name={key} required={!optional} type={date ? 'date' : 'text'}
                        style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                        maxLength={key === 'nodaftar' ? 30 : 50}
                        defaultValue={String(vehicle[key] ?? '')} />
                    </label>
                  ))}
                </fieldset>
                {message && <p role="status" className="mt-4 text-sm">{message}</p>}
                <div className={`mt-10 flex flex-wrap justify-end gap-3 border-t pt-6 ${divider}`}>
                  <button type="button" onClick={() => setActiveTab(0)}
                    className={`${actionClass} mr-auto ${isDarkMode ? 'bg-slate-700 hover:bg-slate-600' : 'bg-gray-200 hover:bg-gray-300'}`}>
                    KEMBALI
                  </button>
                  <button hidden={readOnly} type="submit" className={`${actionClass} bg-green-600 text-white hover:bg-green-700`}
                    disabled={busy || !template}>
                    {busy ? 'MEMPROSES...' : 'CETAK'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
