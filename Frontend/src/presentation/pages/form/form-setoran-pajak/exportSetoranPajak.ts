import { LOGO_MALUT_BASE64 } from "./logoBase64";

export type OfficeCell = {
  value: string | number;
  span?: number;
  rowSpan?: number;
  align?: "left" | "center" | "right";
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

export type OfficeRow = {
  cells: OfficeCell[];
  height?: number;
  border?: boolean;
  bold?: boolean;
  fontSize?: number;
  header?: boolean;
};

export type OfficeReport = {
  landscape: boolean;
  widths: number[];
  rows: OfficeRow[];
  logo: boolean;
  worksheetName?: string;
};

const layoutRows = (report: OfficeReport) => {
  const occupiedUntil = report.widths.map(() => 0);
  return report.rows.map((row, index) => {
    let column = 0;
    let height = row.height ?? 7;
    const cells = row.cells.map((cell) => {
      while (occupiedUntil[column] > index) column += 1;
      const start = column;
      const span = cell.span ?? 1;
      const rowSpan = cell.rowSpan ?? 1;
      column += span;
      occupiedUntil.fill(index + rowSpan, start, column);
      const width = report.widths.slice(start, column).reduce((sum, value) => sum + value, 0);
      const charactersPerLine = Math.max(1, Math.floor((width - 2) / ((row.fontSize ?? 9) * 0.19)));
      const lines = String(cell.value).split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charactersPerLine)), 0);
      height = Math.max(height, (lines * (row.fontSize ?? 9) * 0.4 + 2) / rowSpan);
      return { cell, start, span, rowSpan, width };
    });
    return { row, cells, height };
  });
};

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start reading the download before releasing it.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const exportSetoranExcel = async (report: OfficeReport, filename: string) => {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(report.worksheetName ?? "Setoran Pajak", {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: report.landscape ? "landscape" : "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 10 / 25.4, right: 10 / 25.4, top: 0, bottom: 10 / 25.4, header: 0, footer: 0 },
    },
  });
  report.widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width * 3.78 / 7;
  });
  layoutRows(report).forEach(({ row, cells, height }, index) => {
    const excelRow = sheet.getRow(index + 1);
    excelRow.height = height * 72 / 25.4;
    cells.forEach(({ cell, start, span, rowSpan }) => {
      const column = start + 1;
      if (span > 1 || rowSpan > 1) sheet.mergeCells(index + 1, column, index + rowSpan, column + span - 1);
      const target = excelRow.getCell(column);
      target.value = cell.value;
      target.font = {
        name: "Arial", size: row.fontSize ?? 9,
        bold: cell.bold ?? row.bold ?? false,
        italic: cell.italic, underline: cell.underline,
        color: { argb: "FF000000" },
      };
      target.alignment = { horizontal: cell.align ?? "left", vertical: "middle", wrapText: true };
      target.numFmt = typeof cell.value === "number" ? "#,##0.##" : "@";
      if (row.border) {
        const line = { style: "thin" as const, color: { argb: "FF000000" } };
        target.border = { top: line, bottom: line, left: line, right: line };
      }
    });
  });
  if (report.logo) {
    const imageId = workbook.addImage({ base64: LOGO_MALUT_BASE64, extension: "png" });
    sheet.addImage(imageId, { tl: { col: 0.1, row: 0.5 }, ext: { width: 66, height: 76 } });
  }
  sheet.pageSetup.printArea = `A1:${sheet.getColumn(report.widths.length).letter}${report.rows.length}`;
  const headerEnd = report.rows.map((row) => Boolean(row.header)).lastIndexOf(true);
  if (headerEnd >= 0) sheet.pageSetup.printTitlesRow = `1:${headerEnd + 1}`;
  const buffer = await workbook.xlsx.writeBuffer();
  download(new Blob([new Uint8Array(buffer)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }), `${filename}.xlsx`);
};

export const exportSetoranWord = async (report: OfficeReport, filename: string) => {
  const {
    Document, Packer, Table, TableRow, TableCell, Paragraph, TextRun, ImageRun,
    WidthType, BorderStyle, HeightRule, PageOrientation, TableLayoutType,
    VerticalAlign, HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom,
  } = await import("docx");
  const twips = (mm: number) => Math.round(mm * 1440 / 25.4);
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const line = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
  const width = report.widths.reduce((sum, value) => sum + value, 0);
  const table = new Table({
    width: { size: twips(width), type: WidthType.DXA },
    columnWidths: report.widths.map(twips),
    layout: TableLayoutType.FIXED,
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: layoutRows(report).map(({ row, cells, height }, rowIndex) => {
      return new TableRow({
        tableHeader: row.header,
        cantSplit: true,
        height: { value: twips(height), rule: HeightRule.ATLEAST },
        children: cells.map(({ cell, span, rowSpan, width: cellWidth }, cellIndex) => {
          const border = row.border ? line : none;
          return new TableCell({
            columnSpan: span,
            rowSpan,
            width: { size: twips(cellWidth), type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: border, bottom: border, left: border, right: border },
            margins: { top: 0, bottom: 0, left: twips(1), right: twips(1) },
            children: [new Paragraph({
              alignment: cell.align ?? "left",
              spacing: { before: 0, after: 0 },
              children: [
                ...(report.logo && rowIndex === 0 && cellIndex === 0 ? [new ImageRun({
                  type: "png", data: LOGO_MALUT_BASE64,
                  transformation: { width: 66, height: 76 },
                  floating: {
                    horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: twips(13) * 635 },
                    verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: twips(6) * 635 },
                    behindDocument: false,
                  },
                })] : []),
                new TextRun({
                  text: typeof cell.value === "number"
                    ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(cell.value)
                    : cell.value,
                  font: "Arial", size: (row.fontSize ?? 9) * 2,
                  bold: cell.bold ?? row.bold ?? false,
                  italics: cell.italic,
                  underline: cell.underline ? {} : undefined,
                }),
              ],
            })],
          });
        }),
      });
    }),
  });
  const document = new Document({
    sections: [{
      properties: { page: {
        size: { width: twips(210), height: twips(297), orientation: report.landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
        margin: { top: 0, bottom: twips(10), left: twips(10), right: twips(10) },
      } },
      children: [table],
    }],
  });
  download(await Packer.toBlob(document), `${filename}.docx`);
};
