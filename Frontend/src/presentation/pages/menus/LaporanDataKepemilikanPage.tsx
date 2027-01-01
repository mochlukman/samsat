import { PeriodeInduk, WilayahInduk } from './FilterDaftarInduk'
import { useFilterDaftarInduk } from './useFilterDaftarInduk'
import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { apiFetchJson, joinUrl } from '../../../Api/http'
import { API_V1_BASE_URL } from '../../../Api/api'
import { jnsKendaraanApi, type JnsKendaraan } from '../../../Api/jnskendaraan'
import { masterMerkApi, type MasterMerk } from '../../../Api/mastermerk'
import { AppDialog, SavingOverlay, SectionCard, type AppDialogVariant } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config/env'

const laporanDefault = 'Data Kepemilikan'

const penandatanganMeta: Record<
  string,
  { jabatan: string; nip: string }
> = {
  'Astuty Djamin': {
    jabatan: 'Pengendali Samsat Halbar',
    nip: 'NIP. 19790102 200212 2 002',
  },
  'Rahmat Hidayat': {
    jabatan: 'Pengendali Samsat Halbar',
    nip: '',
  },
}

type LaporanDataKepemilikanPageProps = {
  laporanLabel?: string
}

type DialogState = {
  title: string
  message: string
  variant: AppDialogVariant
}

export const LaporanDataKepemilikanPage = ({
  laporanLabel = laporanDefault,
}: LaporanDataKepemilikanPageProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const reportBaseUrl = joinUrl(API_V1_BASE_URL, 'report/datapemilik/')
  const laporan = laporanLabel
  const [reportLoading, setReportLoading] = useState(false)
  const [reportFormat, setReportFormat] = useState('pdf')
  const [kodeKendaraan, setKodeKendaraan] = useState('')
  const [jenisRoda, setJenisRoda] = useState('')
  const [jenisKendaraanOptions, setJenisKendaraanOptions] = useState<JnsKendaraan[]>([])
  const [selectedJnsKendaraanId, setSelectedJnsKendaraanId] = useState('')
  const [merkOptions, setMerkOptions] = useState<MasterMerk[]>([])
  const [selectedMerkId, setSelectedMerkId] = useState('')
  const filter = useFilterDaftarInduk()
  const { kabKotaOptions, selectedKabKotaId, selectedKecamatanId, selectedKelurahanId } = filter
  const [selectedPenandatangan, setSelectedPenandatangan] = useState('Astuty Djamin')
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const borderClass = isDarkMode ? 'border-slate-700' : 'border-gray-200'
  const cellClass = 'px-3 py-2.5 text-left align-middle sm:px-4'
  const labelClass = `${cellClass} w-32 text-xs font-semibold sm:w-[15%] ${
    isDarkMode ? 'bg-slate-900/30 text-gray-400' : 'bg-gray-50 text-gray-500'
  }`
  const fieldClass = `min-w-0 rounded border p-2 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-70 ${
    isDarkMode ? 'border-slate-700 bg-slate-900 text-white' : 'border-gray-300 bg-white text-black'
  }`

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

  const formatNumberReport = (value: string) => {
    const digits = value.replace(/[^\d-]/g, '')
    if (!digits) return value
    const parsed = Number(digits)
    if (!Number.isFinite(parsed)) return value
    return new Intl.NumberFormat('id-ID').format(parsed)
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

  const handleCetakData = async () => {
    setReportLoading(true)
    const startedAt = performance.now()
    try {
      const reportQuery = new URLSearchParams()
      reportQuery.set('p_thn', filter.selectedTahun)
      reportQuery.set('p_bln', String(Number(filter.selectedBulan)))
      if (selectedKabKotaId) reportQuery.set('idkabkota', selectedKabKotaId)
      if (selectedKecamatanId) reportQuery.set('idkecamatan', selectedKecamatanId)
      if (selectedKelurahanId) reportQuery.set('idkelurahan', selectedKelurahanId)
      if (selectedJnsKendaraanId) reportQuery.set('jnskendid', selectedJnsKendaraanId)
      if (jenisRoda === 'Roda 4') reportQuery.set('roda', '4')
      else if (jenisRoda === 'Roda 2,3') reportQuery.set('roda', '2')

      const reportUrl = `${reportBaseUrl}?${reportQuery.toString()}`
      const response = await apiFetchJson<unknown>(reportUrl, { method: 'GET' })
      const rows = rowsFromResponse(response)
      const sortedRows = [...rows].sort((left, right) => {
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

      const preparedRows = sortedRows.map((row, index) => ({
        no: String(index + 1),
        nopol: getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'noPolisi', 'kodepolisi']),
        namaPemilik: getFirstValue(row, ['namapemilik', 'nama_pemilik', 'nama']),
        alamatPemilik: getFirstValue(row, ['alamat', 'alamat_pemilik', 'alamatpemilik']),
        tahunBuat: getFirstValue(row, ['tahunbuat', 'tahun', 'thn_buat', 'tahun_buat']),
        nilaiJual: formatNumberReport(
          getFirstValue(row, ['nilaijual', 'nilai_jual', 'njkb', 'nilajual', 'harga_jual']),
        ),
        nilaiPajak: formatNumberReport(
          getFirstValue(row, ['nilaipajak', 'nilai_pajak', 'pkb', 'pajak', 'pokok']),
        ),
        jenis: getFirstValue(row, [
          'jenis',
          'groupjeniskend',
          'jnskendnm',
          'jenis_kendaraan',
          'jnskendaraan',
          'kategori',
          'kelompok',
        ]),
        merk: getFirstValue(row, ['merk']),
        tipeKendaraan: getFirstValue(row, ['tipekendaraan', 'tipe', 'type']),
        silinder: getFirstValue(row, ['silinder', 'cc', 'isilinder', 'isi_silinder']),
        bahanBakar: getFirstValue(row, ['bahanbakar', 'bahan_bakar', 'bbm']),
      }))

      const body: Array<Array<string>> = preparedRows.map((row) => [
        row.no,
        row.nopol,
        row.namaPemilik,
        row.alamatPemilik,
        row.tahunBuat,
        row.nilaiJual,
        row.nilaiPajak,
        row.jenis,
        row.merk,
        row.tipeKendaraan,
        row.silinder,
        row.bahanBakar,
      ])

      if (body.length === 0) {
        body.push(['', '', '', '', '', '', '', '', '', '', '', ''])
      }

      const selectedKabKotaLabel =
        kabKotaOptions.find((item) => String(item.idkabkota ?? '') === selectedKabKotaId)?.nmkabkota ??
        'SEMUA WILAYAH'
      const jenisLaporan = jenisRoda?.trim() || 'RODA 4'

      if (reportFormat === 'xlsx') {
        const excelRows = preparedRows.map((row) => ({
          No: row.no,
          'No.Polisi': row.nopol,
          'Nama Pemilik': row.namaPemilik,
          'Alamat Pemilik': row.alamatPemilik,
          'Tahun Buat': row.tahunBuat,
          'Nilai Jual': row.nilaiJual,
          'Nilai Pajak': row.nilaiPajak,
          Jenis: row.jenis,
          Merk: row.merk,
          'Tipe Kendaraan': row.tipeKendaraan,
          'Silinder (CC)': row.silinder,
          'Bahan Bakar': row.bahanBakar,
        }))
        const worksheet = XLSX.utils.json_to_sheet(excelRows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Kepemilikan')
        XLSX.writeFile(workbook, `DATA_KEPEMILIKAN_${filter.periodeFile}.xlsx`)
        setDialog({
          title: 'Berhasil',
          message: `Laporan data kepemilikan berhasil dibuat dalam ${formatElapsedTime(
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
      const tableColumnWidths = [20, 48, 105, 150, 34, 56, 52, 55, 40, 100, 32, 40]
      const tableWidth = tableColumnWidths.reduce((sum, width) => sum + width, 0)
      const centeredMarginX = Math.max(24, (pageWidth - tableWidth) / 2)

      autoTable(doc, {
        startY: 70,
        head: [[
          'No.',
          'No.Polisi',
          'Nama Pemilik',
          'Alamat Pemilik',
          'Tahun\nBuat',
          'Nilai Jual',
          'Nilai Pajak',
          'Jenis',
          'Merk',
          'Tipe Kendaraan',
          'Silinder\n(CC)',
          'Bahan\nBakar',
        ]],
        body,
        styles: {
          font: 'helvetica',
          fontSize: 5.6,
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
          0: { cellWidth: 20, halign: 'center' },
          1: { cellWidth: 48 },
          2: { cellWidth: 105 },
          3: { cellWidth: 150 },
          4: { cellWidth: 34, halign: 'center' },
          5: { cellWidth: 56, halign: 'right' },
          6: { cellWidth: 52, halign: 'right' },
          7: { cellWidth: 55 },
          8: { cellWidth: 40 },
          9: { cellWidth: 100 },
          10: { cellWidth: 32, halign: 'center' },
          11: { cellWidth: 40, halign: 'center' },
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
      const footerCenterX = 700
      const nameWidth = Math.max(82, selectedPenandatangan.length * 3.6)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.8)
      doc.text(formatTanggalFooter(), footerCenterX, footerY, { align: 'center' })
      doc.text(footerMeta.jabatan, footerCenterX, footerY + 10, { align: 'center' })

      doc.setFont('helvetica', 'bold')
      doc.text(selectedPenandatangan, footerCenterX, footerY + 34, { align: 'center' })
      doc.setLineWidth(0.4)
      doc.line(
        footerCenterX - nameWidth / 2,
        footerY + 36,
        footerCenterX + nameWidth / 2,
        footerY + 36,
      )

      if (footerMeta.nip) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(6.6)
        doc.text(footerMeta.nip, footerCenterX, footerY + 46, { align: 'center' })
      }

      const totalPages = doc.getNumberOfPages()
      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page)

        if (page === 1) {
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)
          const titleCenterX = pageWidth / 2
          doc.text(`PEMERINTAH PROVINSI ${REGION_NAME}`, titleCenterX, 20, { align: 'center' })
          doc.text(`DATA KEPEMILIKAN KENDARAAN ${jenisLaporan.toUpperCase()}`, titleCenterX, 31, {
            align: 'center',
          })
          doc.text(`DI ${selectedKabKotaLabel.toUpperCase()}`, titleCenterX, 42, {
            align: 'center',
          })
          doc.text(`PERIODE : ${filter.periodeLabel.toUpperCase()}`, titleCenterX, 53, { align: 'center' })
        }

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text(`Hal. ${page} / ${totalPages}`, pageWidth - centeredMarginX, 64, { align: 'right' })
      }

      window.open(doc.output('bloburl'), '_blank')
      setDialog({
        title: 'Berhasil',
        message: `Laporan data kepemilikan berhasil ditampilkan dalam ${formatElapsedTime(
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

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
      <SavingOverlay open={reportLoading} isDarkMode={isDarkMode} label="Memproses cetak..." />

      <section aria-label={`Laporan ${laporan}`} className="[&>div]:mb-0">
        <SectionCard title="Kepemilikan kendaraan" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
          <table className="w-full table-fixed border-collapse">
            <tbody>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Laporan
                </th>
                <td className={cellClass}>
                  <input
                    type="text"
                    aria-label="Laporan"
                    value={laporan}
                    readOnly
                    className={`${fieldClass} w-full max-w-md font-semibold`}
                  />
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Periode
                </th>
                <td className={cellClass}>
                  <PeriodeInduk filter={filter} controlClass={fieldClass + " w-full"} />
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Kendaraan
                </th>
                <td className={cellClass}>
                  <div className="grid max-w-3xl gap-2 sm:grid-cols-2 xl:grid-cols-[7.5rem_8rem_minmax(0,1fr)_minmax(0,1fr)]">
                    <select
                      aria-label="Kode kendaraan"
                      value={kodeKendaraan}
                      onChange={(event) => setKodeKendaraan(event.target.value)}
                      className={`${fieldClass} w-full`}
                    >
                      <option value="">Semua kode</option>
                      <option>H</option>
                      <option>K</option>
                      <option>M</option>
                    </select>
                    <select
                      aria-label="Jenis roda"
                      value={jenisRoda}
                      onChange={(event) => setJenisRoda(event.target.value)}
                      className={`${fieldClass} w-full`}
                    >
                      <option value="">Semua roda</option>
                      <option>Roda 4</option>
                      <option>Roda 2,3</option>
                    </select>
                    <select
                      aria-label="Jenis kendaraan"
                      value={selectedJnsKendaraanId}
                      onChange={(event) => setSelectedJnsKendaraanId(event.target.value)}
                      className={`${fieldClass} w-full`}
                    >
                      <option value="">Semua jenis kendaraan</option>
                      {jenisKendaraanOptions.length === 0 && <option disabled>Data jenis kendaraan tidak tersedia</option>}
                      {jenisKendaraanOptions.map((item) => (
                        <option key={item.jnskendid} value={item.jnskendid}>
                          {item.jnskendid} -- {item.jnskend}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Merk kendaraan"
                      value={selectedMerkId}
                      onChange={(event) => setSelectedMerkId(event.target.value)}
                      className={`${fieldClass} w-full`}
                    >
                      <option value="">Semua merk</option>
                      {merkOptions.length === 0 && <option disabled>Data merk tidak tersedia</option>}
                      {merkOptions.map((item) => (
                        <option key={item.idmerk} value={String(item.idmerk)}>
                          {item.kdmerk ?? item.idmerk} . {item.nmmerk}
                        </option>
                      ))}
                    </select>
                  </div>
                </td>
              </tr>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Wilayah
                </th>
                <td className={cellClass}>
                  <WilayahInduk filter={filter} controlClass={fieldClass + " w-full"} />
                </td>
              </tr>
              <tr>
                <th scope="row" className={labelClass}>
                  Penandatangan
                </th>
                <td className={cellClass}>
                  <select
                    aria-label="Penandatangan"
                    value={selectedPenandatangan}
                    onChange={(event) => setSelectedPenandatangan(event.target.value)}
                    className={`${fieldClass} w-full max-w-[16rem]`}
                  >
                    {Object.keys(penandatanganMeta).map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </td>
              </tr>
            </tbody>
          </table>

          <div className={`flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3 ${borderClass}`}>
            <select
              aria-label="Format cetak"
              value={reportFormat}
              onChange={(event) => setReportFormat(event.target.value)}
              className={`${fieldClass} w-28 px-2 py-1 text-xs`}
            >
              <option value="pdf">PDF</option>
              <option value="xlsx">Excel (.xlsx)</option>
            </select>
            <button
              type="button"
              onClick={() => void handleCetakData()}
              disabled={reportLoading || !!filter.status}
              className="rounded-md bg-green-600 px-10 py-2 text-xs font-bold tracking-widest text-white shadow-lg transition hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:cursor-wait disabled:opacity-60"
            >
              CETAK DATA
            </button>
          </div>
        </SectionCard>
      </section>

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
