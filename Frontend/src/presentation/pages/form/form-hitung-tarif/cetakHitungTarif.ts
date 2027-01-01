import { jsPDF } from "jspdf";
import { strToU8, zipSync } from "fflate";
import type { CalculateResponseData } from "../../../../Api/hitungtarif";
import { REGION_NAME, APP_LOGO_SAMSAT, APP_LOGO_BAPENDA, APP_LOGO_JASARAHARJA } from "../../../../shared/config";

export type LogoDataUrls = {
  samsat: string;
  malut: string;
  jasaraharja: string;
};

export const loadCetakLogos = async (): Promise<LogoDataUrls> => {
  const loadImage = (url: string): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL("image/png"));
        } else {
          resolve("");
        }
      };
      img.onerror = () => resolve("");
      img.src = url;
    });

  const [samsat, malut, jasaraharja] = await Promise.all([
    loadImage(APP_LOGO_SAMSAT),
    loadImage(APP_LOGO_BAPENDA),
    loadImage(APP_LOGO_JASARAHARJA),
  ]);

  return { samsat, malut, jasaraharja };
};

const toNumber = (value: unknown): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/[^\d.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

export const formatPlainAmount = (value: unknown): string =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(toNumber(value));

export const getIndonesianDateStr = (date = new Date()): string => {
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
};

export const prepareCetakData = (payload: CalculateResponseData) => {
  const dataKend = payload.data_kendaraan || {};
  const masaPajak = payload.masa_pajak || {};

  const nopol = payload.objekbadanno || dataKend.objekbadanno || "-";
  const nopollama = payload.nopollama || dataKend.nopollama || "";
  const pemilik = payload.namabadan || dataKend.namabadan || "-";
  const alamat = payload.alamat || payload.alamat2 || "-";

  const jnskend = dataKend.jnskend || "";
  const merk = dataKend.merk || "";
  const tahunbuat = dataKend.tahunbuat ? String(dataKend.tahunbuat) : "";
  const namatarif = payload.namatarif || "";

  const line1Kend = [jnskend, merk, tahunbuat].filter(Boolean).join(" / ");

  const yearcount = masaPajak.yearcount ?? payload.yearcount ?? 1;
  const periode =
    masaPajak.periode ||
    (masaPajak.awalskp && masaPajak.akhirskp ? `${masaPajak.awalskp} s.d. ${masaPajak.akhirskp}` : "-");
  const componentPayable = (
    componentCode: string,
    chargeType: "PRINCIPAL" | "PENALTY",
    fallback: unknown,
  ) => {
    const component = payload.components?.find(
      (item) => item.component_code === componentCode,
    );
    const componentAmount = component
      ? chargeType === "PRINCIPAL"
        ? component.principal_payable
        : component.penalty_payable
      : undefined;
    if (componentAmount !== undefined) return toNumber(componentAmount);

    const reliefAmount = (payload.applied_reliefs ?? [])
      .filter(
        (relief) =>
          relief.component_code === componentCode &&
          relief.charge_type === chargeType,
      )
      .reduce((total, relief) => total + toNumber(relief.relief_amount), 0);
    return Math.max(0, toNumber(fallback) - reliefAmount);
  };
  const adminTnkbPayable =
    componentPayable("TNKB", "PRINCIPAL", payload.admin_tnkb) +
    componentPayable("TNKB", "PENALTY", 0);

  return {
    nopol,
    nopollama,
    pemilik,
    alamat,
    line1Kend,
    namatarif,
    yearcount,
    periode,
    pokok_bbnkb: componentPayable("BBNKB", "PRINCIPAL", payload.pokok_bbnkb),
    pokok_pkb: componentPayable("PKB", "PRINCIPAL", payload.pokok_pkb),
    pokok_swdkllj: componentPayable("SWDKLLJ", "PRINCIPAL", payload.pokok_swdkllj),
    admin_stnk: componentPayable("STNK", "PRINCIPAL", payload.admin_stnk),
    admin_tnkb: adminTnkbPayable,
    denda_bbnkb: componentPayable("BBNKB", "PENALTY", payload.denda_bbnkb),
    denda_pkb: componentPayable("PKB", "PENALTY", payload.denda_pkb),
    denda_swdkllj: componentPayable("SWDKLLJ", "PENALTY", payload.denda_swdkllj),
    denda_admin_stnk: componentPayable("STNK", "PENALTY", payload.denda_admin_stnk),
    jumlah_tagihan: payload.jumlah_tagihan_payable ?? payload.jumlah_tagihan,
    todayIndo: getIndonesianDateStr(),
  };
};

const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export const exportHitungTarifPdf = (payload: CalculateResponseData, logos: LogoDataUrls) => {
  const d = prepareCetakData(payload);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  if (logos.samsat) doc.addImage(logos.samsat, "PNG", 68, 12, 18, 18);
  if (logos.malut) doc.addImage(logos.malut, "PNG", 96, 12, 18, 18);
  if (logos.jasaraharja) doc.addImage(logos.jasaraharja, "PNG", 124, 12, 18, 18);

  let y = 37;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`Kantor Bersama SAMSAT ${REGION_NAME}`, 105, y, { align: "center" });

  y += 6;
  doc.setFontSize(11);
  doc.text("RINCIAN PKB/BBN-KB, SWDKLLJ, ADM STNK/TNKB", 105, y, { align: "center" });

  y += 12;
  const labelX = 40;
  const valX = 80;

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("NOPOL", labelX, y);
  doc.text(d.nopol, valX, y);

  if (d.nopollama) {
    y += 5.5;
    doc.text("EKS", labelX, y);
    doc.text(d.nopollama, valX, y);
  }

  y += 5.5;
  doc.setFont("helvetica", "normal");
  doc.text("PEMILIK", labelX, y);
  doc.text(d.pemilik, valX, y);

  y += 5.5;
  doc.text("KENDARAAN", labelX, y);
  doc.text(d.line1Kend || "-", valX, y);
  if (d.namatarif) {
    y += 5;
    doc.text(d.namatarif, valX, y);
  }

  y += 5.5;
  doc.text("ALAMAT", labelX, y);
  doc.text(d.alamat, valX, y);

  y += 12;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`RINCIAN TAGIHAN PAJAK ${d.yearcount} TAHUN`, 105, y, { align: "center" });

  y += 5;
  doc.setFont("helvetica", "normal");
  doc.text(d.periode, 105, y, { align: "center" });

  y += 10;
  const itemLeftX = 65;
  const itemRightX = 145;

  const taxItems: Array<[string, unknown]> = [
    ["BBN-KB", d.pokok_bbnkb],
    ["PKB", d.pokok_pkb],
    ["SWDKLLJ", d.pokok_swdkllj],
    ["Adm STNK", d.admin_stnk],
    ["Adm TNKB", d.admin_tnkb],
    ["Denda BBN-KB", d.denda_bbnkb],
    ["Denda PKB", d.denda_pkb],
    ["Denda SWDKLLJ", d.denda_swdkllj],
    ["Denda Adm STNK", d.denda_admin_stnk],
  ];

  taxItems.forEach(([label, value]) => {
    doc.text(label, itemLeftX, y);
    doc.text(formatPlainAmount(value), itemRightX, y, { align: "right" });
    y += 5;
  });

  doc.setLineWidth(0.4);
  doc.line(itemLeftX, y - 1, itemRightX, y - 1);
  y += 4;

  doc.setFont("helvetica", "bold");
  doc.text("TOTAL", itemLeftX, y);
  doc.text(formatPlainAmount(d.jumlah_tagihan), itemRightX, y, { align: "right" });

  y += 15;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Perhitungan Tarif Ini Bukan Tanda Bukti Pembayaran", 105, y, { align: "center" });

  y += 8;
  doc.text(`Tanggal Cetak ${d.todayIndo}`, 105, y, { align: "center" });
  y += 5;
  doc.text(`oleh ${d.pemilik}`, 105, y, { align: "center" });
  // Open PDF in new tab browser instead of direct download
  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  window.open(blobUrl, "_blank");
};

type CetakHtmlOptions = {
  logoSource?: "data-url" | "public-url";
};

const getPublicAssetUrl = (path: string): string => {
  const normalized = path.startsWith("/") || /^https?:\/\//i.test(path) ? path : `/${path}`;
  if (typeof window === "undefined") return normalized;
  if (/^https?:\/\//i.test(normalized)) return normalized;
  return new URL(normalized.replace(/^\//, ""), `${window.location.origin}/`).href;
};

export const generateCetakHtml = (
  payload: CalculateResponseData,
  logos: LogoDataUrls,
  options: CetakHtmlOptions = {},
): string => {
  const d = prepareCetakData(payload);
  const logoSource = options.logoSource ?? "data-url";
  const logoRefs: LogoDataUrls = {
    samsat: logoSource === "public-url" ? getPublicAssetUrl(APP_LOGO_SAMSAT) : logos.samsat,
    malut: logoSource === "public-url" ? getPublicAssetUrl(APP_LOGO_BAPENDA) : logos.malut,
    jasaraharja: logoSource === "public-url" ? getPublicAssetUrl(APP_LOGO_JASARAHARJA) : logos.jasaraharja,
  };

  const logoImg = (src: string, alt: string) => {
    if (!src) return "";
    return `<img src="${src}" alt="${escapeHtml(alt)}" width="54" height="54" style="width:54px;height:54px;border:0;display:inline-block;margin:0 10px;vertical-align:middle;" />`;
  };

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:x="urn:schemas-microsoft-com:office:excel"
xmlns:v="urn:schemas-microsoft-com:vml">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
<!--[if gte mso 9]><xml><o:OfficeDocumentSettings><o:AllowPNG/></o:OfficeDocumentSettings></xml><![endif]-->
<style>
  @page { size: A4; margin: 12mm 16mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; color: #000; margin: 0; padding: 8px; }
  table { border-collapse: collapse; }
  .logo-row td { height: 66px; padding: 0 0 8px 0; text-align: center; vertical-align: middle; white-space: nowrap; }
  .title { font-size: 14pt; font-weight: bold; text-align: center; padding: 4px 0 2px 0; white-space: nowrap; }
  .subtitle { font-size: 11pt; font-weight: bold; text-align: center; padding: 0 0 12px 0; white-space: nowrap; }
  .info-label { width: 110px; vertical-align: top; padding: 1px 0; }
  .info-colon { width: 12px; vertical-align: top; padding: 1px 0; }
  .info-value { vertical-align: top; padding: 1px 0; }
  .rincian-title { font-weight: bold; text-align: center; padding-top: 12px; }
  .rincian-sub { text-align: center; padding-bottom: 10px; }
  .tax-label { padding: 2px 0; width: 180px; }
  .tax-amount { text-align: right; padding: 2px 0; width: 140px; }
  .total-row td { font-weight: bold; padding-top: 10px; }
  .footer { text-align: center; padding-top: 18px; }
  .bold { font-weight: bold; }
</style>
</head>
<body>
<table width="620" cellpadding="0" cellspacing="0" border="0" align="center">
  <col width="150" />
  <col width="20" />
  <col width="150" />
  <col width="150" />
  <col width="150" />
  <tr class="logo-row">
    <td colspan="5">
      ${logoImg(logoRefs.samsat, "SAMSAT")}
      ${logoImg(logoRefs.malut, `${REGION_NAME}`)}
      ${logoImg(logoRefs.jasaraharja, "Jasa Raharja")}
    </td>
  </tr>
  <tr><td colspan="5" class="title">Kantor Bersama SAMSAT ${REGION_NAME}</td></tr>
  <tr><td colspan="5" class="subtitle">RINCIAN PKB/BBN-KB, SWDKLLJ, ADM STNK/TNKB</td></tr>
  <tr>
    <td colspan="5">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td class="info-label bold">NOPOL</td>
          <td class="info-colon bold">:</td>
          <td class="info-value bold">${escapeHtml(d.nopol)}${d.nopollama ? `&nbsp;&nbsp;&nbsp;EKS : ${escapeHtml(d.nopollama)}` : ""}</td>
        </tr>
        <tr>
          <td class="info-label">PEMILIK</td>
          <td class="info-colon">:</td>
          <td class="info-value">${escapeHtml(d.pemilik)}</td>
        </tr>
        <tr>
          <td class="info-label">KENDARAAN</td>
          <td class="info-colon">:</td>
          <td class="info-value">${escapeHtml(d.line1Kend || "-")}${d.namatarif ? `<br/>${escapeHtml(d.namatarif)}` : ""}</td>
        </tr>
        <tr>
          <td class="info-label">ALAMAT</td>
          <td class="info-colon">:</td>
          <td class="info-value">${escapeHtml(d.alamat)}</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr><td colspan="5" class="rincian-title">RINCIAN TAGIHAN PAJAK ${escapeHtml(d.yearcount)} TAHUN</td></tr>
  <tr><td colspan="5" class="rincian-sub">${escapeHtml(d.periode)}</td></tr>
  <tr>
    <td colspan="5">
      <table cellpadding="0" cellspacing="0" border="0">
        <tr><td class="tax-label">BBN-KB</td><td class="tax-amount">${formatPlainAmount(d.pokok_bbnkb)}</td></tr>
        <tr><td class="tax-label">PKB</td><td class="tax-amount">${formatPlainAmount(d.pokok_pkb)}</td></tr>
        <tr><td class="tax-label">SWDKLLJ</td><td class="tax-amount">${formatPlainAmount(d.pokok_swdkllj)}</td></tr>
        <tr><td class="tax-label">Adm STNK</td><td class="tax-amount">${formatPlainAmount(d.admin_stnk)}</td></tr>
        <tr><td class="tax-label">Adm TNKB</td><td class="tax-amount">${formatPlainAmount(d.admin_tnkb)}</td></tr>
        <tr><td class="tax-label">Denda BBN-KB</td><td class="tax-amount">${formatPlainAmount(d.denda_bbnkb)}</td></tr>
        <tr><td class="tax-label">Denda PKB</td><td class="tax-amount">${formatPlainAmount(d.denda_pkb)}</td></tr>
        <tr><td class="tax-label">Denda SWDKLLJ</td><td class="tax-amount">${formatPlainAmount(d.denda_swdkllj)}</td></tr>
        <tr><td class="tax-label">Denda Adm STNK</td><td class="tax-amount">${formatPlainAmount(d.denda_admin_stnk)}</td></tr>
        <tr class="total-row"><td class="tax-label">TOTAL</td><td class="tax-amount">${formatPlainAmount(d.jumlah_tagihan)}</td></tr>
      </table>
    </td>
  </tr>
  <tr>
    <td colspan="5" class="footer">
      Perhitungan Tarif Ini Bukan Tanda Bukti Pembayaran<br/><br/>
      Tanggal Cetak ${escapeHtml(d.todayIndo)}<br/>
      oleh ${escapeHtml(d.pemilik)}
    </td>
  </tr>
</table>
</body>
</html>`;
};

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const xml = (value: unknown): string => escapeHtml(value);

const xlsxCell = (ref: string, value: unknown, style = 0) => {
  const styleAttr = style ? ` s="${style}"` : "";
  return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t>${xml(value)}</t></is></c>`;
};

const xlsxRow = (rowNum: number, cells: string[], height?: number) => {
  const heightAttr = height ? ` ht="${height}" customHeight="1"` : "";
  return `<row r="${rowNum}"${heightAttr}>${cells.join("")}</row>`;
};

const base64ToUint8Array = (base64: string) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const getPngBytesFromDataUrl = (dataUrl: string) => {
  const match = dataUrl.match(/^data:image\/png;base64,(.+)$/i);
  return match ? base64ToUint8Array(match[1]) : null;
};

const makeXlsxPackage = (payload: CalculateResponseData, logos: LogoDataUrls) => {
  const d = prepareCetakData(payload);
  const logoImages = [
    { alt: "SAMSAT", bytes: getPngBytesFromDataUrl(logos.samsat), col: 1 },
    { alt: REGION_NAME, bytes: getPngBytesFromDataUrl(logos.malut), col: 2 },
    { alt: "Jasa Raharja", bytes: getPngBytesFromDataUrl(logos.jasaraharja), col: 3 },
  ].flatMap((item) => (item.bytes ? [{ alt: item.alt, bytes: item.bytes, col: item.col }] : []));

  const rows = [
    xlsxRow(1, [], 44),
    xlsxRow(2, [xlsxCell("A2", `Kantor Bersama SAMSAT ${REGION_NAME}`, 2)], 22),
    xlsxRow(3, [xlsxCell("A3", "RINCIAN PKB/BBN-KB, SWDKLLJ, ADM STNK/TNKB", 2)], 20),
    xlsxRow(4, []),
    xlsxRow(5, [
      xlsxCell("A5", "NOPOL", 1),
      xlsxCell("B5", ":"),
      xlsxCell("C5", `${d.nopol}${d.nopollama ? `   EKS : ${d.nopollama}` : ""}`, 1),
    ]),
    xlsxRow(6, [xlsxCell("A6", "PEMILIK"), xlsxCell("B6", ":"), xlsxCell("C6", d.pemilik)]),
    xlsxRow(7, [
      xlsxCell("A7", "KENDARAAN"),
      xlsxCell("B7", ":"),
      xlsxCell("C7", `${d.line1Kend || "-"}${d.namatarif ? ` / ${d.namatarif}` : ""}`),
    ]),
    xlsxRow(8, [xlsxCell("A8", "ALAMAT"), xlsxCell("B8", ":"), xlsxCell("C8", d.alamat)]),
    xlsxRow(10, [xlsxCell("A10", `RINCIAN TAGIHAN PAJAK ${d.yearcount} TAHUN`, 2)]),
    xlsxRow(11, [xlsxCell("A11", d.periode, 4)]),
    xlsxRow(13, [xlsxCell("B13", "BBN-KB"), xlsxCell("C13", formatPlainAmount(d.pokok_bbnkb), 3)]),
    xlsxRow(14, [xlsxCell("B14", "PKB"), xlsxCell("C14", formatPlainAmount(d.pokok_pkb), 3)]),
    xlsxRow(15, [xlsxCell("B15", "SWDKLLJ"), xlsxCell("C15", formatPlainAmount(d.pokok_swdkllj), 3)]),
    xlsxRow(16, [xlsxCell("B16", "Adm STNK"), xlsxCell("C16", formatPlainAmount(d.admin_stnk), 3)]),
    xlsxRow(17, [xlsxCell("B17", "Adm TNKB"), xlsxCell("C17", formatPlainAmount(d.admin_tnkb), 3)]),
    xlsxRow(18, [xlsxCell("B18", "Denda BBN-KB"), xlsxCell("C18", formatPlainAmount(d.denda_bbnkb), 3)]),
    xlsxRow(19, [xlsxCell("B19", "Denda PKB"), xlsxCell("C19", formatPlainAmount(d.denda_pkb), 3)]),
    xlsxRow(20, [xlsxCell("B20", "Denda SWDKLLJ"), xlsxCell("C20", formatPlainAmount(d.denda_swdkllj), 3)]),
    xlsxRow(21, [xlsxCell("B21", "Denda Adm STNK"), xlsxCell("C21", formatPlainAmount(d.denda_admin_stnk), 3)]),
    xlsxRow(22, [xlsxCell("B22", "TOTAL", 5), xlsxCell("C22", formatPlainAmount(d.jumlah_tagihan), 5)]),
    xlsxRow(24, [xlsxCell("A24", "Perhitungan Tarif Ini Bukan Tanda Bukti Pembayaran", 4)]),
    xlsxRow(26, [xlsxCell("A26", `Tanggal Cetak ${d.todayIndo}`, 4)]),
    xlsxRow(27, [xlsxCell("A27", `oleh ${d.pemilik}`, 4)]),
  ];

  const drawingTag = logoImages.length ? '<drawing r:id="rId1"/>' : "";
  const worksheetRels = logoImages.length
    ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`
    : "";
  const drawingRels = logoImages.length
    ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${logoImages
        .map(
          (_, index) =>
            `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${index + 1}.png"/>`,
        )
        .join("")}</Relationships>`
    : "";
  const drawingXml = logoImages.length
    ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${logoImages
        .map(
          (logo, index) =>
            `<xdr:oneCellAnchor><xdr:from><xdr:col>${logo.col}</xdr:col><xdr:colOff>190500</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="514350" cy="514350"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${index + 1}" name="${xml(logo.alt)}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${index + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`,
        )
        .join("")}</xdr:wsDr>`
    : "";

  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${logoImages.length ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ""}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`),
    "docProps/app.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Newsamsat</Application></Properties>`),
    "docProps/core.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Hitung Tarif</dc:title><dc:creator>Newsamsat</dc:creator></cp:coreProperties>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Hitung Tarif" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="2"><border/><border><bottom style="thin"><color indexed="64"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="right"/></xf></cellXfs></styleSheet>`),
    "xl/worksheets/sheet1.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="2" width="14" customWidth="1"/><col min="3" max="3" width="22" customWidth="1"/><col min="4" max="4" width="16" customWidth="1"/><col min="5" max="5" width="16" customWidth="1"/></cols><sheetData>${rows.join("")}</sheetData><mergeCells count="11"><mergeCell ref="A2:E2"/><mergeCell ref="A3:E3"/><mergeCell ref="C5:E5"/><mergeCell ref="C6:E6"/><mergeCell ref="C7:E7"/><mergeCell ref="C8:E8"/><mergeCell ref="A10:E10"/><mergeCell ref="A11:E11"/><mergeCell ref="A24:E24"/><mergeCell ref="A26:E26"/><mergeCell ref="A27:E27"/></mergeCells>${drawingTag}</worksheet>`),
  };

  if (logoImages.length) {
    files["xl/worksheets/_rels/sheet1.xml.rels"] = strToU8(worksheetRels);
    files["xl/drawings/drawing1.xml"] = strToU8(drawingXml);
    files["xl/drawings/_rels/drawing1.xml.rels"] = strToU8(drawingRels);
    logoImages.forEach((logo, index) => {
      files[`xl/media/image${index + 1}.png`] = logo.bytes;
    });
  }

  return zipSync(files);
};

export const exportHitungTarifDoc = (payload: CalculateResponseData, logos: LogoDataUrls) => {
  const d = prepareCetakData(payload);
  const html = generateCetakHtml(payload, logos, { logoSource: "public-url" });
  const blob = new Blob(["\ufeff" + html], { type: "application/msword;charset=utf-8" });
  const cleanNopol = d.nopol.replace(/\s+/g, "_");
  downloadBlob(blob, `Hitung-Tarif-${cleanNopol}.doc`);
};

export const exportHitungTarifXlsx = (payload: CalculateResponseData, logos: LogoDataUrls) => {
  const d = prepareCetakData(payload);
  const workbook = makeXlsxPackage(payload, logos);
  const workbookBuffer = new ArrayBuffer(workbook.byteLength);
  new Uint8Array(workbookBuffer).set(workbook);
  const blob = new Blob([workbookBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const cleanNopol = d.nopol.replace(/\s+/g, "_");
  downloadBlob(blob, `Hitung-Tarif-${cleanNopol}.xlsx`);
};
