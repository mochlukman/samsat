import { PeriodeInduk, WilayahInduk } from './FilterDaftarInduk'
import { useFilterDaftarInduk } from './useFilterDaftarInduk'
import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { rptDataTunggakanApi } from '../../../Api/rptdatatunggakan'
import { jnsKendaraanApi, type JnsKendaraan } from '../../../Api/jnskendaraan'
import { masterMerkApi, type MasterMerk } from '../../../Api/mastermerk'
import { AppDialog, SavingOverlay, SectionCard, type AppDialogVariant } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'
import { REGION_NAME } from '../../../shared/config/env'

const laporanDefault = 'Data Tunggakan'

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

type LaporanDataTunggakanPageProps = {
  laporanLabel?: string
}

type DialogState = {
  title: string
  message: string
  variant: AppDialogVariant
}

const tnkLabels: Record<string, string> = { H: 'Pribadi', K: 'Umum', M: 'Pemerintah' }

export const LaporanDataTunggakanPage = ({
  laporanLabel = laporanDefault,
}: LaporanDataTunggakanPageProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const laporan = laporanLabel
  const [reportLoading, setReportLoading] = useState(false)
  const [reportFormat, setReportFormat] = useState('pdf')
  const [showRekap, setShowRekap] = useState(false)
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

  const parseNumber = (value: string | number) => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0
    const digits = value.replace(/[^\d-]/g, '')
    if (!digits) return 0
    const parsed = Number(digits)
    return Number.isFinite(parsed) ? parsed : 0
  }

  const formatNumberReport = (value: string | number) => {
    const parsed = parseNumber(value)
    return parsed > 0 ? new Intl.NumberFormat('id-ID').format(parsed) : '-'
  }

  const formatDateSlash = (value: string) => {
    if (!value) return ''
    const [datePart] = value.split('T')
    const [year, month, day] = datePart.split('-')
    if (year && month && day) return `${day}/${month}/${year}`
    return value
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
      const response = await rptDataTunggakanApi.get({
        p_thn: Number(filter.selectedTahun),
        p_bln: Number(filter.selectedBulan),
        jnskendid: selectedJnsKendaraanId || undefined,
        roda: jenisRoda === 'Roda 4' ? 4 : jenisRoda === 'Roda 2,3' ? 2 : undefined,
        kodeplat: kodeKendaraan || undefined,
        idmerk: selectedMerkId ? Number(selectedMerkId) : undefined,
        idkabkota: selectedKabKotaId ? Number(selectedKabKotaId) : undefined,
        idkecamatan: selectedKecamatanId ? Number(selectedKecamatanId) : undefined,
        idkelurahan: selectedKelurahanId ? Number(selectedKelurahanId) : undefined,
        rekap: showRekap,
      })
      const rows = rowsFromResponse(response)
      const sortedRows = [...rows].sort((left, right) => {
        const leftYear = parseNumber(getFirstValue(left, ['tahuntunggakan', 'tahun_tunggakan', 'tahun']))
        const rightYear = parseNumber(getFirstValue(right, ['tahuntunggakan', 'tahun_tunggakan', 'tahun']))
        if (leftYear !== rightYear) return leftYear - rightYear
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

      const vehicleInfo = (row: Record<string, unknown>) => {
        const code = getFirstValue(row, ['tnk', 'kdplat', 'kodeplat']) || kodeKendaraan
        return {
          tnk: tnkLabels[code] ?? (code || '-'),
          roda: getFirstValue(row, ['roda', 'jumlah_roda']) || '-',
        }
      }

      const preparedRows = sortedRows.map((row, index) => ({
        no: String(index + 1),
        tahunTunggakan: getFirstValue(row, ['tahuntunggakan', 'tahun_tunggakan']) || '-',
        nopol: getFirstValue(row, ['nopolisi', 'nopol', 'no_polisi', 'noPolisi', 'kodepolisi']),
        namaPemilik: getFirstValue(row, ['namapemilik', 'nama_pemilik', 'nama']),
        alamatPemilik: getFirstValue(row, ['alamat', 'alamat_pemilik', 'alamatpemilik']),
        tahunBuat: getFirstValue(row, ['tahun', 'thn_buat', 'tahun_buat']),
        pajakSd: formatDateSlash(getFirstValue(row, ['pajaksd', 'pajak_sd', 'masaakhir'])),
        stnkSd: formatDateSlash(getFirstValue(row, ['sdstnk', 'stnk_sd'])),
        pokokPkb: parseNumber(getFirstValue(row, ['pokokpkb', 'pokok_pkb', 'pokok'])),
        dendaPkb: parseNumber(getFirstValue(row, ['dendapkb', 'denda_pkb', 'denda'])),
        swdkljj: parseNumber(getFirstValue(row, ['swdkljj', 'pokokswd', 'swdkllj'])),
        jenis: getFirstValue(row, [
          'kelompokkendaraan',
          'groupjeniskend',
          'jnskendnm',
          'jenis_kendaraan',
          'jnskendaraan',
          'kategori',
          'kelompok',
        ]),
        merk: getFirstValue(row, ['merk']),
        tipeKendaraan: getFirstValue(row, ['tipekendaraan', 'tipe', 'type']),
        ...vehicleInfo(row),
        rangkaMesinWarna: [
          getFirstValue(row, ['norangka', 'no_rangka']),
          `${getFirstValue(row, ['nomesin', 'no_mesin'])} / ${getFirstValue(row, ['warna'])}`.trim(),
        ].filter((item) => item && item !== '/').join('\n'),
        telepon: getFirstValue(row, ['notelppemilik', 'telepon', 'no_telp']),
      }))

      const preparedRekapRows = sortedRows.map((row) => ({
        ...vehicleInfo(row),
        tahunTunggakan: getFirstValue(row, ['tahuntunggakan', 'tahun_tunggakan']) || '-',
        jenis: getFirstValue(row, ['kelompokkendaraan', 'jenis', 'jnskendaraan', 'groupjeniskend']) || '-',
        fisik: parseNumber(getFirstValue(row, ['fisik', 'jumlah_fisik', 'count'])),
        dendaPkb: parseNumber(getFirstValue(row, ['dendapkb', 'denda_pkb'])),
        pokokPkb: parseNumber(getFirstValue(row, ['pokokpkb', 'pokok_pkb'])),
        pkb: parseNumber(getFirstValue(row, ['pkb', 'total_pkb'])),
        swdkljj: parseNumber(getFirstValue(row, ['swdkljj', 'swdkllj', 'pokokswd'])),
      }))

      const buildDetailBody = () => {
        const body: Array<Array<string> | Array<{ content: string; colSpan?: number; styles?: Record<string, unknown> }>> = []
        const rowsByYear = new Map<string, typeof preparedRows>()
        preparedRows.forEach((row) => {
          const items = rowsByYear.get(row.tahunTunggakan) ?? []
          items.push(row)
          rowsByYear.set(row.tahunTunggakan, items)
        })

        rowsByYear.forEach((items, year) => {
          body.push([{ content: `Tunggakan Tahun ${year}`, colSpan: 14, styles: { fontStyle: 'bold' } }])
          items.forEach((row) => {
            body.push([
              row.no,
              `${row.namaPemilik}\n${row.alamatPemilik}`,
              row.merk,
              row.tahunBuat,
              row.pajakSd,
              row.stnkSd,
              row.nopol,
              `${row.tnk}\nRoda ${row.roda}`,
              row.tipeKendaraan || row.jenis,
              row.rangkaMesinWarna,
              row.telepon || '-',
              formatNumberReport(row.pokokPkb),
              formatNumberReport(row.dendaPkb),
              formatNumberReport(row.swdkljj),
            ])
          })
          const totals = items.reduce(
            (total, row) => ({
              pokokPkb: total.pokokPkb + row.pokokPkb,
              dendaPkb: total.dendaPkb + row.dendaPkb,
              swdkljj: total.swdkljj + row.swdkljj,
            }),
            { pokokPkb: 0, dendaPkb: 0, swdkljj: 0 },
          )
          body.push([
            { content: `Tunggakan Tahun ${year}`, colSpan: 11, styles: { halign: 'right', fontStyle: 'bold' } },
            { content: formatNumberReport(totals.pokokPkb), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: formatNumberReport(totals.dendaPkb), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: formatNumberReport(totals.swdkljj), styles: { halign: 'right', fontStyle: 'bold' } },
          ])
        })

        if (body.length === 0) {
          body.push(['', '', '', '', '', '', '', '', '', '', '', '', '', ''])
        }
        return body
      }

      const buildRekapBody = () => {
        const body: Array<Array<string> | Array<{ content: string; styles?: Record<string, unknown> }>> = []
        const rowsByYear = new Map<string, typeof preparedRekapRows>()
        preparedRekapRows.forEach((row) => {
          const items = rowsByYear.get(row.tahunTunggakan) ?? []
          items.push(row)
          rowsByYear.set(row.tahunTunggakan, items)
        })

        rowsByYear.forEach((items, year) => {
          const totals = items.reduce(
            (total, row) => ({
              fisik: total.fisik + row.fisik,
              dendaPkb: total.dendaPkb + row.dendaPkb,
              pokokPkb: total.pokokPkb + row.pokokPkb,
              pkb: total.pkb + row.pkb,
              swdkljj: total.swdkljj + row.swdkljj,
            }),
            { fisik: 0, dendaPkb: 0, pokokPkb: 0, pkb: 0, swdkljj: 0 },
          )
          body.push([
            { content: `Tahun ${year}`, styles: { fontStyle: 'bold' } },
            { content: formatNumberReport(totals.fisik), styles: { halign: 'center', fontStyle: 'bold' } },
            { content: formatNumberReport(totals.dendaPkb), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: formatNumberReport(totals.pokokPkb), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: formatNumberReport(totals.pkb), styles: { halign: 'right', fontStyle: 'bold' } },
            { content: formatNumberReport(totals.swdkljj), styles: { halign: 'right', fontStyle: 'bold' } },
          ])
          items.forEach((row) => {
            body.push([
              `${row.jenis} / Roda ${row.roda} / ${row.tnk}`,
              formatNumberReport(row.fisik),
              formatNumberReport(row.dendaPkb),
              formatNumberReport(row.pokokPkb),
              formatNumberReport(row.pkb),
              formatNumberReport(row.swdkljj),
            ])
          })
        })

        if (body.length === 0) {
          body.push(['', '', '', '', '', ''])
        }
        return body
      }

      const selectedKabKotaLabel =
        kabKotaOptions.find((item) => String(item.idkabkota ?? '') === selectedKabKotaId)?.nmkabkota ??
        'SEMUA WILAYAH'
      const tnkLabel = kodeKendaraan ? `${kodeKendaraan} - ${tnkLabels[kodeKendaraan]}` : 'Semua TNK'
      const jenisLaporan = `${jenisRoda || 'Semua roda'} / ${tnkLabel}`

      if (reportFormat === 'xlsx') {
        const excelRows = showRekap
          ? preparedRekapRows.map((row) => ({
              Tahun: row.tahunTunggakan,
              Kendaraan: row.jenis,
              TNK: row.tnk,
              Roda: row.roda,
              Fisik: row.fisik,
              'Denda PKB': row.dendaPkb,
              'Pokok PKB': row.pokokPkb,
              PKB: row.pkb,
              SWDKLLJ: row.swdkljj,
            }))
          : preparedRows.map((row) => ({
              No: row.no,
              'Nama / Alamat Pemilik': `${row.namaPemilik}\n${row.alamatPemilik}`,
              Merk: row.merk,
              Tahun: row.tahunBuat,
              'Pajak s/d': row.pajakSd,
              'STNK s/d': row.stnkSd,
              'No.Polisi': row.nopol,
              TNK: row.tnk,
              Roda: row.roda,
              'Tipe Kendaraan': row.tipeKendaraan || row.jenis,
              'Nomor Rangka / Mesin / Warna': row.rangkaMesinWarna,
              'No. Telp': row.telepon,
              'Pokok PKB': row.pokokPkb,
              'Denda PKB': row.dendaPkb,
              SWDKLLJ: row.swdkljj,
            }))
        const worksheet = XLSX.utils.json_to_sheet(excelRows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, showRekap ? 'Rekap Tunggakan' : 'Data Tunggakan')
        XLSX.writeFile(workbook, `DATA_TUNGGAKAN_${filter.periodeFile}.xlsx`)
        setDialog({
          title: 'Berhasil',
          message: `Laporan data tunggakan berhasil dibuat dalam ${formatElapsedTime(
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
      const tableColumnWidths = showRekap
        ? [180, 54, 88, 88, 88, 78]
        : [22, 104, 44, 30, 45, 45, 50, 38, 86, 110, 38, 56, 56, 44]
      const tableWidth = tableColumnWidths.reduce((sum, width) => sum + width, 0)
      const centeredMarginX = Math.max(24, (pageWidth - tableWidth) / 2)

      autoTable(doc, {
        startY: showRekap ? 78 : 70,
        head: showRekap
          ? [['Tahun /\nKendaraan / Roda / TNK', 'Fisik', 'Denda PKB', 'Pokok PKB', 'PKB', 'SWDKLLJ']]
          : [[
              'No.',
              'Nama / Alamat Pemilik',
              'Merk',
              'Tahun',
              'Pajak\ns/d',
              'STNK\ns/d',
              'No.Polisi',
              'TNK / Roda',
              'Tipe Kendaraan',
              'Nomor Rangka /\nMesin / Warna',
              'No.\nTelp',
              'Pokok\nPKB',
              'Denda\nPKB',
              'SWDKLLJ',
            ]],
        body: (showRekap ? buildRekapBody() : buildDetailBody()) as never[],
        styles: {
          font: 'helvetica',
          fontSize: showRekap ? 7.2 : 5.4,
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
          0: { cellWidth: tableColumnWidths[0], halign: showRekap ? 'left' : 'center' },
          1: { cellWidth: tableColumnWidths[1], halign: showRekap ? 'center' : 'left' },
          2: { cellWidth: tableColumnWidths[2], halign: showRekap ? 'right' : 'left' },
          3: { cellWidth: tableColumnWidths[3], halign: showRekap ? 'right' : 'center' },
          4: { cellWidth: tableColumnWidths[4], halign: showRekap ? 'right' : 'center' },
          5: { cellWidth: tableColumnWidths[5], halign: showRekap ? 'right' : 'center' },
          6: { cellWidth: tableColumnWidths[6], halign: 'center' },
          7: { cellWidth: tableColumnWidths[7], halign: 'center' },
          8: { cellWidth: tableColumnWidths[8] },
          9: { cellWidth: tableColumnWidths[9] },
          10: { cellWidth: tableColumnWidths[10], halign: 'center' },
          11: { cellWidth: tableColumnWidths[11], halign: 'right' },
          12: { cellWidth: tableColumnWidths[12], halign: 'right' },
          13: { cellWidth: tableColumnWidths[13], halign: 'right' },
        },
        margin: { left: centeredMarginX, right: centeredMarginX, top: showRekap ? 78 : 70, bottom: 24 },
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
          doc.text(`PEMERINTAH PROVINSI ${REGION_NAME.toUpperCase()}`, titleCenterX, 20, { align: 'center' })
          doc.text(showRekap ? 'DATA TUNGGAKAN PAJAK KENDARAAN' : `DATA TUNGGAKAN PAJAK KENDARAAN ${jenisLaporan.toUpperCase()}`, titleCenterX, 31, {
            align: 'center',
          })
          doc.text(`DI ${selectedKabKotaLabel.toUpperCase()}`, titleCenterX, 42, {
            align: 'center',
          })
          doc.text(`TUNGGAKAN S/D ${filter.periodeLabel.toUpperCase()}`, titleCenterX, 53, { align: 'center' })
          if (showRekap) {
            doc.text(`KENDARAAN ${jenisLaporan.toUpperCase()}`, titleCenterX, 64, { align: 'center' })
          }
        }

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text(`Hal. ${page} / ${totalPages}`, pageWidth - centeredMarginX, showRekap ? 72 : 64, { align: 'right' })
      }

      window.open(doc.output('bloburl'), '_blank')
      setDialog({
        title: 'Berhasil',
        message: `Laporan data tunggakan berhasil ditampilkan dalam ${formatElapsedTime(
          performance.now() - startedAt,
        )}.`,
        variant: 'success',
      })
    } catch (error) {
      setDialog({
        title: 'Gagal',
        message: error instanceof Error ? error.message : 'Gagal mengambil report untuk dicetak.',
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
        <SectionCard title="Data tunggakan" subtitle="Filter laporan dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>
          <table className="w-full table-fixed border-collapse">
            <tbody>
              <tr className={`border-b ${borderClass}`}>
                <th scope="row" className={labelClass}>
                  Laporan
                </th>
                <td className={cellClass}>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      aria-label="Laporan"
                      value={laporan}
                      readOnly
                      className={`${fieldClass} w-full max-w-md font-semibold`}
                    />
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={showRekap}
                        onChange={(event) => setShowRekap(event.target.checked)}
                        className="h-4 w-4 accent-blue-600 focus-visible:outline-blue-500"
                      />
                      Rekap
                    </label>
                  </div>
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
                  <WilayahInduk filter={filter} controlClass={`${fieldClass} w-full`} />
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
