import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { jnsKendaraanApi, type JnsKendaraan } from '../../../Api/jnskendaraan'
import { masterKabKotaApi, type MasterKabKota } from '../../../Api/masterkabkota'
import { masterKecamatanApi, type MasterKecamatan } from '../../../Api/masterkecamatan'
import { masterKelurahanApi, type MasterKelurahan } from '../../../Api/masterkelurahan'
import { masterMerkApi, type MasterMerk } from '../../../Api/mastermerk'
import { AppDialog, type AppDialogVariant } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

const laporanDefault = 'Mutasi Keluar'

const penandatanganMeta: Record<
  string,
  { jabatan: string; nip: string }
> = {
  'Astuty Djamin': {
    jabatan: 'Pengendali Samsat Halbar',
    nip: 'NIP. 19790102 200212 2 002',
  },
  Admin: {
    jabatan: 'Admin',
    nip: 'NIP. 0000000000000000000000',
  },
  'Rahmat Hidayat': {
    jabatan: 'Pengendali Samsat Halbar',
    nip: '',
  },
}

type LaporanMutasiKeluarPageProps = {
  laporanLabel?: string
  reportPath?: string
}

type DialogState = {
  title: string
  message: string
  variant: AppDialogVariant
}

const getTodayDateValue = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const LaporanMutasiKeluarPage = ({
  laporanLabel = laporanDefault,
  reportPath = '/report/mutasikeluar/',
}: LaporanMutasiKeluarPageProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const laporan = laporanLabel
  const periodeInputRef = useRef<HTMLInputElement | null>(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [reportFormat, setReportFormat] = useState('pdf')
  const [selectedPeriode, setSelectedPeriode] = useState(getTodayDateValue)
  const [kodeKendaraan, setKodeKendaraan] = useState('')
  const [jenisRoda, setJenisRoda] = useState('')
  const [jenisKendaraanOptions, setJenisKendaraanOptions] = useState<JnsKendaraan[]>([])
  const [selectedJnsKendaraanId, setSelectedJnsKendaraanId] = useState('')
  const [merkOptions, setMerkOptions] = useState<MasterMerk[]>([])
  const [selectedMerkId, setSelectedMerkId] = useState('')
  const [kabKotaOptions, setKabKotaOptions] = useState<MasterKabKota[]>([])
  const [selectedKabKotaId, setSelectedKabKotaId] = useState('')
  const [kecamatanOptions, setKecamatanOptions] = useState<MasterKecamatan[]>([])
  const [selectedKecamatanId, setSelectedKecamatanId] = useState('')
  const [kelurahanOptions, setKelurahanOptions] = useState<MasterKelurahan[]>([])
  const [selectedKelurahanId, setSelectedKelurahanId] = useState('')
  const [selectedPenandatangan, setSelectedPenandatangan] = useState('Admin')
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const reportBaseUrl = joinUrl('/api/v1', reportPath)
  const inputSurfaceClass = isDarkMode
    ? 'bg-slate-900 border-slate-500 text-slate-100'
    : 'bg-gray-100 border-gray-300 text-gray-700'

  const rowsFromResponse = (payload: unknown): Array<Record<string, unknown>> => {
    if (Array.isArray(payload)) {
      return payload.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    }

    if (typeof payload === 'object' && payload !== null) {
      const source = payload as { data?: unknown; items?: unknown }
      if (Array.isArray(source.data)) {
        return source.data.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      }
      if (Array.isArray(source.items)) {
        return source.items.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      }
      return [payload as Record<string, unknown>]
    }

    return []
  }

  const getFirstValue = (
    row: Record<string, unknown>,
    keys: string[],
  ): string => {
    for (const key of keys) {
      const value = row[key]
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        return String(value).trim()
      }
    }
    return ''
  }

  const formatPeriodeDisplay = (value: string) => {
    if (!value) return ''
    const [year, month, day] = value.split('-')
    if (!year || !month || !day) return value
    return `${day}/${month}/${year}`
  }

  const formatPeriodeFileName = (value: string) => {
    if (!value) return 'periode'
    return value.replaceAll('-', '')
  }

  const formatTanggalFooter = () => {
    const months = [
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
    const now = new Date()
    return `${now.getDate()} ${months[now.getMonth()] ?? ''} ${now.getFullYear()}`
  }

  const formatElapsedTime = (milliseconds: number) => {
    const totalSeconds = Math.max(1, Math.round(milliseconds / 1000))
    if (totalSeconds < 60) {
      return `${totalSeconds} detik`
    }

    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return seconds > 0 ? `${minutes} menit ${seconds} detik` : `${minutes} menit`
  }

  const closeDialog = () => setDialog(null)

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

  const handleCetakData = async () => {
    setReportLoading(true)
    const startedAt = performance.now()
    try {
      const reportQuery = new URLSearchParams()
      if (selectedPeriode) {
        reportQuery.set('akhirskp', selectedPeriode)
      }
      if (selectedJnsKendaraanId) {
        reportQuery.set('jnskendid', selectedJnsKendaraanId)
      }
      if (selectedKabKotaId) {
        reportQuery.set('idkabkota', selectedKabKotaId)
      }

      const reportUrl = reportQuery.size > 0 ? `${reportBaseUrl}?${reportQuery.toString()}` : reportBaseUrl
      const response = await apiFetchJson<unknown>(reportUrl, { method: 'GET' })
      const rows = rowsFromResponse(response)
      const sortedRows = [...rows].sort((left, right) => {
        const leftKategori = getFirstValue(left, [
          'groupjeniskend',
          'jnskendnm',
          'jenis_kendaraan',
          'jnskendaraan',
          'kategori',
          'kelompok',
        ])
        const rightKategori = getFirstValue(right, [
          'groupjeniskend',
          'jnskendnm',
          'jenis_kendaraan',
          'jnskendaraan',
          'kategori',
          'kelompok',
        ])
        const kategoriCompare = leftKategori.localeCompare(rightKategori, 'id', {
          sensitivity: 'base',
        })
        if (kategoriCompare !== 0) return kategoriCompare

        const leftNopol = getFirstValue(left, [
          'nopolisi',
          'nopol',
          'no_polisi',
          'noPolisi',
          'kodepolisi',
        ])
        const rightNopol = getFirstValue(right, [
          'nopolisi',
          'nopol',
          'no_polisi',
          'noPolisi',
          'kodepolisi',
        ])
        return leftNopol.localeCompare(rightNopol, 'id', { sensitivity: 'base' })
      })

      let currentKategori = ''
      let nomorDalamKategori = 0
      const preparedRows = sortedRows.map((row) => {
        const kategori = getFirstValue(row, [
          'groupjeniskend',
          'jnskendnm',
          'jenis_kendaraan',
          'jnskendaraan',
          'kategori',
          'kelompok',
        ])
        if (kategori !== currentKategori) {
          currentKategori = kategori
          nomorDalamKategori = 1
        } else {
          nomorDalamKategori += 1
        }

        const namaPemilik = getFirstValue(row, ['namapemilik', 'nama_pemilik', 'nama'])
        const alamatPemilik = getFirstValue(row, ['alamat', 'alamat_pemilik', 'alamatpemilik'])

        return {
          no: String(nomorDalamKategori),
          kategori,
          nopol: getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'noPolisi', 'kodepolisi']),
          tnk: getFirstValue(row, ['tnk', 'tnkb', 'milik', 'kepemilikan']),
          namaAlamat: [namaPemilik, alamatPemilik].filter(Boolean).join('\n'),
          merkTahun: [
            getFirstValue(row, ['merk']),
            getFirstValue(row, ['tahun', 'thn_buat', 'tahun_buat']),
          ]
            .filter(Boolean)
            .join('\n'),
          tipeKendaraan: getFirstValue(row, ['tipekendaraan', 'tipe', 'type']),
          noRangka: getFirstValue(row, ['norangka', 'nomor_rangka', 'no_rangka']),
          noMesin: getFirstValue(row, ['nomesin', 'nomor_mesin', 'no_mesin']),
          warna: getFirstValue(row, ['warna']),
          tanggalKeluar: getFirstValue(row, [
            'tglkeluar',
            'tanggal_keluar',
            'tgl_keluar',
            'tglmutasi',
            'tanggal_mutasi',
            'tgl_keluar_mutasi',
            'updated_at',
          ]),
          nopolLama: getFirstValue(row, [
            'nopollama',
            'nopol_lama',
            'no_polisi_lama',
            'nopolsebelumnya',
            'old_nopol',
          ]),
        }
      })

      const body: Array<
        Array<string> |
        Array<{
          content: string
          colSpan: number
          styles: { fontStyle: 'bold'; halign: 'left'; fillColor: [number, number, number] }
        }>
      > = []
      let currentGroup = ''
      preparedRows.forEach((row) => {
        if (row.kategori && row.kategori !== currentGroup) {
          currentGroup = row.kategori
          body.push([
            {
              content: `Kendaraan ${row.kategori}`,
              colSpan: 11,
              styles: {
                fontStyle: 'bold',
                halign: 'left',
                fillColor: [245, 245, 245],
              },
            },
          ])
        }

        body.push([
          row.no,
          row.nopol,
          row.tnk,
          row.namaAlamat,
          row.merkTahun,
          row.tipeKendaraan,
          row.noRangka,
          row.noMesin,
          row.warna,
          row.tanggalKeluar,
          row.nopolLama,
        ])
      })

      if (body.length === 0) {
        body.push(['', '', '', '', '', '', '', '', '', '', ''])
      }

      const selectedKabKotaLabel =
        kabKotaOptions.find((item) => String(item.idkabkota ?? '') === selectedKabKotaId)?.nmkabkota ??
        'SEMUA WILAYAH'
      const periodeTahun = selectedPeriode ? selectedPeriode.slice(0, 4) : String(new Date().getFullYear())
      const jenisLaporan = jenisRoda?.trim() || 'RODA 4'

      if (reportFormat === 'xlsx') {
        const excelRows = preparedRows.map((row) => ({
          Kelompok: row.kategori,
          No: row.no,
          'No.Polisi': row.nopol,
          TNK: row.tnk,
          'Nama / Alamat Pemilik': row.namaAlamat.replaceAll('\n', ' - '),
          'Merk / Tahun': row.merkTahun.replaceAll('\n', ' - '),
          'Tipe Kendaraan': row.tipeKendaraan,
          'Nomor Rangka': row.noRangka,
          'Nomor Mesin': row.noMesin,
          Warna: row.warna,
          'Tanggal Keluar': row.tanggalKeluar,
          'Nopol Lama': row.nopolLama,
        }))
        const worksheet = XLSX.utils.json_to_sheet(excelRows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Mutasi Keluar')
        XLSX.writeFile(workbook, `MUTASI_KELUAR_${formatPeriodeFileName(selectedPeriode)}.xlsx`)
        setDialog({
          title: 'Berhasil',
          message: `Laporan mutasi keluar berhasil dibuat dalam ${formatElapsedTime(
            performance.now() - startedAt,
          )}.`,
          variant: 'success',
        })
        return
      }

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'pt',
        format: 'a4',
      })

      const pageWidth = doc.internal.pageSize.getWidth()
      const tableColumnWidths = [16, 36, 26, 145, 42, 72, 64, 64, 40, 36, 44]
      const tableWidth = tableColumnWidths.reduce((sum, width) => sum + width, 0)
      const centeredMarginX = Math.max(24, (pageWidth - tableWidth) / 2)

      autoTable(doc, {
        startY: 70,
        head: [[
          'No.',
          'No.Polisi',
          'TNK',
          'Nama / Alamat Pemilik',
          'Merk\nTahun',
          'Tipe Kendaraan',
          'Nomor Rangka',
          'Nomor Mesin',
          'Warna',
          'Tanggal\nKeluar',
          'Nopol\nLama',
        ]],
        body,
        styles: {
          font: 'helvetica',
          fontSize: 5.2,
          cellPadding: 2,
          overflow: 'linebreak',
          lineWidth: 0.2,
          lineColor: [140, 140, 140],
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [20, 20, 20],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          lineWidth: 0.3,
          lineColor: [90, 90, 90],
        },
        bodyStyles: {
          valign: 'top',
        },
        columnStyles: {
          0: { cellWidth: 16, halign: 'center' },
          1: { cellWidth: 36 },
          2: { cellWidth: 26 },
          3: { cellWidth: 145 },
          4: { cellWidth: 42 },
          5: { cellWidth: 72 },
          6: { cellWidth: 64 },
          7: { cellWidth: 64 },
          8: { cellWidth: 40 },
          9: { cellWidth: 36, halign: 'center' },
          10: { cellWidth: 44, halign: 'center' },
        },
        margin: { left: centeredMarginX, right: centeredMarginX, top: 70, bottom: 24 },
      })

      const tableState = doc as jsPDF & { lastAutoTable?: { finalY?: number } }
      const footerMeta = penandatanganMeta[selectedPenandatangan] ?? {
        jabatan: 'Pengendali Samsat Halbar',
        nip: '',
      }
      let footerPage = doc.getNumberOfPages()
      doc.setPage(footerPage)

      const pageHeight = doc.internal.pageSize.getHeight()
      const footerHeight = 70
      const preferredFooterY = pageHeight - 66
      const minFooterY = (tableState.lastAutoTable?.finalY ?? 70) + 14
      if (minFooterY + footerHeight > pageHeight - 16) {
        doc.addPage()
        footerPage = doc.getNumberOfPages()
        doc.setPage(footerPage)
      }

      const footerY =
        footerPage === doc.getNumberOfPages()
          ? Math.max(minFooterY, preferredFooterY)
          : preferredFooterY
      const isAdminFooter = selectedPenandatangan === 'Admin'
      const footerCenterX = isAdminFooter ? 682 : 700
      const footerBaseY = isAdminFooter ? footerY + 2 : footerY
      const nameWidth = isAdminFooter
        ? Math.max(54, selectedPenandatangan.length * 3.1)
        : Math.max(82, selectedPenandatangan.length * 3.6)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(isAdminFooter ? 6.4 : 6.8)
      doc.text(formatTanggalFooter(), footerCenterX, footerBaseY, { align: 'center' })
      doc.text(footerMeta.jabatan, footerCenterX, footerBaseY + 10, { align: 'center' })

      doc.setFont('helvetica', 'bold')
      doc.text(selectedPenandatangan, footerCenterX, footerBaseY + (isAdminFooter ? 31 : 34), {
        align: 'center',
      })
      doc.setLineWidth(isAdminFooter ? 0.3 : 0.4)
      doc.line(
        footerCenterX - nameWidth / 2,
        footerBaseY + (isAdminFooter ? 33 : 36),
        footerCenterX + nameWidth / 2,
        footerBaseY + (isAdminFooter ? 33 : 36),
      )

      if (footerMeta.nip) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(isAdminFooter ? 5.9 : 6.6)
        doc.text(footerMeta.nip, footerCenterX, footerBaseY + (isAdminFooter ? 42 : 46), {
          align: 'center',
        })
      }

      const totalPages = doc.getNumberOfPages()
      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page)

        if (page === 1) {
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)
          const titleCenterX = pageWidth / 2
          doc.text('PEMERINTAH PROVINSI MALUKU UTARA', titleCenterX, 20, { align: 'center' })
          doc.text(`DAFTAR MUTASI KELUAR KENDARAAN ${jenisLaporan.toUpperCase()}`, titleCenterX, 31, {
            align: 'center',
          })
          doc.text(`DI ${selectedKabKotaLabel.toUpperCase()}`, titleCenterX, 42, {
            align: 'center',
          })
          doc.text(`PERIODE TAHUN : ${periodeTahun}`, titleCenterX, 53, { align: 'center' })
        }

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text(`Hal. ${page} / ${totalPages}`, pageWidth - centeredMarginX, 64, { align: 'right' })
      }

      window.open(doc.output('bloburl'), '_blank')
      setDialog({
        title: 'Berhasil',
        message: `Laporan mutasi keluar berhasil ditampilkan dalam ${formatElapsedTime(
          performance.now() - startedAt,
        )}.`,
        variant: 'success',
      })
    } catch {
      setDialog({
        title: 'Gagal',
        message: 'Gagal mengambil report untuk dicetak.',
        variant: 'error',
      })
    } finally {
      setReportLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    const loadDropdownKendaraan = async () => {
      try {
        const [jenisKendaraanRes, merkRes] = await Promise.all([
          jnsKendaraanApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal }),
          masterMerkApi.dropdown({ page: 1, limit: 200 }, { signal: controller.signal }),
        ])

        const nextJenisKendaraan = Array.isArray(jenisKendaraanRes.items) ? jenisKendaraanRes.items : []
        const nextMerks = Array.isArray(merkRes.items) ? merkRes.items : []

        setJenisKendaraanOptions(nextJenisKendaraan)
        setMerkOptions(nextMerks)

        setSelectedJnsKendaraanId((prev) => prev)
        setSelectedMerkId((prev) => prev)
      } catch {
        setJenisKendaraanOptions([])
        setMerkOptions([])
      }
    }

    void loadDropdownKendaraan()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    const loadKabKota = async () => {
      try {
        const response = await masterKabKotaApi.dropdown(
          { page: 1, limit: 200 },
          { signal: controller.signal },
        )
        const items = Array.isArray(response.items) ? response.items : []
        setKabKotaOptions(items)
        setSelectedKabKotaId((prev) => prev)
      } catch {
        setKabKotaOptions([])
        setSelectedKabKotaId('')
      }
    }

    void loadKabKota()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const idkabkota = Number(selectedKabKotaId)

    if (!Number.isFinite(idkabkota) || idkabkota <= 0) {
      setKecamatanOptions([])
      setSelectedKecamatanId('')
      setKelurahanOptions([])
      setSelectedKelurahanId('')
      return () => controller.abort()
    }

    const loadKecamatan = async () => {
      try {
        const response = await masterKecamatanApi.dropdown(
          { page: 1, limit: 200, idkabkota },
          { signal: controller.signal },
        )
        const items = (Array.isArray(response.items) ? response.items : []).filter(
          (item) => Number(item.idkabkota) === idkabkota,
        )
        setKecamatanOptions(items)
        setSelectedKecamatanId((prev) => {
          if (prev && items.some((item) => String(item.idkecamatan) === prev)) return prev
          return ''
        })
      } catch {
        setKecamatanOptions([])
        setSelectedKecamatanId('')
      }
    }

    void loadKecamatan()
    return () => controller.abort()
  }, [selectedKabKotaId])

  useEffect(() => {
    const controller = new AbortController()
    const idkecamatan = Number(selectedKecamatanId)

    if (!Number.isFinite(idkecamatan) || idkecamatan <= 0) {
      setKelurahanOptions([])
      setSelectedKelurahanId('')
      return () => controller.abort()
    }

    const loadKelurahan = async () => {
      try {
        const response = await masterKelurahanApi.dropdown(
          { page: 1, limit: 200, idkecamatan },
          { signal: controller.signal },
        )
        const items = (Array.isArray(response.items) ? response.items : []).filter(
          (item) => Number(item.idkecamatan) === idkecamatan,
        )
        setKelurahanOptions(items)
        setSelectedKelurahanId((prev) => {
          if (prev && items.some((item) => String(item.idkelurahan) === prev)) return prev
          return ''
        })
      } catch {
        setKelurahanOptions([])
        setSelectedKelurahanId('')
      }
    }

    void loadKelurahan()
    return () => controller.abort()
  }, [selectedKecamatanId])

  return (
    <div className="w-full overflow-x-auto">
      <div
        className={`min-w-[860px] border rounded-md ${
          isDarkMode ? 'border-slate-600 bg-slate-800' : 'border-gray-300 bg-white'
        }`}
      >
        <div
          className={`px-3 py-1 text-center text-[13px] font-bold rounded-t-md ${
            isDarkMode ? 'bg-slate-700 text-slate-100' : 'bg-[#9dbbe8] text-[#12213d]'
          }`}
        >
          Daftar Induk
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Laporan
          </div>
          <div className="px-2 py-1.5">
            <div className="flex items-center gap-3">
              <div
                className={`w-[220px] h-6 px-2 flex items-center border rounded-sm text-xs ${
                  inputSurfaceClass
                }`}
              >
                {laporan}
              </div>
            </div>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Periode
          </div>
          <div className="px-2 py-1.5 flex items-center gap-2">
            <div className="relative inline-flex items-center">
              <input
                type="text"
                readOnly
                value={formatPeriodeDisplay(selectedPeriode)}
                className={`h-6 w-[106px] px-2 pr-7 border rounded-none text-xs ${inputSurfaceClass}`}
              />
              <input
                ref={periodeInputRef}
                type="date"
                value={selectedPeriode}
                onChange={(event) => setSelectedPeriode(event.target.value)}
                className="pointer-events-none absolute right-0 top-0 h-0 w-0 opacity-0"
                tabIndex={-1}
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => periodeInputRef.current?.showPicker?.()}
                className={`absolute right-0 top-0 flex h-6 w-6 items-center justify-center border rounded-none ${
                  isDarkMode
                    ? 'border-slate-500 bg-slate-700 text-slate-100'
                    : 'border-gray-300 bg-gray-100 text-gray-700'
                }`}
                aria-label="Pilih periode"
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-none stroke-current" aria-hidden="true">
                  <rect x="2" y="3" width="12" height="11" rx="1" strokeWidth="1.2" />
                  <path d="M5 2v3M11 2v3M2 6.5h12" strokeWidth="1.2" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Kendaraan
          </div>
          <div className="px-2 py-1.5 space-y-1.5">
            <div className="flex items-center gap-2">
              <select
                value={kodeKendaraan}
                onChange={(event) => setKodeKendaraan(event.target.value)}
                className={`h-6 px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="">Semua</option>
                <option>H</option>
                <option>K</option>
                <option>M</option>
              </select>
              <select
                value={jenisRoda}
                onChange={(event) => setJenisRoda(event.target.value)}
                className={`h-6 px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="">Semua</option>
                <option>Roda 4</option>
                <option>Roda 2,3</option>
              </select>
              <select
                value={selectedJnsKendaraanId}
                onChange={(event) => setSelectedJnsKendaraanId(event.target.value)}
                className={`h-6 min-w-[160px] px-1 border rounded-sm ${inputSurfaceClass}`}
              >
                <option value="">Semua</option>
                {jenisKendaraanOptions.length === 0 ? (
                  <option value="">Data jenis kendaraan tidak tersedia</option>
                ) : (
                  jenisKendaraanOptions.map((item) => (
                    <option key={item.jnskendid} value={item.jnskendid}>
                      {item.jnskendid} -- {item.jnskend}
                    </option>
                  ))
                )}
              </select>
            </div>
            <select
              value={selectedMerkId}
              onChange={(event) => setSelectedMerkId(event.target.value)}
              className={`h-6 min-w-[140px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="">Semua</option>
              {merkOptions.length === 0 ? (
                <option value="">Data merk tidak tersedia</option>
              ) : (
                merkOptions.map((item) => (
                  <option key={item.idmerk} value={String(item.idmerk)}>
                    {item.kdmerk ?? item.idmerk} . {item.nmmerk}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-t ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Wilayah
          </div>
          <div className="px-2 py-1.5 flex items-center gap-2">
            <select
              value={selectedKabKotaId}
              onChange={(event) => handleKabKotaChange(event.target.value)}
              className={`h-6 min-w-[120px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="">Semua</option>
              {kabKotaOptions.length === 0 ? (
                <option value="">Data kabupaten tidak tersedia</option>
              ) : (
                kabKotaOptions.map((item) => (
                  <option key={item.idkabkota} value={String(item.idkabkota)}>
                    {item.nmkabkota}
                  </option>
                ))
              )}
            </select>
            <select
              value={selectedKecamatanId}
              onChange={(event) => handleKecamatanChange(event.target.value)}
              disabled={!selectedKabKotaId}
              className={`h-6 min-w-[130px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="">Semua</option>
              {kecamatanOptions.length === 0 ? (
                <option value="">Data kecamatan tidak tersedia</option>
              ) : (
                kecamatanOptions.map((item) => (
                  <option key={item.idkecamatan} value={String(item.idkecamatan)}>
                    {item.nmkecamatan}
                  </option>
                ))
              )}
            </select>
            <select
              value={selectedKelurahanId}
              onChange={(event) => setSelectedKelurahanId(event.target.value)}
              disabled={!selectedKecamatanId}
              className={`h-6 min-w-[90px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option value="">Semua</option>
              {kelurahanOptions.length === 0 ? (
                <option value="">Data kelurahan tidak tersedia</option>
              ) : (
                kelurahanOptions.map((item) => (
                  <option key={item.idkelurahan} value={String(item.idkelurahan)}>
                    {item.nmkelurahan}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div
          className={`grid grid-cols-[180px_1fr] text-xs border-y ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}
        >
          <div
            className={`px-3 py-2 border-r ${
              isDarkMode ? 'border-slate-600 bg-slate-700 text-slate-100' : 'border-gray-300 bg-gray-100 text-gray-700'
            }`}
          >
            Penandatangan
          </div>
          <div className="px-2 py-1.5">
            <select
              value={selectedPenandatangan}
              onChange={(event) => setSelectedPenandatangan(event.target.value)}
              className={`h-6 min-w-[160px] px-1 border rounded-sm ${inputSurfaceClass}`}
            >
              <option>Admin</option>
              <option>Astuty Djamin</option>
              <option>Rahmat Hidayat</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end items-center gap-2 px-2 py-1.5">
          <select
            value={reportFormat}
            onChange={(event) => setReportFormat(event.target.value)}
            className={`h-6 px-1 border rounded-sm text-xs ${inputSurfaceClass}`}
          >
            <option value="pdf">pdf</option>
            <option value="xlsx">xlsx</option>
          </select>
          <button
            type="button"
            onClick={() => void handleCetakData()}
            disabled={reportLoading}
            className={`h-6 px-3 rounded-full border text-[11px] font-bold tracking-wide ${
              isDarkMode
                ? 'bg-slate-700 border-slate-500 text-slate-100'
                : 'bg-gradient-to-b from-white to-gray-200 border-gray-400 text-gray-700'
            } ${reportLoading ? 'opacity-60' : ''}`}
          >
            {reportLoading ? 'MEMPROSES...' : 'CETAK DATA'}
          </button>
        </div>
      </div>
      <AppDialog
        open={Boolean(dialog)}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        variant={dialog?.variant ?? 'info'}
        onConfirm={closeDialog}
        onClose={closeDialog}
      />
    </div>
  )
}
