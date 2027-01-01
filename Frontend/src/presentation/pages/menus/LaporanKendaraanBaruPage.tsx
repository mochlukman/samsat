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

const laporanDefault = 'Kendaraan Baru'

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

type LaporanKendaraanBaruPageProps = {
  laporanLabel?: string
}

type DialogState = {
  title: string
  message: string
  variant: AppDialogVariant
}

export const LaporanKendaraanBaruPage = ({
  laporanLabel = laporanDefault,
}: LaporanKendaraanBaruPageProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const reportBaseUrl = joinUrl(API_V1_BASE_URL, 'report/ranmorbaru/')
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

  // const formatNumberReport = (value: string) => {
  //   const digits = value.replace(/[^\d-]/g, '')
  //   if (!digits) return value
  //   const parsed = Number(digits)
  //   if (!Number.isFinite(parsed)) return value
  //   return new Intl.NumberFormat('id-ID').format(parsed)
  // }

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
          nobpkb: getFirstValue(row, ['nobpkb', 'no_bpkb', 'bpkb']),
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
          stnkSd: getFirstValue(row, ['sdstnk', 'stnk_sd', 'stnksd', 'tgl_akhir_stnk']),
          tanggalDaftar: getFirstValue(row, [
            'tgldaftar',
            'tanggal_daftar',
            'tgl_daftar',
            'created_at',
            'tgldftr',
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
              colSpan: 12,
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
          row.nobpkb,
          row.merkTahun,
          row.tipeKendaraan,
          row.noRangka,
          row.noMesin,
          row.warna,
          row.stnkSd,
          row.tanggalDaftar,
        ])
      })

      if (body.length === 0) {
        body.push(['', '', '', '', '', '', '', '', '', '', '', ''])
      }

      const selectedKabKotaLabel =
        kabKotaOptions.find((item) => String(item.idkabkota ?? '') === selectedKabKotaId)?.nmkabkota ??
        'SEMUA WILAYAH'
      const jenisLaporan = jenisRoda?.trim() || 'RODA 4'

      if (reportFormat === 'xlsx') {
        const excelRows = preparedRows.map((row) => ({
          Kelompok: row.kategori,
          No: row.no,
          'No.Polisi': row.nopol,
          TNK: row.tnk,
          'Nama / Alamat Pemilik': row.namaAlamat.replaceAll('\n', ' - '),
          'No.BPKB': row.nobpkb,
          'Merk / Tahun': row.merkTahun.replaceAll('\n', ' - '),
          'Tipe Kendaraan': row.tipeKendaraan,
          'Nomor Rangka': row.noRangka,
          'Nomor Mesin': row.noMesin,
          Warna: row.warna,
          'STNK s/d': row.stnkSd,
          'Tanggal Daftar': row.tanggalDaftar,
        }))
        const worksheet = XLSX.utils.json_to_sheet(excelRows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Kendaraan Baru')
        XLSX.writeFile(workbook, `KENDARAAN_BARU_${filter.periodeFile}.xlsx`)
        setDialog({
          title: 'Berhasil',
          message: `Laporan kendaraan baru berhasil dibuat dalam ${formatElapsedTime(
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
      const tableColumnWidths = [16, 34, 26, 124, 44, 40, 66, 62, 62, 38, 30, 34]
      const tableWidth = tableColumnWidths.reduce((sum, width) => sum + width, 0)
      const centeredMarginX = Math.max(24, (pageWidth - tableWidth) / 2)

      autoTable(doc, {
        startY: 70,
        head: [[
          'No.',
          'No.Polisi',
          'TNK',
          'Nama / Alamat Pemilik',
          'No.BPKB',
          'Merk\nTahun',
          'Tipe Kendaraan',
          'Nomor Rangka',
          'Nomor Mesin',
          'Warna',
          'STNK\ns/d',
          'Tanggal\nDaftar',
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
          1: { cellWidth: 34 },
          2: { cellWidth: 26 },
          3: { cellWidth: 124 },
          4: { cellWidth: 44 },
          5: { cellWidth: 40 },
          6: { cellWidth: 66 },
          7: { cellWidth: 62 },
          8: { cellWidth: 62 },
          9: { cellWidth: 38 },
          10: { cellWidth: 30, halign: 'center' },
          11: { cellWidth: 34, halign: 'center' },
        },
        margin: { left: centeredMarginX, right: centeredMarginX, top: 20, bottom: 24 },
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
          doc.text(`DAFTAR KENDARAAN BARU ${jenisLaporan.toUpperCase()}`, titleCenterX, 31, {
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
        message: `Laporan kendaraan baru berhasil ditampilkan dalam ${formatElapsedTime(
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
        <SectionCard title="Kendaraan baru" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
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
