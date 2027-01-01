import { useEffect, useState, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { useNavigate, useParams, useOutletContext } from "react-router-dom";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { SavingOverlay, AppDialog } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import {
  getSetoranDetail,
  getCetakData,
  type SetoranPajakDetail,
} from "../../../../Api/setoranpajak";
import {
  masterBendaharaApi,
  type MasterBendaharaRead,
} from "../../../../Api/masterbendahara";
import {
  masterPegawaiApi,
  type MasterPegawaiRead,
} from "../../../../Api/masterpegawai";
import { getStoredAuth } from "../../../../Api/appuser";
import { LOGO_MALUT_BASE64 } from "./logoBase64";

type CetakFormat = "sts" | "rekap" | "rinci";

type MengetahuiOption = {
  idbend: number;
  idpegawai: number;
  nama: string;
  jabatan?: string | null;
  nip?: string | null;
};

type DialogState = {
  title: string;
  message: string;
  variant: "info" | "success" | "warning" | "error";
} | null;

type CetakRekapItem = {
  kdrek?: string | null;
  kode?: string | null;
  rek?: string | null;
  kode_rekening?: string | null;
  jenis_pajak?: string | null;
  nmrek?: string | null;
  nama_pendapatan?: string | null;
  uraian?: string | null;
  keterangan?: string | null;
  jumlah?: number | string | null;
  nominal?: number | string | null;
  nilai?: number | string | null;
  total?: number | string | null;
};

type SetoranPajakCetakData = {
  nosts?: string | null;
  header?: string | null;
  nama_upt?: string | null;
  tglsetor?: string | null;
  total_nominal?: number | string | null;
  total_pkb?: number | string | null;
  total_bbn_kb?: number | string | null;
  terbilang?: string | null;
  jabatan?: string | null;
  user_signature_name?: string | null;
  user_signature_nip?: string | null;
  user_signature_pangkat?: string | null;
  user_signature_jabatan?: string | null;
  nama_bendahara?: string | null;
  nip_bendahara?: string | null;
  pangkat_bendahara?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  pokok_pkb?: number | string | null;
  denda_pkb?: number | string | null;
  pokok_bbnkb?: number | string | null;
  denda_bbnkb?: number | string | null;
  kode_rekening_pkb?: string | null;
  kode_rekening_bbnkb?: string | null;
  rekap?: CetakRekapItem[] | null;
  pkb_rekap_details?: CetakRekapItem[] | null;
  bbnkb_rekap_details?: CetakRekapItem[] | null;
  denda_pkb_rekap_details?: CetakRekapItem[] | null;
  denda_bbnkb_rekap_details?: CetakRekapItem[] | null;
  pkb_rinci_details?: CetakRinciItem[] | null;
  bbnkb_rinci_details?: CetakRinciItem[] | null;
};

type RekapPdfRow = { no: string; kode: string; jenis: string; jumlah: string };
type RinciPdfRow = { no: string; rekening: string; uraian: string; fisik: string; pokok: string; denda: string; jumlah: string };
type AutoTableDoc = jsPDF & { lastAutoTable?: { finalY?: number } };

type CetakRinciItem = {
  kode_rekening?: string | null;
  nama_pendapatan?: string | null;
  fisik?: number | string | null;
  pokok?: number | string | null;
  denda?: number | string | null;
  jumlah?: number | string | null;
};

const collectRekapRows = (data: SetoranPajakCetakData): RekapPdfRow[] => {
  const sources: Array<{ label?: string; items?: CetakRekapItem[] | null }> = [
    { label: "PKB", items: data.pkb_rekap_details },
    { label: "BBN-KB", items: data.bbnkb_rekap_details },
    { label: "Denda PKB", items: data.denda_pkb_rekap_details },
    { label: "Denda BBN-KB", items: data.denda_bbnkb_rekap_details },
  ];

  const toText = (value: unknown, fallback = "") => {
    if (value === null || value === undefined || value === "") return fallback;
    return String(value);
  };

  const toNumberText = (value: unknown) => {
    if (value === null || value === undefined || value === "") return "0";
    const parsed = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
    return Number.isFinite(parsed) ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(parsed) : "0";
  };

  const rows = sources.flatMap(({ label, items }) =>
    (Array.isArray(items) ? items : []).map((item) => ({
      no: "",
      kode: toText(item.kode_rekening || item.kdrek || item.kode || item.rek),
      jenis: toText(item.nama_pendapatan || item.jenis_pajak || item.nmrek || item.uraian || item.keterangan || label),
      jumlah: toNumberText(item.nilai ?? item.jumlah ?? item.nominal ?? item.total),
    })),
  );

  return rows.map((row, index) => ({ ...row, no: String(index + 1) }));
};

const collectRinciRows = (data: SetoranPajakCetakData): RinciPdfRow[] => {
  const sources: Array<{ items?: CetakRinciItem[] | null }> = [
    { items: data.pkb_rinci_details },
    { items: data.bbnkb_rinci_details },
  ];

  const rows = sources.flatMap(({ items }) =>
    (Array.isArray(items) ? items : []).map((item) => ({
      no: "",
      rekening: toDisplayText(item.kode_rekening),
      uraian: toDisplayText(item.nama_pendapatan),
      fisik: toDisplayText(item.fisik, "-"),
      pokok: formatRupiahCell(item.pokok),
      denda: formatRupiahCell(item.denda),
      jumlah: formatRupiahCell(item.jumlah),
    })),
  );

  return rows.map((row, index) => ({ ...row, no: String(index + 1) }));
};

const toDisplayText = (value: unknown, fallback = "") => {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
};

const formatRupiahCell = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "-";
  const parsed = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(parsed)) return "-";
  if (parsed === 0) return "-";
  return formatNumberId(parsed);
};

const formatDate = (dateString?: string | null) => {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return dateString;
  }
};

const formatIndonesianDate = (dateStr?: string | null) => {
  if (!dateStr) return "-";
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const months = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember",
    ];
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  } catch {
    return dateStr;
  }
};

const formatNumberId = (val: number | string | undefined | null) => {
  if (val === undefined || val === null || val === "") return "0";
  const num = typeof val === "number" ? val : Number(String(val).replace(/,/g, ""));
  if (Number.isNaN(num)) return "0";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(num);
};

export const FormCetakSetoranPajak = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const { idsts } = useParams<{ idsts: string }>();

  const [detail, setDetail] = useState<SetoranPajakDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);

  const [mengetahuiOptions, setMengetahuiOptions] = useState<MengetahuiOption[]>([]);
  const [selectedMengetahui, setSelectedMengetahui] = useState<MengetahuiOption | null>(null);
  const [showMengetahuiDropdown, setShowMengetahuiDropdown] = useState(false);
  const [mengetahuiSearch, setMengetahuiSearch] = useState("");
  const mengetahuiRef = useRef<HTMLDivElement>(null);

  const [cetakFormat, setCetakFormat] = useState<CetakFormat>("sts");
  const [outputFormat, setOutputFormat] = useState<string>("pdf");
  const [isAddAn, setIsAddAn] = useState<boolean>(false);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (mengetahuiRef.current && !mengetahuiRef.current.contains(e.target as Node)) {
        setShowMengetahuiDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Fetch detail setoran & mengetahui options
  useEffect(() => {
    const auth = getStoredAuth();
    if (!idsts || !auth) return;

    const fetchAll = async () => {
      try {
        setLoading(true);
        setError(null);

        const [detailData, bendaharaList] = await Promise.all([
          getSetoranDetail(Number(idsts)),
          masterBendaharaApi.list(auth),
        ]);

        setDetail(detailData);

        const bendWithPegawai = bendaharaList.filter(
          (b: MasterBendaharaRead) => b.idpegawai != null
        );

        const uniquePegawaiIds = [
          ...new Set(
            bendWithPegawai
              .map((b: MasterBendaharaRead) => b.idpegawai as number)
              .filter((id: number) => id != null)
          ),
        ];

        const pegawaiMap = new Map<number, MasterPegawaiRead>();
        const pegawaiResults = await Promise.allSettled(
          uniquePegawaiIds.map((idpegawai: number) =>
            masterPegawaiApi.getById(auth, idpegawai)
          )
        );

        pegawaiResults.forEach((result, idx) => {
          if (result.status === "fulfilled" && result.value) {
            pegawaiMap.set(uniquePegawaiIds[idx], result.value);
          }
        });

        const options = bendWithPegawai
          .map((b: MasterBendaharaRead): MengetahuiOption | null => {
            const idpeg = b.idpegawai as number;
            const pegawai = pegawaiMap.get(idpeg);
            if (!pegawai?.nama) return null;
            return {
              idbend: b.idbend,
              idpegawai: idpeg,
              nama: pegawai.nama as string,
              jabatan: (b.jabatan as string) || (pegawai.jabatan as string) || null,
              nip: (pegawai.nip as string) || null,
            };
          })
          .filter((o): o is MengetahuiOption => o !== null);

        setMengetahuiOptions(options);
        if (options.length > 0) {
          setSelectedMengetahui(options[0]);
        }
      } catch (err) {
        console.error("Error loading cetak data:", err);
        setError("Gagal memuat data. Silakan coba lagi.");
      } finally {
        setLoading(false);
      }
    };

    void fetchAll();
  }, [idsts]);

  const filteredMengetahui = mengetahuiOptions.filter((o) =>
    o.nama.toLowerCase().includes(mengetahuiSearch.toLowerCase())
  );

  const safeString = (value: unknown, fallback = "-") => {
    if (value === null || value === undefined || value === "") return fallback;
    return String(value);
  };

  const addLogo = (doc: jsPDF, x = 13, y = 6, height = 20) => {
    try {
      const logoRatio = 900 / 1024;
      doc.addImage(LOGO_MALUT_BASE64, "PNG", x, y, height * logoRatio, height);
    } catch (err) {
      console.warn("Failed to render logo in PDF", err);
    }
  };

  const addCommonHeader = (doc: jsPDF, title: string, subtitle?: string, formatLabel?: string) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 12;

    addLogo(doc);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("PEMERINTAH PROVINSI MALUKU UTARA", pageWidth / 2, 12, { align: "center" });
    doc.setFontSize(10);
    doc.text(title, pageWidth / 2, 18, { align: "center" });
    if (subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(subtitle, pageWidth / 2, 23, { align: "center" });
    }
    doc.setDrawColor(0);
    doc.setLineWidth(0.25);
    doc.line(marginX, 29, pageWidth - marginX, 29);

    if (formatLabel) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text(formatLabel, pageWidth / 2, 35, { align: "center" });
    }
  };

  const getTableFinalY = (doc: jsPDF, fallback = 90) =>
    (doc as AutoTableDoc).lastAutoTable?.finalY || fallback;

  const ensureSignatureSpace = (doc: jsPDF, desiredY: number, requiredHeight = 42) => {
    const pageHeight = doc.internal.pageSize.getHeight();
    const bottomMargin = 14;
    if (desiredY + requiredHeight <= pageHeight - bottomMargin) return desiredY;
    doc.addPage();
    return 42;
  };

  const formatNip = (nip?: string | null) => {
    const value = safeString(nip, "").replace(/^NIP\.?\s*/i, "");
    return value ? `NIP. ${value}` : "";
  };

  const drawCenteredUnderlinedText = (doc: jsPDF, text: string, x: number, y: number) => {
    if (!text) return;
    doc.text(text, x, y, { align: "center" });
    const width = doc.getTextWidth(text);
    doc.line(x - width / 2, y + 1, x + width / 2, y + 1);
  };

  const addRekapFooter = (doc: jsPDF, data: SetoranPajakCetakData, y: number) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 14;
    const tableWidth = pageWidth - marginX * 2;
    const jumlahPkb = Number(String(data.total_pkb ?? 0).replace(/,/g, "")) || 0;
    const jumlahBbnKb = Number(String(data.total_bbn_kb ?? 0).replace(/,/g, "")) || 0;
    const totalPkbBbnKb = jumlahPkb + jumlahBbnKb;

    let currentY = y;
    if (currentY + 82 > pageHeight - 12) {
      doc.addPage();
      addCommonHeader(doc, "Badan Pendapatan Daerah", safeString(data.nama_upt, ""), "REKAPITULASI PENERIMAAN");
      currentY = 43;
    }

    autoTable(doc, {
      startY: currentY,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: { top: 1.6, right: 2, bottom: 1.6, left: 2 },
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        textColor: [0, 0, 0],
        fontStyle: "bold",
        valign: "middle",
      },
      body: [
        ["Jumlah PKB", formatNumberId(data.total_pkb)],
        ["Jumlah BBN-KB", formatNumberId(data.total_bbn_kb)],
        ["Total Jumlah PKB + Jumlah BBN-KB", formatNumberId(totalPkbBbnKb)],
      ],
      columnStyles: {
        0: { halign: "center", cellWidth: tableWidth - 38 },
        1: { halign: "right", cellWidth: 38 },
      },
      margin: { left: marginX, right: marginX },
    });

    const afterSummaryY = getTableFinalY(doc, currentY + 18) + 7;
    const terbilangValue = safeString(data.terbilang, "-");
    const terbilangLabel = "Terbilang";
    const colonX = marginX + 15;
    const terbilangTextX = marginX + 24;
    const terbilangLines = doc.splitTextToSize(terbilangValue, pageWidth - terbilangTextX - marginX);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text(terbilangLabel, marginX, afterSummaryY);
    doc.text(":", colonX, afterSummaryY);
    doc.text(terbilangLines, terbilangTextX, afterSummaryY);

    const signatureY = afterSummaryY + 22 + Math.max(0, terbilangLines.length - 1) * 4;
    const leftX = 55;
    const rightX = pageWidth - 55;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const leftJabatan = `${isAddAn ? "a.n. " : ""}${safeString(data.user_signature_jabatan, "")}`.trim();

    doc.text("Mengetahui", leftX, signatureY, { align: "center" });
    doc.text(leftJabatan, leftX, signatureY + 5, { align: "center" });
    doc.text(safeString(formatIndonesianDate(data.tglsetor), ""), rightX, signatureY, { align: "center" });
    doc.text(safeString(data.jabatan, ""), rightX, signatureY + 5, { align: "center" });

    doc.setFont("helvetica", "bold");
    const leftName = safeString(data.user_signature_name, "").toUpperCase();
    const rightName = safeString(data.nama_bendahara, "").toUpperCase();
    drawCenteredUnderlinedText(doc, leftName, leftX, signatureY + 28);
    drawCenteredUnderlinedText(doc, rightName, rightX, signatureY + 28);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(safeString(data.user_signature_pangkat, ""), leftX, signatureY + 34, { align: "center" });
    doc.text(formatNip(data.user_signature_nip), leftX, signatureY + 39, { align: "center" });
    doc.text(safeString(data.pangkat_bendahara, ""), rightX, signatureY + 34, { align: "center" });
    doc.text(formatNip(data.nip_bendahara), rightX, signatureY + 39, { align: "center" });
  };

 const addSignatureBlockSts = (
  doc: jsPDF,
  leftJabatan: string,
  leftName: string,
  leftNip: string,
  rightName: string,
  rightNip: string,
  y = 190
) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const isLandscape = pageWidth > 220;
  const leftX = isLandscape ? 35 : 14;
  const rightX = isLandscape ? pageWidth - 112 : 75;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);

  // Label Jabatan Kiri (misal: "a.n. Bendahara Penerima")
  doc.text(leftJabatan, leftX, y);

  // Nama Pejabat Kiri
  const leftNameText = safeString(leftName, "").toUpperCase();
  doc.text(leftNameText, leftX, y + 35);
  if (leftNameText) {
    const leftWidth = doc.getTextWidth(leftNameText);
    doc.line(leftX, y + 36, leftX + leftWidth, y + 36); // Underline nama
  }

  // NIP Pejabat Kiri
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  const formattedLeftNip = leftNip ? `NIP. ${leftNip.replace(/^NIP\.?\s*/i, "")}` : "";
  doc.text(formattedLeftNip, leftX, y + 41);

  // Nama Bendahara Kanan
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  const rightNameText = safeString(rightName, "").toUpperCase();
  doc.text(rightNameText, rightX, y + 35);
  if (rightNameText) {
    const rightWidth = doc.getTextWidth(rightNameText);
    doc.line(rightX, y + 36, rightX + rightWidth, y + 36); // Underline nama
  }

  // NIP Bendahara Kanan
  doc.setFontSize(9.5);
  const formattedRightNip = rightNip ? `NIP. ${rightNip.replace(/^NIP\.?\s*/i, "")}` : "";
  doc.text(formattedRightNip, rightX, y + 41);
};

const generateStsPdf = (data: SetoranPajakCetakData) => {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // 1. Nomor STS (Paling Atas Tengah)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(safeString(data.nosts), 105, 25, { align: "center" });

  // 2. Judul Instansi
  doc.setFontSize(11);
  doc.text("PEMERINTAH PROVINSI MALUKU UTARA", 105, 38, { align: "center" });

  // 3. Nominal Utama (Besar & Tebal)
  doc.setFontSize(12);
  doc.text(formatNumberId(data.total_nominal), 105, 50, { align: "center" });

  // 4. Terbilang (Cetak Miring / Italic)
  doc.setFont("helvetica", "bolditalic");
  doc.setFontSize(10);
  doc.text(safeString(data.terbilang), 105, 62, { align: "center" });

  // 5. Section Rincian Penerimaan (Diatur Rata Kiri dengan Indentasi)
  const labelX = 60;
  const colonX = 95;
  const rpX = 102;
  const valueX = 138;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);

  // Row Tanggal
  doc.text("Penerimaan Tanggal", labelX, 76);
  doc.text(":", colonX, 76);
  doc.text(safeString(formatIndonesianDate(data.tglsetor)), rpX, 76);

  // Row Penerimaan PKB
  doc.text("Penerimaan PKB", labelX, 83);
  doc.text("Rp.", rpX, 83);
  doc.text(formatNumberId(data.total_pkb), valueX, 83, { align: "right" });

  // Row Penerimaan BBN-KB
  doc.text("Penerimaan BBN-KB", labelX, 90);
  doc.text("Rp.", rpX, 90);
  doc.text(formatNumberId(data.total_bbn_kb), valueX, 90, { align: "right" });

  // 6. Blok Tanda Tangan
  const leftJabatanText = isAddAn
    ? `a.n. ${safeString(data.jabatan || selectedMengetahui?.jabatan, "Bendahara Penerima")}`
    : safeString(data.jabatan || selectedMengetahui?.jabatan, "Bendahara Penerima");

  addSignatureBlockSts(
    doc,
    leftJabatanText,
    safeString(data.user_signature_name),
    safeString(data.user_signature_nip, ""),
    safeString(data.nama_bendahara),
    safeString(data.nip_bendahara, ""),
    135 // posisi Y
  );

  return doc;
};

  const generateRekapPdf = (data: SetoranPajakCetakData) => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    addCommonHeader(doc, "Badan Pendapatan Daerah", safeString(data.nama_upt, ""), "REKAPITULASI PENERIMAAN");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Nomor STS : ${safeString(data.nosts)}`, 14, 43);
    doc.text(`Tanggal   : ${safeString(formatIndonesianDate(data.tglsetor))}`, 14, 49);

    const body = collectRekapRows(data);

    autoTable(doc, {
      startY: 56,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8.5,
        cellPadding: { top: 2, right: 1.8, bottom: 2, left: 1.8 },
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        valign: "middle",
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: "bold",
        halign: "center",
      },
      bodyStyles: {
        textColor: [0, 0, 0],
      },
      margin: { left: 14, right: 14, top: 42 },
      showHead: "everyPage",
      columns: [
        { header: "NO", dataKey: "no" },
        { header: "KODE REK", dataKey: "kode" },
        { header: "JENIS PAJAK", dataKey: "jenis" },
        { header: "JUMLAH", dataKey: "jumlah" },
      ],
      body: body.length > 0 ? body : [
        { no: "", kode: "", jenis: "Tidak ada data", jumlah: "" },
      ],
      columnStyles: {
        no: { halign: "center", cellWidth: 12 },
        kode: { halign: "center", cellWidth: 32 },
        jenis: { cellWidth: pageWidth - 14 - 14 - 12 - 32 - 30 },
        jumlah: { halign: "right", cellWidth: 30 },
      },
      willDrawPage: () => {
        if (doc.getCurrentPageInfo().pageNumber > 1) {
          addCommonHeader(doc, "Badan Pendapatan Daerah", safeString(data.nama_upt, ""), "REKAPITULASI PENERIMAAN");
        }
      },
    });

    addRekapFooter(doc, data, getTableFinalY(doc) + 4);

    return doc;
  };

  const generateRinciPdf = (data: SetoranPajakCetakData) => {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    addCommonHeader(doc, "Badan Pendapatan Daerah", safeString(data.header, ""), "RINCI");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(`Nomor STS : ${safeString(data.nosts)}`, 14, 43);
    doc.text(`Tanggal   : ${safeString(formatIndonesianDate(data.tglsetor))}`, 14, 49);
    doc.text(`Bank      : ${safeString(data.bank_name, "-")}`, 150, 43);
    doc.text(`No. Rek   : ${safeString(data.bank_account_number, "-")}`, 150, 49);

    const terbilangLines = doc.splitTextToSize(`Terbilang : ${safeString(data.terbilang)}`, pageWidth - 28);
    doc.text(terbilangLines, 14, 56);
    const tableStartY = 60 + terbilangLines.length * 4;

    const body = collectRinciRows(data);

    autoTable(doc, {
      startY: tableStartY,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 7.8,
        cellPadding: { top: 1.8, right: 1.5, bottom: 1.8, left: 1.5 },
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        valign: "middle",
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: "bold",
        halign: "center",
      },
      margin: { left: 10, right: 10, top: 42 },
      showHead: "everyPage",
      columns: [
        { header: "NO", dataKey: "no" },
        { header: "REKENING", dataKey: "rekening" },
        { header: "URAIAN RINCIAN OBYEK", dataKey: "uraian" },
        { header: "FISIK", dataKey: "fisik" },
        { header: "POKOK", dataKey: "pokok" },
        { header: "DENDA", dataKey: "denda" },
        { header: "JUMLAH", dataKey: "jumlah" },
      ],
      body: body.length > 0 ? body : [
        { no: "", rekening: "", uraian: "Tidak ada data", fisik: "", pokok: "", denda: "", jumlah: "" },
      ],
      columnStyles: {
        no: { halign: "center", cellWidth: 10 },
        rekening: { cellWidth: 38 },
        uraian: { cellWidth: pageWidth - 20 - 10 - 38 - 18 - 36 - 36 - 36 },
        fisik: { halign: "center", cellWidth: 15 },
        pokok: { halign: "right", cellWidth: 36 },
        denda: { halign: "right", cellWidth: 36 },
        jumlah: { halign: "right", cellWidth: 36 },
      },
      willDrawPage: () => {
        if (doc.getCurrentPageInfo().pageNumber > 1) {
          addCommonHeader(doc, "Badan Pendapatan Daerah", safeString(data.header, ""), "RINCI");
        }
      },
    });

    const finalY = getTableFinalY(doc);
    const totalPkb = formatNumberId(data.total_pkb ?? data.pokok_pkb);
    const totalBbn = formatNumberId(data.total_bbn_kb ?? data.pokok_bbnkb);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(`TOTAL PKB    : Rp ${totalPkb}`, 14, finalY + 8);
    doc.text(`TOTAL BBN-KB : Rp ${totalBbn}`, 14, finalY + 14);
    doc.text(`TOTAL        : Rp ${formatNumberId(data.total_nominal)}`, 14, finalY + 20);

    const signatureY = ensureSignatureSpace(doc, finalY + 32);
    addSignatureBlockSts(
      doc,
      `a.n. ${safeString(data.jabatan || data.user_signature_jabatan || selectedMengetahui?.jabatan, "Bendahara Penerima")}`,
      safeString(data.user_signature_name),
      safeString(data.user_signature_nip, ""),
      safeString(data.nama_bendahara),
      safeString(data.nip_bendahara, ""),
      signatureY,
    );

    return doc;
  };

  const handleCetak = async () => {
    if (!selectedMengetahui) {
      setDialog({
        title: "Perhatian",
        message: "Silakan pilih nama Mengetahui terlebih dahulu.",
        variant: "warning",
      });
      return;
    }

    const popup = window.open("", "_blank");

    try {
      setPrinting(true);
      const res = await getCetakData(Number(idsts), {
        format: cetakFormat,
        user_signature_name: selectedMengetahui.nama,
        user_signature_nip: selectedMengetahui.nip || "",
        is_add_an: isAddAn,
        user_signature_id: selectedMengetahui.idpegawai,
      });

      const cetakData = res?.data ?? res;
      const doc = cetakFormat === "rekap" ? generateRekapPdf(cetakData) : cetakFormat === "rinci" ? generateRinciPdf(cetakData) : generateStsPdf(cetakData);
      const blobUrl = doc.output("bloburl");

      if (popup) popup.location.href = String(blobUrl);
      else window.open(String(blobUrl), "_blank");
    } catch (err) {
      if (popup) popup.close();
      console.error("Error cetak:", err);
      setDialog({
        title: "Gagal",
        message: "Terjadi kesalahan saat memproses cetak. Silakan coba lagi.",
        variant: "error",
      });
    } finally {
      setPrinting(false);
    }
  };

  if (loading) {
    return (
      <div
        className={`rounded-lg border p-8 text-center ${
          isDarkMode ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"
        }`}
      >
        <span className="text-sm text-gray-500">Memuat data...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
        {error}
      </div>
    );
  }


  return (
    <div className="w-full max-w-6xl mx-auto space-y-3 p-2">
      <SavingOverlay open={printing} isDarkMode={isDarkMode} label="Memproses cetak..." />

      {dialog && (
        <AppDialog
          open={dialog !== null}
          isDarkMode={isDarkMode}
          title={dialog.title}
          message={dialog.message}
          variant={dialog.variant}
          onConfirm={() => setDialog(null)}
          onClose={() => setDialog(null)}
        />
      )}

      {/* Main Form Table Card matching reference image */}
      <div
        className={`rounded-md border shadow-xs overflow-visible text-xs ${
          isDarkMode
            ? "bg-slate-800 border-slate-700 text-white"
            : "bg-white border-gray-300 text-gray-900"
        }`}
      >
        {/* Banner Header */}
        <div
          className={`py-1.5 px-4 text-center font-bold text-sm tracking-wide border-b ${
            isDarkMode
              ? "bg-blue-900/80 border-slate-700 text-blue-100"
              : "bg-[#b0d0ff] border-gray-300 text-gray-900"
          }`}
        >
          Cetak STS
        </div>

        {/* Table Controls */}
        <div className="p-1">
          <table className="w-full border-collapse">
            <tbody>
              {/* Row 1: Nomor STS & UPTD Penyetor */}
              <tr className={`border-b ${isDarkMode ? "border-slate-700" : "border-gray-200"}`}>
                <td className="w-32 py-1.5 px-3 font-bold whitespace-nowrap align-middle">
                  Nomor STS
                </td>
                <td className="py-1.5 px-2 align-middle">
                  <input
                    type="text"
                    value={detail?.nosts || ""}
                    disabled
                    readOnly
                    className={`w-full max-w-md px-2 py-1 font-bold rounded border text-xs cursor-not-allowed ${
                      isDarkMode
                        ? "bg-slate-900/50 border-slate-600 text-slate-200"
                        : "bg-gray-50 border-gray-300 text-gray-900"
                    }`}
                  />
                </td>
                <td className="w-32 py-1.5 px-3 whitespace-nowrap align-middle">
                  UPTD Penyetor
                </td>
                <td className="py-1.5 px-2 align-middle">
                  <select
                    disabled
                    value={detail?.uptd_penyetor || ""}
                    className={`w-full px-2 py-1 rounded border text-xs cursor-not-allowed ${
                      isDarkMode
                        ? "bg-slate-900/50 border-slate-600 text-slate-200"
                        : "bg-gray-50 border-gray-300 text-gray-900"
                    }`}
                  >
                    <option value={detail?.uptd_penyetor || ""}>
                      - {detail?.uptd_penyetor || "-"}
                    </option>
                  </select>
                </td>
              </tr>

              {/* Row 2: Keterangan & Bendahara */}
              <tr className={`border-b ${isDarkMode ? "border-slate-700" : "border-gray-200"}`}>
                <td className="w-32 py-1.5 px-3 whitespace-nowrap align-middle">
                  Keterangan
                </td>
                <td className="py-1.5 px-2 align-middle">
                  <input
                    type="text"
                    value={detail?.keterangan || ""}
                    disabled
                    readOnly
                    className={`w-full max-w-md px-2 py-1 rounded border text-xs cursor-not-allowed ${
                      isDarkMode
                        ? "bg-slate-900/50 border-slate-600 text-slate-200"
                        : "bg-gray-50 border-gray-300 text-gray-900"
                    }`}
                  />
                </td>
                <td className="w-32 py-1.5 px-3 whitespace-nowrap align-middle">
                  Bendahara
                </td>
                <td className="py-1.5 px-2 align-middle">
                  <select
                    disabled
                    value={detail?.penyetor || ""}
                    className={`w-full px-2 py-1 rounded border text-xs cursor-not-allowed uppercase ${
                      isDarkMode
                        ? "bg-slate-900/50 border-slate-600 text-slate-200"
                        : "bg-gray-50 border-gray-300 text-gray-900"
                    }`}
                  >
                    <option value={detail?.penyetor || ""}>
                      {detail?.penyetor || "-"}
                    </option>
                  </select>
                </td>
              </tr>


              {/* Row 3: Tanggal STS */}
              <tr className={`border-b ${isDarkMode ? "border-slate-700" : "border-gray-200"}`}>
                <td className="w-32 py-1.5 px-3 whitespace-nowrap align-middle">
                  Tanggal STS
                </td>
                <td className="py-1.5 px-2 align-middle">
                  <input
                    type="text"
                    value={formatDate(detail?.tglsts)}
                    disabled
                    readOnly
                    className={`w-36 px-2 py-1 rounded border text-xs cursor-not-allowed ${
                      isDarkMode
                        ? "bg-slate-900/50 border-slate-600 text-slate-200"
                        : "bg-gray-50 border-gray-300 text-gray-900"
                    }`}
                  />
                </td>
                <td className="w-32 py-1.5 px-3 whitespace-nowrap align-middle"></td>
                <td className="py-1.5 px-2 align-middle"></td>
              </tr>
              {/* Row 4: Mengetahui & Pilihan Cetak Format */}
              <tr>
                <td className="w-32 py-1.5 px-3 whitespace-nowrap align-middle">
                  Mengetahui
                </td>
                <td className="py-1.5 px-2 align-middle">
                  <div className="flex items-center gap-2">
                    <div ref={mengetahuiRef} className="relative w-64">
                      <button
                        type="button"
                        onClick={() => setShowMengetahuiDropdown(!showMengetahuiDropdown)}
                        className={`w-full px-2.5 py-1 rounded border text-xs flex items-center justify-between font-semibold ${
                          isDarkMode
                            ? "bg-slate-700 border-slate-600 text-white hover:bg-slate-650"
                            : "bg-white border-gray-300 text-gray-900 hover:bg-gray-50"
                        }`}
                      >
                        <span className="truncate">
                          {selectedMengetahui ? selectedMengetahui.nama : "Pilih Mengetahui..."}
                        </span>
                        <ChevronDown size={14} className="ml-1 opacity-60 flex-shrink-0" />
                      </button>

                      {showMengetahuiDropdown && (
                        <div
                          className={`absolute left-0 top-full mt-1 w-80 rounded-md border shadow-xl z-50 overflow-hidden ${
                            isDarkMode
                              ? "bg-slate-800 border-slate-700 text-white"
                              : "bg-white border-gray-300 text-gray-900"
                          }`}
                        >
                          <div className="p-1.5 border-b border-gray-200 dark:border-slate-700">
                            <input
                              type="text"
                              placeholder="Cari nama pegawai..."
                              value={mengetahuiSearch}
                              onChange={(e) => setMengetahuiSearch(e.target.value)}
                              autoFocus
                              className={`w-full px-2.5 py-1 rounded border text-xs outline-none ${
                                isDarkMode
                                  ? "bg-slate-900 border-slate-600 text-white"
                                  : "bg-gray-50 border-gray-300 text-gray-900"
                              }`}
                            />
                          </div>
                          <div className="max-h-48 overflow-y-auto divide-y divide-gray-100 dark:divide-slate-700">
                            {filteredMengetahui.length === 0 ? (
                              <div className="px-3 py-2 text-xs text-gray-400 text-center">
                                tidak ada data
                              </div>
                            ) : (
                              filteredMengetahui.map((opt) => (
                                <button
                                  key={opt.idbend}
                                  type="button"
                                  onClick={() => {
                                    setSelectedMengetahui(opt);
                                    setShowMengetahuiDropdown(false);
                                  }}
                                  className={`w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors ${
                                    selectedMengetahui?.idbend === opt.idbend
                                      ? "bg-blue-500 text-white"
                                      : ""
                                  }`}
                                >
                                  <div className="font-semibold text-xs">{opt.nama}</div>
                                  {opt.nip && (
                                    <div className="text-[10px] opacity-75">NIP: {opt.nip}</div>
                                  )}
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <select
                      value={isAddAn ? "true" : "false"}
                      onChange={(e) => setIsAddAn(e.target.value === "true")}
                      className={`px-2.5 py-1 rounded border text-xs font-semibold ${
                        isDarkMode
                          ? "bg-slate-700 border-slate-600 text-white"
                          : "bg-white border-gray-300 text-gray-900"
                      }`}
                    >
                      <option value="false">-</option>
                      <option value="true">a.n.</option>
                    </select>
                  </div>
                </td>
                <td className="w-32 py-1.5 px-3 whitespace-nowrap align-middle"></td>
                <td className="py-1.5 px-2 align-middle">
                  <select
                    value={cetakFormat}
                    onChange={(e) => setCetakFormat(e.target.value as CetakFormat)}
                    className={`w-32 px-2.5 py-1 rounded border text-xs font-bold ${
                      isDarkMode
                        ? "bg-slate-700 border-slate-600 text-white"
                        : "bg-white border-gray-300 text-gray-900"
                    }`}
                  >
                    <option value="sts">STS</option>
                    <option value="rekap">Rekap</option>
                    <option value="rinci">Rinci</option>
                  </select>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer Controls matching reference image */}
      <div className="flex items-center justify-end gap-2 pt-1">
        <select
          value={outputFormat}
          onChange={(e) => setOutputFormat(e.target.value)}
          className={`h-7 px-2 rounded border text-xs ${
            isDarkMode
              ? "bg-slate-800 border-slate-600 text-slate-200"
              : "bg-white border-gray-300 text-gray-800 shadow-xs"
          }`}
        >
          <option value="pdf">pdf</option>
        </select>

        <button
          type="button"
          onClick={handleCetak}
          disabled={printing || !selectedMengetahui}
          className={`h-7 px-4 rounded border text-xs font-bold shadow-xs active:translate-y-0.5 transition-all disabled:opacity-50 ${
            isDarkMode
              ? "bg-slate-700 hover:bg-slate-600 border-slate-500 text-white"
              : "bg-gradient-to-b from-gray-50 to-gray-200 hover:from-gray-100 hover:to-gray-300 border-gray-400 text-gray-800"
          }`}
        >
          CETAK DATA
        </button>

        <button
          type="button"
          onClick={() => navigate("/setoran/setoran-pajak")}
          className={`h-7 px-4 rounded border text-xs font-bold shadow-xs active:translate-y-0.5 transition-all ${
            isDarkMode
              ? "bg-slate-700 hover:bg-slate-600 border-slate-500 text-slate-200"
              : "bg-gradient-to-b from-gray-50 to-gray-200 hover:from-gray-100 hover:to-gray-300 border-gray-400 text-gray-800"
          }`}
        >
          KELUAR
        </button>
      </div>
    </div>
  );
};
