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
 * Multi-Sheet Workbook Structures
 */
export interface SheetData {
  name: string;
  grid: GridData;
  rows: number;
  cols: number;
}

export interface WorkbookData {
  sheets: SheetData[];
  activeSheetIndex: number;
}

/**
 * Chart Engine Types & Configurations
 */
export type ChartType = 'bar' | 'line' | 'pie' | 'doughnut' | 'area';

export interface ChartConfig {
  title: string;
  type: ChartType;
  dataRange: string; // e.g. "A1:B6"
  hasHeaderRow?: boolean;
}

export interface ChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

export interface ChartExtractResult {
  title: string;
  type: ChartType;
  seriesName: string;
  points: ChartDataPoint[];
}

const CHART_PALETTE = [
  '#FA5E29', // Folix Orange
  '#3B82F6', // Blue
  '#10B981', // Emerald
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#F59E0B', // Amber
  '#06B6D4', // Cyan
  '#6366F1', // Indigo
];

/**
 * Parses a single SheetJS worksheet into GridData
 */
export function parseWorksheet(ws: XLSX.WorkSheet): { grid: GridData; rows: number; cols: number } {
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
 * Exports multiple sheets to an Excel (.xlsx) file.
 */
export function exportWorkbookToXlsx(sheets: SheetData[]): Uint8Array {
  const wb = XLSX.utils.book_new();

  sheets.forEach((sheet) => {
    const aoa: any[][] = [];
    const maxR = sheet.rows || 20;
    const maxC = sheet.cols || 10;

    for (let r = 0; r < maxR; r++) {
      const rowData: any[] = [];
      for (let c = 0; c < maxC; c++) {
        const ref = toCellRef(c, r);
        const cell = sheet.grid[ref];
        rowData.push(cell ? (cell.computed !== undefined ? cell.computed : cell.value) : '');
      }
      aoa.push(rowData);
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name || 'Sheet');
  });

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

/**
 * Imports an Excel or CSV file with all sheets preserved.
 */
export function importWorkbookFromXlsx(
  data: ArrayBuffer | Uint8Array | string
): WorkbookData {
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
    wb = XLSX.read(data as any, { type: 'binary' });
  }

  if (!wb || !wb.SheetNames || wb.SheetNames.length === 0) {
    return {
      sheets: [{ name: 'Sheet1', grid: {}, rows: 20, cols: 10 }],
      activeSheetIndex: 0,
    };
  }

  const sheets: SheetData[] = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    if (!ws) {
      return { name, grid: {}, rows: 20, cols: 10 };
    }
    const parsed = parseWorksheet(ws);
    return {
      name,
      grid: parsed.grid,
      rows: parsed.rows,
      cols: parsed.cols,
    };
  });

  return {
    sheets,
    activeSheetIndex: 0,
  };
}

/**
 * Exports single grid data to an Excel (.xlsx) file.
 */
export function exportToXlsx(grid: GridData, maxRows = 20, maxCols = 10): Uint8Array {
  return exportWorkbookToXlsx([
    {
      name: 'Folix Sheet',
      grid,
      rows: maxRows,
      cols: maxCols,
    },
  ]);
}

/**
 * Imports an Excel or CSV file into single GridData (backward compatible).
 */
export function importFromXlsx(
  data: ArrayBuffer | Uint8Array | string
): { grid: GridData; rows: number; cols: number } {
  const wb = importWorkbookFromXlsx(data);
  const first = wb.sheets[0] || { grid: {}, rows: 20, cols: 10 };
  return {
    grid: first.grid,
    rows: first.rows,
    cols: first.cols,
  };
}

/**
 * Extracts data points from a cell range (e.g. "A1:B6") for chart generation
 */
export function extractChartData(grid: GridData, config: ChartConfig): ChartExtractResult {
  const parts = config.dataRange.split(':');
  const start = parseCellRef(parts[0] || 'A1') || { col: 0, row: 0 };
  const end = parseCellRef(parts[1] || 'B6') || { col: 1, row: 5 };

  const minRow = Math.min(start.row, end.row);
  const maxRow = Math.max(start.row, end.row);
  const minCol = Math.min(start.col, end.col);
  const maxCol = Math.max(start.col, end.col);

  let seriesName = config.title || 'Data Series';
  let dataStartRow = minRow;

  if (config.hasHeaderRow && maxRow > minRow) {
    const headerCell = grid[toCellRef(maxCol, minRow)];
    if (headerCell && (headerCell.computed || headerCell.value)) {
      seriesName = headerCell.computed || headerCell.value;
    }
    dataStartRow = minRow + 1;
  }

  const points: ChartDataPoint[] = [];

  for (let r = dataStartRow; r <= maxRow; r++) {
    // Label is from minCol
    const labelRef = toCellRef(minCol, r);
    const labelCell = grid[labelRef];
    const label = labelCell ? labelCell.computed || labelCell.value || `Item ${r + 1}` : `Row ${r + 1}`;

    // Value is from minCol + 1 or maxCol
    const valCol = minCol === maxCol ? minCol : minCol + 1;
    const valRef = toCellRef(valCol, r);
    const valCell = grid[valRef];
    const rawVal = valCell ? parseFloat(valCell.computed || valCell.value || '0') : 0;
    const value = isNaN(rawVal) ? 0 : rawVal;

    points.push({
      label,
      value,
      color: CHART_PALETTE[(r - dataStartRow) % CHART_PALETTE.length],
    });
  }

  return {
    title: config.title || seriesName,
    type: config.type,
    seriesName,
    points,
  };
}

/**
 * Generates dynamic SVG chart representation
 */
export function generateChartSvg(
  chart: ChartExtractResult,
  width = 520,
  height = 320
): string {
  const padding = { top: 40, right: 30, bottom: 50, left: 60 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const values = chart.points.map((p) => p.value);
  const maxVal = Math.max(...values, 10);
  const minVal = Math.min(...values, 0);
  const valRange = maxVal - minVal || 1;

  if (chart.type === 'pie' || chart.type === 'doughnut') {
    const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    const cx = width / 2;
    const cy = height / 2 + 10;
    const radius = Math.min(plotWidth, plotHeight) / 2.2;
    const innerRadius = chart.type === 'doughnut' ? radius * 0.55 : 0;

    let currentAngle = 0;
    const slices = chart.points.map((p, idx) => {
      const fraction = Math.max(0, p.value) / total;
      const angle = fraction * 2 * Math.PI;
      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      currentAngle = endAngle;

      const x1 = cx + radius * Math.cos(startAngle);
      const y1 = cy + radius * Math.sin(startAngle);
      const x2 = cx + radius * Math.cos(endAngle);
      const y2 = cy + radius * Math.sin(endAngle);

      const largeArc = angle > Math.PI ? 1 : 0;

      let pathD = '';
      if (innerRadius > 0) {
        const ix1 = cx + innerRadius * Math.cos(startAngle);
        const iy1 = cy + innerRadius * Math.sin(startAngle);
        const ix2 = cx + innerRadius * Math.cos(endAngle);
        const iy2 = cy + innerRadius * Math.sin(endAngle);
        pathD = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${ix2} ${iy2} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix1} ${iy1} Z`;
      } else {
        pathD = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      }

      return `<path d="${pathD}" fill="${p.color || CHART_PALETTE[idx % CHART_PALETTE.length]}" stroke="#181816" stroke-width="1.5"><title>${p.label}: ${p.value} (${Math.round(fraction * 100)}%)</title></path>`;
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%">
      <text x="${width / 2}" y="24" text-anchor="middle" fill="currentColor" font-family="sans-serif" font-size="14" font-weight="bold">${chart.title}</text>
      ${slices.join('')}
    </svg>`;
  }

  // Bar, Line, or Area Chart
  const n = chart.points.length;
  const colWidth = plotWidth / Math.max(n, 1);
  const barPadding = colWidth * 0.25;
  const barWidth = colWidth - barPadding * 2;

  // Grid lines
  const gridLines: string[] = [];
  const yTicks = 4;
  for (let i = 0; i <= yTicks; i++) {
    const yVal = minVal + (valRange / yTicks) * i;
    const yPos = padding.top + plotHeight - (i / yTicks) * plotHeight;
    gridLines.push(`
      <line x1="${padding.left}" y1="${yPos}" x2="${width - padding.right}" y2="${yPos}" stroke="#888888" stroke-dasharray="2,3" stroke-opacity="0.25" />
      <text x="${padding.left - 8}" y="${yPos + 4}" text-anchor="end" fill="#888888" font-family="sans-serif" font-size="10">${Math.round(yVal)}</text>
    `);
  }

  // Elements
  let content = '';
  if (chart.type === 'bar') {
    const bars = chart.points.map((p, idx) => {
      const x = padding.left + idx * colWidth + barPadding;
      const barH = ((p.value - minVal) / valRange) * plotHeight;
      const y = padding.top + plotHeight - barH;
      return `
        <rect x="${x}" y="${y}" width="${barWidth}" height="${Math.max(barH, 2)}" rx="3" fill="${p.color || '#FA5E29'}">
          <title>${p.label}: ${p.value}</title>
        </rect>
        <text x="${x + barWidth / 2}" y="${height - padding.bottom + 16}" text-anchor="middle" fill="#888888" font-family="sans-serif" font-size="10">${p.label.length > 8 ? p.label.slice(0, 7) + '..' : p.label}</text>
      `;
    });
    content = bars.join('');
  } else if (chart.type === 'line' || chart.type === 'area') {
    const coords = chart.points.map((p, idx) => {
      const x = padding.left + idx * colWidth + colWidth / 2;
      const y = padding.top + plotHeight - ((p.value - minVal) / valRange) * plotHeight;
      return { x, y, point: p };
    });

    const pathPoints = coords.map((c) => `${c.x},${c.y}`).join(' ');

    let areaPath = '';
    if (chart.type === 'area') {
      const firstX = coords[0]?.x || padding.left;
      const lastX = coords[coords.length - 1]?.x || width - padding.right;
      const bottomY = padding.top + plotHeight;
      areaPath = `<polygon points="${firstX},${bottomY} ${pathPoints} ${lastX},${bottomY}" fill="#FA5E29" fill-opacity="0.18" />`;
    }

    const linePath = `<polyline points="${pathPoints}" fill="none" stroke="#FA5E29" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`;
    const dots = coords
      .map(
        (c) =>
          `<circle cx="${c.x}" cy="${c.y}" r="4" fill="#FA5E29" stroke="#181816" stroke-width="2"><title>${c.point.label}: ${c.point.value}</title></circle>
           <text x="${c.x}" y="${height - padding.bottom + 16}" text-anchor="middle" fill="#888888" font-family="sans-serif" font-size="10">${c.point.label.length > 8 ? c.point.label.slice(0, 7) + '..' : c.point.label}</text>`
      )
      .join('');

    content = areaPath + linePath + dots;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%">
    <text x="${width / 2}" y="24" text-anchor="middle" fill="currentColor" font-family="sans-serif" font-size="14" font-weight="bold">${chart.title}</text>
    ${gridLines.join('')}
    ${content}
  </svg>`;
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
