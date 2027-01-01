import { useEffect, useState, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { useLocation, useNavigate, useParams, useOutletContext } from "react-router-dom";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { SavingOverlay, AppDialog, SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import {
  getSetoranDetail,
  getCetakData,
  getPegawaiList,
  type SetoranPajakDetail,
} from "../../../../Api/setoranpajak";
import { getStoredAuth } from "../../../../Api/appuser";
import { LOGO_MALUT_BASE64 } from "./logoBase64";
import { REGION_NAME } from "../../../../shared/config/env";
import type { OfficeCell, OfficeReport, OfficeRow } from "./exportSetoranPajak";

type CetakFormat = "sts" | "rekap" | "rinci";
type OutputFormat = "pdf" | "xlsx" | "docx";

type MengetahuiOption = {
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
  const location = useLocation();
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
  const mengetahuiMenuRef = useRef<HTMLDivElement>(null);
  const [mengetahuiMenuStyle, setMengetahuiMenuStyle] = useState<CSSProperties>({});

  const [cetakFormat, setCetakFormat] = useState<CetakFormat>("sts");
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("pdf");
  const [isAddAn, setIsAddAn] = useState<boolean>(false);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        mengetahuiRef.current &&
        !mengetahuiRef.current.contains(target) &&
        !mengetahuiMenuRef.current?.contains(target)
      ) {
        setShowMengetahuiDropdown(false);
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowMengetahuiDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  }, []);

  const toggleMengetahuiDropdown = () => {
    if (showMengetahuiDropdown) {
      setShowMengetahuiDropdown(false);
      return;
    }
    const anchor = mengetahuiRef.current?.getBoundingClientRect();
    if (anchor) {
      const menuHeight = Math.min(280, window.innerHeight - 32);
      const openAbove = window.innerHeight - anchor.bottom < menuHeight + 16 && anchor.top > menuHeight;
      setMengetahuiMenuStyle({
        position: "fixed",
        left: Math.max(12, Math.min(anchor.left, window.innerWidth - Math.max(anchor.width, 320) - 12)),
        width: Math.max(anchor.width, 320),
        ...(openAbove ? { bottom: window.innerHeight - anchor.top + 6 } : { top: anchor.bottom + 6 }),
        maxHeight: menuHeight,
      });
    }
    setShowMengetahuiDropdown(true);
  };

  useEffect(() => {
    if (!showMengetahuiDropdown) return;
    const reposition = () => {
      const anchor = mengetahuiRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const menuHeight = Math.min(280, window.innerHeight - 32);
      const openAbove = window.innerHeight - anchor.bottom < menuHeight + 16 && anchor.top > menuHeight;
      setMengetahuiMenuStyle({
        position: "fixed",
        left: Math.max(12, Math.min(anchor.left, window.innerWidth - Math.max(anchor.width, 320) - 12)),
        width: Math.max(anchor.width, 320),
        ...(openAbove ? { bottom: window.innerHeight - anchor.top + 6 } : { top: anchor.bottom + 6 }),
        maxHeight: menuHeight,
      });
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [showMengetahuiDropdown]);

  // Fetch detail setoran & mengetahui options
  useEffect(() => {
    const auth = getStoredAuth();
    if (!idsts || !auth) return;

    const fetchAll = async () => {
      try {
        setLoading(true);
        setError(null);

        const detailData = await getSetoranDetail(Number(idsts));
        setDetail(detailData);
        setSelectedMengetahui(null);
        const { data } = await getPegawaiList({ idupt: detailData.idupt });
        setMengetahuiOptions(data.flatMap((employee) =>
          employee.nama ? [{ ...employee, nama: employee.nama }] : []
        ));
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
  const borderClass = isDarkMode ? "border-slate-700" : "border-gray-200";
  const cellClass = `border-b px-4 py-2.5 text-left align-middle ${borderClass}`;
  const labelClass = `${cellClass} w-[15%] text-xs font-semibold ${isDarkMode ? "bg-slate-900/30 text-gray-400" : "bg-gray-50 text-gray-500"}`;
  const fieldClass = isDarkMode
    ? "w-full p-2 rounded border border-slate-700 bg-slate-900 text-white focus:ring-2 focus:ring-blue-500 outline-none"
    : "w-full p-2 rounded border border-gray-300 bg-white text-black focus:ring-2 focus:ring-blue-500 outline-none";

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
    doc.text(`PEMERINTAH PROVINSI ${REGION_NAME}`, pageWidth / 2, 12, { align: "center" });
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

  const addRinciFooter = (doc: jsPDF, data: SetoranPajakCetakData, y: number) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 10;
    const detailColumnWidths = {
      rekening: 48,
      uraian: pageWidth - 20 - 48 - 18 - 36 - 36 - 36,
      fisik: 18,
      pokok: 36,
      denda: 36,
      jumlah: 36,
    };

    const pokokPkb = Number(String(data.pokok_pkb ?? 0).replace(/,/g, "")) || 0;
    const dendaPkb = Number(String(data.denda_pkb ?? 0).replace(/,/g, "")) || 0;
    const pokokBbnKb = Number(String(data.pokok_bbnkb ?? 0).replace(/,/g, "")) || 0;
    const dendaBbnKb = Number(String(data.denda_bbnkb ?? 0).replace(/,/g, "")) || 0;
    const totalPokok = pokokPkb + pokokBbnKb;
    const totalDenda = dendaPkb + dendaBbnKb;

    let currentY = y;
    if (currentY + 62 > pageHeight - 10) {
      doc.addPage();
      addCommonHeader(doc, "Badan Pendapatan Daerah", safeString(data.header, ""), "RINCI");
      currentY = 43;
    }

    autoTable(doc, {
      startY: currentY,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 7.8,
        cellPadding: { top: 1.8, right: 1.5, bottom: 1.8, left: 1.5 },
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        textColor: [0, 0, 0],
        fontStyle: "bold",
        valign: "middle",
      },
      body: [
        [
          { content: "Jumlah PKB", colSpan: 2, styles: { halign: "center" } },
          { content: "-", styles: { halign: "center" } },
          { content: formatNumberId(data.pokok_pkb), styles: { halign: "right" } },
          { content: formatNumberId(data.denda_pkb), styles: { halign: "right" } },
          { content: formatNumberId(data.total_pkb), styles: { halign: "right" } },
        ],
        [
          { content: "Jumlah BBN-KB", colSpan: 2, styles: { halign: "center" } },
          { content: "-", styles: { halign: "center" } },
          { content: formatNumberId(data.pokok_bbnkb), styles: { halign: "right" } },
          { content: formatNumberId(data.denda_bbnkb), styles: { halign: "right" } },
          { content: formatNumberId(data.total_bbn_kb), styles: { halign: "right" } },
        ],
        [
          { content: "JUMLAH TOTAL", colSpan: 3, styles: { halign: "center" } },
          { content: formatNumberId(totalPokok), styles: { halign: "right" } },
          { content: formatNumberId(totalDenda), styles: { halign: "right" } },
          { content: formatNumberId(data.total_nominal), styles: { halign: "right" } },
        ],
      ],
      columnStyles: {
        0: { cellWidth: detailColumnWidths.rekening },
        1: { cellWidth: detailColumnWidths.uraian },
        2: { cellWidth: detailColumnWidths.fisik },
        3: { cellWidth: detailColumnWidths.pokok },
        4: { cellWidth: detailColumnWidths.denda },
        5: { cellWidth: detailColumnWidths.jumlah },
      },
      margin: { left: marginX, right: marginX },
    });

    const signatureY = getTableFinalY(doc, currentY + 18) + 10;
    const leftX = 78;
    const rightX = pageWidth - 78;
    const leftJabatan = `${isAddAn ? "a.n. " : ""}${safeString(data.user_signature_jabatan, "")}`.trim();

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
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
  doc.text(`PEMERINTAH PROVINSI ${REGION_NAME}`, 105, 38, { align: "center" });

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
    ? `a.n. ${safeString(data.user_signature_jabatan, "")}`
    : safeString(data.user_signature_jabatan, "");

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
    addCommonHeader(doc, "Badan Pendapatan Daerah", safeString(data.nama_upt, ""), "RINCI");

    const leftLabelX = 10;
    const leftColonX = 36;
    const leftValueX = 42;
    const rightLabelX = 198;
    const rightColonX = 232;
    const rightValueX = 238;
    const drawInfoRow = (label: string, value: string, x: number, colonX: number, valueX: number, y: number) => {
      doc.text(label, x, y);
      doc.text(":", colonX, y);
      doc.text(value, valueX, y);
    };

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    drawInfoRow("STS Nomor", safeString(data.nosts), leftLabelX, leftColonX, leftValueX, 43);
    drawInfoRow("Tanggal", safeString(formatIndonesianDate(data.tglsetor)), leftLabelX, leftColonX, leftValueX, 49);
    drawInfoRow("Jmlh Total", `Rp. ${formatNumberId(data.total_nominal)}`, leftLabelX, leftColonX, leftValueX, 55);
    drawInfoRow("Bank", safeString(data.bank_name, "-"), rightLabelX, rightColonX, rightValueX, 43);
    drawInfoRow("Rekening", safeString(data.bank_account_number, "-"), rightLabelX, rightColonX, rightValueX, 49);

    const terbilangLines = doc.splitTextToSize(safeString(data.terbilang), 145);
    drawInfoRow("Terbilang", terbilangLines[0] || "-", leftLabelX, leftColonX, leftValueX, 61);
    terbilangLines.slice(1).forEach((line: string, index: number) => {
      doc.text(line, leftValueX, 67 + index * 4);
    });

    const summaryStartY = 76 + Math.max(0, terbilangLines.length - 1) * 4;
    drawInfoRow("P K B", `Rp. ${formatNumberId(data.total_pkb)}`, leftLabelX, leftColonX, leftValueX, summaryStartY);
    drawInfoRow("BBN - KB", `Rp. ${formatNumberId(data.total_bbn_kb)}`, leftLabelX, leftColonX, leftValueX, summaryStartY + 7);
    const tableStartY = summaryStartY + 12;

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
        fisik: { halign: "center", cellWidth: 18 },
        pokok: { halign: "right", cellWidth: 36 },
        denda: { halign: "right", cellWidth: 36 },
        jumlah: { halign: "right", cellWidth: 36 },
      },
      willDrawPage: () => {
        if (doc.getCurrentPageInfo().pageNumber > 1) {
          addCommonHeader(doc, "Badan Pendapatan Daerah", safeString(data.nama_upt, ""), "RINCI");
        }
      },
    });

    addRinciFooter(doc, data, getTableFinalY(doc) + 1);

    return doc;
  };

  const generateOfficeReport = (data: SetoranPajakCetakData): OfficeReport => {
    const landscape = cetakFormat === "rinci";
    // Use the same column proportions, values and signature choices as the PDF.
    const widths = cetakFormat === "sts" ? [45, 40, 50, 55]
      : landscape ? [10, 38, 83, 18, 36, 36, 36] : [12, 32, 116, 30];
    const count = widths.length;
    const rows: OfficeRow[] = [];
    const cell = (value: string | number, span = 1, align: OfficeCell["align"] = "left"): OfficeCell => ({ value, span, align });
    const full = (value: string | number, height = 7, bold = false, align: OfficeCell["align"] = "left") => {
      rows.push({ cells: [cell(value, count, align)], height, bold });
    };
    const amount = (value: unknown) => Number(String(value ?? 0).replace(/,/g, "")) || 0;
    const money = (value: string) => value === "-" ? "-" : Number(value.replace(/\./g, "").replace(",", "."));
    const signatures = (sts = false) => {
      const leftSpan = landscape ? 3 : 2;
      const pair = (left: string, right: string, height = 6, bold = false, underline = false) => {
        rows.push({ height, bold, cells: [
          { ...cell(left, leftSpan, sts ? "left" : "center"), underline },
          { ...cell(right, count - leftSpan, sts ? "left" : "center"), underline },
        ] });
      };
      if (sts) {
        pair(`${isAddAn ? "a.n. " : ""}${safeString(data.user_signature_jabatan, "")}`, "", 7, true);
      } else {
        pair("Mengetahui", formatIndonesianDate(data.tglsetor));
        pair(`${isAddAn ? "a.n. " : ""}${safeString(data.user_signature_jabatan, "")}`.trim(), safeString(data.jabatan, ""));
      }
      full("", sts ? 28 : 18);
      pair(safeString(data.user_signature_name, sts ? "-" : "").toUpperCase(), safeString(data.nama_bendahara, sts ? "-" : "").toUpperCase(), 6, true, true);
      if (!sts) pair(safeString(data.user_signature_pangkat, ""), safeString(data.pangkat_bendahara, ""));
      pair(formatNip(data.user_signature_nip), formatNip(data.nip_bendahara), 6, sts);
    };

    if (cetakFormat === "sts") {
      full("", 18);
      full(safeString(data.nosts), 13, true, "center");
      full(`PEMERINTAH PROVINSI ${REGION_NAME}`, 12, true, "center");
      full(amount(data.total_nominal), 12, true, "center");
      rows.push({ height: 12, bold: true, cells: [{ ...cell(safeString(data.terbilang), count, "center"), italic: true }] });
      rows.push({ height: 9, bold: true, cells: [cell(""), cell("Penerimaan Tanggal"), cell(`: ${formatIndonesianDate(data.tglsetor)}`, 2)] });
      for (const [label, value] of [["Penerimaan PKB", data.total_pkb], ["Penerimaan BBN-KB", data.total_bbn_kb]] as const) {
        rows.push({ height: 7, bold: true, cells: [cell(""), cell(label), cell("Rp."), cell(amount(value), 1, "right")] });
      }
      full("", 42);
      signatures(true);
    } else {
      full("", 6);
      full(`PEMERINTAH PROVINSI ${REGION_NAME}`, 7, true, "center");
      full("Badan Pendapatan Daerah", 6, true, "center");
      full(safeString(data.nama_upt, ""), 6, false, "center");
      rows.push({ cells: [cell("", count)], height: 4, border: true });
      full(landscape ? "RINCI" : "REKAPITULASI PENERIMAAN", 9, true, "center");
      const info = (label: string, value: string, right = "") => {
        if (landscape) rows.push({ cells: [cell(`${label} : ${value}`, 4), cell(right, 3)], height: 6, bold: true });
        else full(`${label} : ${value}`, 6);
      };
      info(landscape ? "STS Nomor" : "Nomor STS", safeString(data.nosts), `Bank : ${safeString(data.bank_name)}`);
      info("Tanggal", formatIndonesianDate(data.tglsetor), `Rekening : ${safeString(data.bank_account_number)}`);
      if (landscape) {
        info("Jmlh Total", `Rp. ${formatNumberId(data.total_nominal)}`);
        info("Terbilang", safeString(data.terbilang));
        full("", 8);
        info("P K B", `Rp. ${formatNumberId(data.total_pkb)}`);
        info("BBN - KB", `Rp. ${formatNumberId(data.total_bbn_kb)}`);
      }
      full("", 3);
      const headings = landscape ? ["NO", "REKENING", "URAIAN RINCIAN OBYEK", "FISIK", "POKOK", "DENDA", "JUMLAH"] : ["NO", "KODE REK", "JENIS PAJAK", "JUMLAH"];
      rows.push({ cells: headings.map((text) => cell(text, 1, "center")), border: true, bold: true, height: 9 });
      // Repeat the report heading and table columns on subsequent printed pages.
      rows.forEach((row) => { row.header = true; });
      const details = landscape ? collectRinciRows(data).map((row) => [
        cell(row.no, 1, "center"), cell(row.rekening), cell(row.uraian), cell(row.fisik, 1, "center"),
        cell(money(row.pokok), 1, "right"), cell(money(row.denda), 1, "right"), cell(money(row.jumlah), 1, "right"),
      ]) : collectRekapRows(data).map((row) => [cell(row.no, 1, "center"), cell(row.kode, 1, "center"), cell(row.jenis), cell(money(row.jumlah), 1, "right")]);
      if (details.length) details.forEach((cells) => rows.push({ cells, border: true }));
      else rows.push({ cells: [cell("Tidak ada data", count, "center")], border: true });
      const summary = (label: string, values: Array<string | number>) => rows.push({
        cells: [cell(label, count - values.length, "center"), ...values.map((value) => cell(value, 1, "right"))], border: true, bold: true,
      });
      if (landscape) {
        summary("Jumlah PKB", ["-", amount(data.pokok_pkb), amount(data.denda_pkb), amount(data.total_pkb)]);
        summary("Jumlah BBN-KB", ["-", amount(data.pokok_bbnkb), amount(data.denda_bbnkb), amount(data.total_bbn_kb)]);
        summary("JUMLAH TOTAL", [amount(data.pokok_pkb) + amount(data.pokok_bbnkb), amount(data.denda_pkb) + amount(data.denda_bbnkb), amount(data.total_nominal)]);
      } else {
        summary("Jumlah PKB", [amount(data.total_pkb)]);
        summary("Jumlah BBN-KB", [amount(data.total_bbn_kb)]);
        summary("Total Jumlah PKB + Jumlah BBN-KB", [amount(data.total_pkb) + amount(data.total_bbn_kb)]);
        full(`Terbilang : ${safeString(data.terbilang)}`, 12, true);
      }
      full("", 10);
      signatures();
    }
    return { landscape, widths, rows, logo: cetakFormat !== "sts" };
  };

  const handleCetak = async () => {
    if (cetakFormat === "sts" && !selectedMengetahui) {
      setDialog({
        title: "Perhatian",
        message: "Silakan pilih nama Mengetahui terlebih dahulu.",
        variant: "warning",
      });
      return;
    }

    const popup = outputFormat === "pdf" ? window.open("", "_blank") : null;

    try {
      setPrinting(true);
      const res = await getCetakData(Number(idsts), {
        format: cetakFormat,
        is_add_an: isAddAn,
        user_signature_id: selectedMengetahui?.idpegawai,
      });

      const cetakData = res?.data ?? res;
      if (outputFormat !== "pdf") {
        const { exportSetoranExcel, exportSetoranWord } = await import("./exportSetoranPajak");
        const report = generateOfficeReport(cetakData);
        const filename = `Setoran_Pajak_${cetakFormat.toUpperCase()}_${safeString(cetakData.nosts, idsts).replace(/[^a-zA-Z0-9_-]/g, "_")}`;
        if (outputFormat === "xlsx") await exportSetoranExcel(report, filename);
        else await exportSetoranWord(report, filename);
        return;
      }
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
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>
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

      <section aria-label="Cetak Setoran Pajak" className="[&>div]:mb-0">
      <SectionCard title="Cetak Setoran Pajak" subtitle="Informasi setoran dan pilihan format cetak" isDarkMode={isDarkMode} noPadding>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <tbody>
              {/* Row 1: Nomor STS & UPTD Penyetor */}
              <tr className={`border-b ${isDarkMode ? "border-slate-600" : "border-gray-300"}`}>
                <th scope="row" className={`${labelClass} whitespace-nowrap`}>
                  Nomor STS
                </th>
                <td className={cellClass}>
                  <input
                    type="text"
                    value={detail?.nosts || ""}
                    disabled
                    readOnly
                    className={`${fieldClass} max-w-md font-semibold disabled:cursor-not-allowed disabled:opacity-70`}
                  />
                </td>
                <th scope="row" className={`${labelClass} whitespace-nowrap`}>
                  UPTD Penyetor
                </th>
                <td className={cellClass}>
                  <select
                    disabled
                    value={detail?.uptd_penyetor || ""}
                    className={`${fieldClass} disabled:cursor-not-allowed disabled:opacity-70`}
                  >
                    <option value={detail?.uptd_penyetor || ""}>
                      - {detail?.uptd_penyetor || "-"}
                    </option>
                  </select>
                </td>
              </tr>

              {/* Row 2: Keterangan & Bendahara */}
              <tr className={`border-b ${isDarkMode ? "border-slate-600" : "border-gray-300"}`}>
                <th scope="row" className={`${labelClass} whitespace-nowrap`}>
                  Keterangan
                </th>
                <td className={cellClass}>
                  <input
                    type="text"
                    value={detail?.keterangan || ""}
                    disabled
                    readOnly
                    className={`${fieldClass} max-w-md disabled:cursor-not-allowed disabled:opacity-70`}
                  />
                </td>
                <th scope="row" className={`${labelClass} whitespace-nowrap`}>
                  Bendahara
                </th>
                <td className={cellClass}>
                  <select
                    disabled
                    value={detail?.penyetor || ""}
                    className={`${fieldClass} uppercase disabled:cursor-not-allowed disabled:opacity-70`}
                  >
                    <option value={detail?.penyetor || ""}>
                      {detail?.penyetor || "-"}
                    </option>
                  </select>
                </td>
              </tr>


              {/* Row 3: Tanggal STS */}
              <tr className={`border-b ${isDarkMode ? "border-slate-600" : "border-gray-300"}`}>
                <th scope="row" className={`${labelClass} whitespace-nowrap`}>
                  Tanggal STS
                </th>
                <td className={cellClass}>
                  <input
                    type="text"
                    value={formatDate(detail?.tglsts)}
                    disabled
                    readOnly
                    className={`${fieldClass} w-36 disabled:cursor-not-allowed disabled:opacity-70`}
                  />
                </td>
                <th className={labelClass}></th>
                <td className={cellClass}></td>
              </tr>
              {/* Row 4: Mengetahui & Pilihan Cetak Format */}
              <tr>
                <th scope="row" className={`${labelClass} whitespace-nowrap`}>
                  Mengetahui
                </th>
                <td className={cellClass}>
                  <div className="flex items-center gap-2">
                    <div ref={mengetahuiRef} className="relative w-64">
                      <button
                        type="button"
                        onClick={toggleMengetahuiDropdown}
                        className={`${fieldClass} flex items-center justify-between gap-2 text-left text-sm font-normal`}
                      >
                        <span className="truncate">
                          {selectedMengetahui ? selectedMengetahui.nama : "Pilih Mengetahui..."}
                        </span>
                        <ChevronDown size={14} className="ml-1 opacity-60 flex-shrink-0" />
                      </button>

                      {showMengetahuiDropdown && createPortal(
                        <div
                          ref={mengetahuiMenuRef}
                          style={mengetahuiMenuStyle}
                          className={`z-[1100] rounded-md border shadow-lg overflow-hidden ${
                            isDarkMode
                              ? "bg-slate-900 border-slate-700 text-white"
                              : "bg-white border-gray-200 text-gray-900"
                          }`}
                        >
                          <div className={`p-2 border-b ${isDarkMode ? "border-slate-700" : "border-gray-200"}`}>
                            <input
                              type="text"
                              placeholder="Cari nama pegawai..."
                              value={mengetahuiSearch}
                              onChange={(e) => setMengetahuiSearch(e.target.value)}
                              autoFocus
                              className={fieldClass}
                            />
                          </div>
                          <div className="max-h-64 overflow-auto py-1">
                            {filteredMengetahui.length === 0 ? (
                              <div className={`px-3 py-2 text-sm text-center ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}>
                                Pegawai tidak ditemukan
                              </div>
                            ) : (
                              filteredMengetahui.map((opt) => (
                                <button
                                  key={opt.idpegawai}
                                  type="button"
                                  onClick={() => {
                                    setSelectedMengetahui(opt);
                                    setShowMengetahuiDropdown(false);
                                  }}
                                  className={`w-full px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                                    selectedMengetahui?.idpegawai === opt.idpegawai
                                      ? isDarkMode ? "bg-slate-800" : "bg-slate-50"
                                      : isDarkMode ? "hover:bg-slate-800" : "hover:bg-slate-50"
                                  }`}
                                >
                                  <div className="font-medium">{opt.nama}</div>
                                  {opt.nip && (
                                    <div className="mt-0.5 text-xs opacity-75">NIP: {opt.nip}</div>
                                  )}
                                </button>
                              ))
                            )}
                          </div>
                        </div>,
                        document.body,
                      )}
                    </div>

                    <select
                      value={isAddAn ? "true" : "false"}
                      onChange={(e) => setIsAddAn(e.target.value === "true")}
                      className={`${fieldClass} w-20 text-sm`}
                    >
                      <option value="false">-</option>
                      <option value="true">a.n.</option>
                    </select>
                  </div>
                </td>
                <th className={labelClass}></th>
                <td className={cellClass}>
                  <select
                    value={cetakFormat}
                    onChange={(e) => setCetakFormat(e.target.value as CetakFormat)}
                    className={`${fieldClass} w-32 font-semibold`}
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
      <div className="flex flex-wrap justify-end gap-2 border-t px-4 py-3">
        <select
          value={outputFormat}
          onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
          style={{ width: "112px" }}
          className={`${fieldClass} h-7 min-w-0 px-2 py-0 text-xs`}
        >
          <option value="pdf">pdf</option>
          <option value="xlsx">Excel (.xlsx)</option>
          <option value="docx">Word (.docx)</option>
        </select>

        <button
          type="button"
          onClick={handleCetak}
          disabled={printing || (cetakFormat === "sts" && !selectedMengetahui)}
          className="px-10 py-2 rounded-md text-xs font-bold tracking-widest text-white shadow-lg transition bg-green-600 hover:bg-green-700 disabled:opacity-60"
        >
          CETAK DATA
        </button>

        <button
          type="button"
          onClick={() => navigate("/setoran/setoran-pajak", { state: location.state })}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-bold transition-colors ${isDarkMode ? "text-slate-400 hover:text-white hover:bg-slate-800" : "text-gray-600 hover:text-blue-600 hover:bg-gray-100"}`}
        >
          <ChevronLeft size={18} /> KEMBALI
        </button>
      </div>
      </SectionCard>
      </section>
    </div>
  );
};
