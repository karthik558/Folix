import * as XLSX from 'xlsx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface CellValue {
  value: string; // Raw input (e.g., "120" or "=SUM(A1:A5)")
  computed?: string;
  style?: {
    bold?: boolean;
    align?: 'left' | 'center' | 'right';
    color?: string;
    bg?: string;
    format?: 'plain' | 'currency' | 'percent';
  };
}

export type GridData = Record<string, CellValue>; // Key like "A1", "B3"

/**
 * Parses cell reference e.g. "B4" -> { col: 1, row: 3 }
 */
export function parseCellRef(ref: string): { col: number; row: number } | null {
  const match = ref.toUpperCase().trim().match(/^([A-Z]+)([0-9]+)$/);
  if (!match) return null;
  const colStr = match[1];
  const rowNum = parseInt(match[2], 10) - 1;

  let colNum = 0;
  for (let i = 0; i < colStr.length; i++) {
    colNum = colNum * 26 + (colStr.charCodeAt(i) - 64);
  }
  return { col: colNum - 1, row: rowNum };
}

/**
 * Converts col and row indices to reference e.g. (1, 3) -> "B4"
 */
export function toCellRef(col: number, row: number): string {
  let colStr = '';
  let tempCol = col + 1;
  while (tempCol > 0) {
    const rem = (tempCol - 1) % 26;
    colStr = String.fromCharCode(65 + rem) + colStr;
    tempCol = Math.floor((tempCol - 1) / 26);
  }
  return `${colStr}${row + 1}`;
}

/**
 * Evaluates formula expressions like "=SUM(A1:A5)", "=AVERAGE(B1:B10)", "=A1+B1"
 */
export function evaluateFormula(formula: string, grid: GridData): string {
  const trimmed = formula.trim();
  if (!trimmed.startsWith('=')) {
    return trimmed;
  }

  const expr = trimmed.slice(1).trim().toUpperCase();

  // 1. =SUM(A1:B3)
  const sumMatch = expr.match(/^SUM\(([A-Z0-9]+):([A-Z0-9]+)\)$/);
  if (sumMatch) {
    const start = parseCellRef(sumMatch[1]);
    const end = parseCellRef(sumMatch[2]);
    if (!start || !end) return '#REF!';

    let sum = 0;
    const minRow = Math.min(start.row, end.row);
    const maxRow = Math.max(start.row, end.row);
    const minCol = Math.min(start.col, end.col);
    const maxCol = Math.max(start.col, end.col);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const ref = toCellRef(c, r);
        const cell = grid[ref];
        if (cell && cell.value) {
          const val = parseFloat(cell.computed || cell.value);
          if (!isNaN(val)) sum += val;
        }
      }
    }
    return sum.toString();
  }

  // 2. =AVERAGE(A1:B3)
  const avgMatch = expr.match(/^AVERAGE\(([A-Z0-9]+):([A-Z0-9]+)\)$/);
  if (avgMatch) {
    const start = parseCellRef(avgMatch[1]);
    const end = parseCellRef(endMatchKey(avgMatch[2]));
    if (!start || !end) return '#REF!';

    let sum = 0;
    let count = 0;
    const minRow = Math.min(start.row, end.row);
    const maxRow = Math.max(start.row, end.row);
    const minCol = Math.min(start.col, end.col);
    const maxCol = Math.max(start.col, end.col);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const ref = toCellRef(c, r);
        const cell = grid[ref];
        if (cell && cell.value) {
          const val = parseFloat(cell.computed || cell.value);
          if (!isNaN(val)) {
            sum += val;
            count++;
          }
        }
      }
    }
    return count > 0 ? (sum / count).toFixed(2) : '0';
  }

  // 3. Simple cell reference e.g. "=A1" or simple arithmetic "=A1 + B1"
  try {
    const resolved = expr.replace(/[A-Z]+[0-9]+/g, (match) => {
      const cell = grid[match];
      if (!cell) return '0';
      const val = parseFloat(cell.computed || cell.value);
      return isNaN(val) ? '0' : val.toString();
    });

    // Safe arithmetic eval using Function
    const sanitized = resolved.replace(/[^0-9+\-*/.() ]/g, '');
    if (sanitized) {
      // eslint-disable-next-line no-eval
      const result = Function(`"use strict"; return (${sanitized})`)();
      return typeof result === 'number' && !isNaN(result) ? result.toString() : '#VALUE!';
    }
  } catch {
    return '#ERR!';
  }

  return trimmed;
}

function endMatchKey(k: string) {
  return k;
}

/**
 * Exports current grid data to an Excel (.xlsx) file.
 */
export function exportToXlsx(grid: GridData, maxRows = 20, maxCols = 10): Uint8Array {
  const aoa: any[][] = [];

  for (let r = 0; r < maxRows; r++) {
    const rowData: any[] = [];
    for (let c = 0; c < maxCols; c++) {
      const ref = toCellRef(c, r);
      const cell = grid[ref];
      rowData.push(cell ? (cell.computed !== undefined ? cell.computed : cell.value) : '');
    }
    aoa.push(rowData);
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Folix Sheet');

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

/**
 * Imports an Excel or CSV file into GridData.
 */
export function importFromXlsx(
  data: ArrayBuffer | Uint8Array | string
): { grid: GridData; rows: number; cols: number } {
  let wb: XLSX.WorkBook;
  try {
    if (typeof data === 'string') {
      wb = XLSX.read(data, { type: 'string' });
    } else if (data instanceof Uint8Array) {
      wb = XLSX.read(data, { type: 'array' });
    } else {
      wb = XLSX.read(new Uint8Array(data), { type: 'array' });
    }
  } catch (e: any) {
    // Fallback: try reading as binary string
    wb = XLSX.read(data as any, { type: 'binary' });
  }

  if (!wb || !wb.SheetNames || wb.SheetNames.length === 0) {
    return { grid: {}, rows: 20, cols: 10 };
  }

  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    return { grid: {}, rows: 20, cols: 10 };
  }

  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
  const grid: GridData = {};

  let maxRows = Math.max(aoa.length, 15);
  let maxCols = 8;

  // 1. Populate from AOA array
  aoa.forEach((row, r) => {
    if (Array.isArray(row)) {
      if (row.length > maxCols) maxCols = row.length;
      row.forEach((val, c) => {
        const ref = toCellRef(c, r);
        const cell = ws[ref];
        const hasFormula = Boolean(cell && cell.f);
        const cellVal = hasFormula ? `=${cell.f}` : val !== null && val !== undefined ? String(val) : '';
        const computedVal = cell && cell.w !== undefined ? String(cell.w) : val !== null && val !== undefined ? String(val) : '';

        grid[ref] = {
          value: cellVal,
          computed: computedVal,
        };
      });
    }
  });

  // 2. Scan ws directly for any cells that may have formulas or keys outside AOA
  Object.keys(ws).forEach((cellKey) => {
    if (cellKey.startsWith('!')) return;
    const parsed = parseCellRef(cellKey);
    if (!parsed) return;

    if (parsed.row + 1 > maxRows) maxRows = parsed.row + 1;
    if (parsed.col + 1 > maxCols) maxCols = parsed.col + 1;

    const cell = ws[cellKey];
    if (cell && !grid[cellKey]) {
      const hasFormula = Boolean(cell.f);
      grid[cellKey] = {
        value: hasFormula ? `=${cell.f}` : cell.w !== undefined ? String(cell.w) : cell.v !== undefined ? String(cell.v) : '',
        computed: cell.w !== undefined ? String(cell.w) : cell.v !== undefined ? String(cell.v) : '',
      };
    }
  });

  return { grid, rows: Math.min(Math.max(maxRows + 2, 20), 100), cols: Math.min(Math.max(maxCols + 2, 10), 26) };
}

/**
 * Generates an executive formatted PDF table report from Spreadsheet grid.
 */
export async function convertSheetToPdfReport(
  grid: GridData,
  sheetTitle: string,
  maxRows = 20,
  maxCols = 8
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Landscape A4 for wide table presentation
  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const margin = 40;
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  // Title & Header (only rendered if title is explicitly provided)
  const hasTitle = Boolean(sheetTitle && sheetTitle.trim());
  if (hasTitle) {
    page.drawText(sheetTitle.trim(), {
      x: margin,
      y: pageHeight - margin - 15,
      size: 20,
      font: fontBold,
      color: rgb(0.12, 0.12, 0.14),
    });
  }

  // Table geometry
  const startY = hasTitle ? pageHeight - margin - 45 : pageHeight - margin - 10;
  const colWidth = (pageWidth - margin * 2) / maxCols;
  const rowHeight = 22;

  // Header Row Background
  page.drawRectangle({
    x: margin,
    y: startY - rowHeight,
    width: pageWidth - margin * 2,
    height: rowHeight,
    color: rgb(0.96, 0.42, 0.22), // Folix vermilion header
  });

  // Draw Header Labels (A, B, C...) or Row 0
  for (let c = 0; c < maxCols; c++) {
    const colHeader = toCellRef(c, 0).replace(/[0-9]/g, '');
    page.drawText(colHeader, {
      x: margin + c * colWidth + 8,
      y: startY - rowHeight + 6,
      size: 10,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
  }

  // Draw Data Rows
  let curY = startY - rowHeight;
  for (let r = 0; r < maxRows; r++) {
    curY -= rowHeight;
    const isEven = r % 2 === 0;

    // Zebra background
    if (isEven) {
      page.drawRectangle({
        x: margin,
        y: curY,
        width: pageWidth - margin * 2,
        height: rowHeight,
        color: rgb(0.97, 0.97, 0.98),
      });
    }

    // Border lines
    page.drawLine({
      start: { x: margin, y: curY },
      end: { x: pageWidth - margin, y: curY },
      thickness: 0.5,
      color: rgb(0.88, 0.88, 0.9),
    });

    for (let c = 0; c < maxCols; c++) {
      const ref = toCellRef(c, r);
      const cell = grid[ref];
      const text = cell ? cell.computed || cell.value || '' : '';
      if (text) {
        // truncate if too long
        const cleanText = text.length > 22 ? text.slice(0, 20) + '..' : text;
        page.drawText(cleanText, {
          x: margin + c * colWidth + 8,
          y: curY + 6,
          size: 9,
          font: fontRegular,
          color: rgb(0.18, 0.18, 0.2),
        });
      }
    }
  }

  return await pdfDoc.save();
}
