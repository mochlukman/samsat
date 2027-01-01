import { useEffect, useState } from 'react'
import { getStoredAuth } from '../../../Api/auth'
import { appUserMe } from '../../../Api/appuser'
import { masterUptApi } from '../../../Api/masterupt'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { masterKecamatanApi, type MasterKecamatan } from '../../../Api/masterkecamatan'
import { masterKelurahanApi, type MasterKelurahan } from '../../../Api/masterkelurahan'

export const MONTHS = [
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
]

export function useFilterDaftarInduk() {
  const now = new Date()
  const [selectedBulan, setSelectedBulan] = useState(String(now.getMonth() + 1).padStart(2, '0'))
  const [selectedTahun, setSelectedTahun] = useState(String(now.getFullYear()))
  const [status, setStatus] = useState('Memuat wilayah...')
  const [kabKotaOptions, setKabKotaOptions] = useState<MasterKabKota[]>([])
  const [selectedKabKotaId, setSelectedKabKotaId] = useState('')
  const [kecamatanOptions, setKecamatanOptions] = useState<MasterKecamatan[]>([])
  const [selectedKecamatanId, setSelectedKecamatanId] = useState('')
  const [kelurahanOptions, setKelurahanOptions] = useState<MasterKelurahan[]>([])
  const [selectedKelurahanId, setSelectedKelurahanId] = useState('')
  const [loginUptId, setLoginUptId] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      const auth = getStoredAuth()
      if (!auth) throw new Error()
      const me = await appUserMe({ token: auth.token, tokenType: auth.tokenType, signal })
      if (!me.idupt) throw new Error()
      const idupt = String(me.idupt)
      const [upt, response] = await Promise.all([
        masterUptApi.getById(auth, idupt, { signal }),
        masterKabKotaApi.dropdown({ page: 1, limit: 200 }, { signal }),
      ])
      if (signal.aborted) return
      if (!upt) throw new Error()
      const options = (response.items ?? []).filter(
        item => !upt.idkabkota || Number(item.idkabkota) === Number(upt.idkabkota),
      )
      if (!options.length) throw new Error()
      setLoginUptId(idupt)
      setKabKotaOptions(options)
      setSelectedKabKotaId(options.length === 1 ? String(options[0].idkabkota) : '')
      setStatus('')
    }
    void load().catch(() => {
      if (!signal.aborted) setStatus('Wilayah akun tidak tersedia')
    })
    return () => controller.abort()
  }, [])

  const handleKabKotaChange = (value: string) => {
    setSelectedKabKotaId(value)
    setKecamatanOptions([])
    setSelectedKecamatanId('')
    setKelurahanOptions([])
    setSelectedKelurahanId('')
  }

  const handleKecamatanChange = (value: string) => {
    setSelectedKecamatanId(value)
    setKelurahanOptions([])
    setSelectedKelurahanId('')
  }

  useEffect(() => {
    const idkabkota = Number(selectedKabKotaId)
    if (!Number.isFinite(idkabkota) || idkabkota <= 0) return
    const controller = new AbortController()
    void masterKecamatanApi.list({ signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) setKecamatanOptions(items.filter(item => Number(item.idkabkota) === idkabkota))
      })
      .catch(() => { if (!controller.signal.aborted) setKecamatanOptions([]) })
    return () => controller.abort()
  }, [selectedKabKotaId])

  useEffect(() => {
    const idkecamatan = Number(selectedKecamatanId)
    if (!Number.isFinite(idkecamatan) || idkecamatan <= 0) return
    const controller = new AbortController()
    void masterKelurahanApi.list({ signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) setKelurahanOptions(items.filter(item => Number(item.idkecamatan) === idkecamatan))
      })
      .catch(() => { if (!controller.signal.aborted) setKelurahanOptions([]) })
    return () => controller.abort()
  }, [selectedKecamatanId])

  return {
    selectedBulan, setSelectedBulan, selectedTahun, setSelectedTahun,
    periodeLabel: selectedBulan === '0' ? selectedTahun : MONTHS[Number(selectedBulan) - 1] + ' ' + selectedTahun,
    periodeFile: selectedTahun + (selectedBulan === '0' ? '' : selectedBulan),
    status, loginUptId, kabKotaOptions, selectedKabKotaId, handleKabKotaChange,
    kecamatanOptions, selectedKecamatanId, handleKecamatanChange,
    kelurahanOptions, selectedKelurahanId, setSelectedKelurahanId,
  }
}
