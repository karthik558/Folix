'use client';

import { showNotice, confirmAction, requestText } from '@/components/common/AppDialog';
import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Table,
  Download,
  Upload,
  Plus,
  Trash2,
  Calculator,
  ArrowLeft,
  FileSpreadsheet,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  DollarSign,
  Percent,
  BarChart3,
  TrendingUp,
  PieChart,
  CircleDot,
  Layers,
  X,
  Edit2,
  Copy,
} from 'lucide-react';
import {
  GridData,
  CellValue,
  parseCellRef,
  toCellRef,
  evaluateFormula,
  exportToXlsx,
  importFromXlsx,
  SheetData,
  WorkbookData,
  importWorkbookFromXlsx,
  exportWorkbookToXlsx,
  ChartConfig,
  ChartType,
  extractChartData,
  generateChartSvg,
} from '@/lib/office/sheets';
import { convertOffice } from '@/lib/office/convert';
import { downloadUint8Array, downloadBlob } from '@/lib/utils';
import { getFileBytes, saveFileBytes } from '@/lib/cache/fileCache';
import { useRecentFilesStore } from '@/store/recentFilesStore';
import { createSampleExcelDoc } from '@/lib/office/sampleOfficeDocs';
import { useOfficeStore } from '@/store/officeStore';

export default function ExcelSpreadsheetPage() {
  const { sheetTitle, sheets, activeSheetIndex } = useOfficeStore((s) => s.excel);
  const setSheetTitle = useOfficeStore((s) => s.setExcelSheetTitle);
  const setSheets = useOfficeStore((s) => s.setExcelSheets);
  const setActiveSheetIndex = useOfficeStore((s) => s.setExcelActiveSheetIndex);

  const [activeCellRef, setActiveCellRef] = useState('A1');
  const [formulaInput, setFormulaInput] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  // Chart modal state
  const [isChartModalOpen, setIsChartModalOpen] = useState(false);
  const [chartConfig, setChartConfig] = useState<ChartConfig>({
    title: 'Data Chart',
    type: 'bar',
    dataRange: 'A1:B6',
    hasHeaderRow: true,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const addFile = useRecentFilesStore((state) => state.addFile);

  const activeSheet = sheets[activeSheetIndex] || sheets[0] || { name: 'Sheet 1', grid: {}, rows: 20, cols: 10 };
  const grid = activeSheet.grid;
  const rows = activeSheet.rows;
  const cols = activeSheet.cols;

  // Re-evaluate formulas whenever grid changes
  const recomputeGrid = (currentGrid: GridData): GridData => {
    const next: GridData = { ...currentGrid };
    Object.keys(next).forEach((key) => {
      const cell = next[key];
      if (cell && cell.formula !== false && cell.value && cell.value.startsWith('=')) {
        next[key] = { ...cell, computed: evaluateFormula(cell.value, next) };
      } else if (cell) {
        next[key] = { ...cell, computed: cell.value };
      }
    });
    return next;
  };

  // Auto-load file when opened from Home, Recent Files, or direct URL
  useEffect(() => {
    const loadFromStorage = async () => {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const fileParam = urlParams.get('file');
        if (!fileParam) return;

        sessionStorage.removeItem('folix_open_file_id');

        let bytes = await getFileBytes(fileParam);
        let title = fileParam;

        const recent = useRecentFilesStore.getState().files;
        const matched = recent.find((f) => f.id === fileParam || f.name === fileParam);
        if (matched) {
          title = matched.name;
          if (!bytes) bytes = await getFileBytes(matched.name);
        }

        if (!bytes) {
          showNotice('The local copy is unavailable. Open the original file again.');
          return;
        }
        if (bytes) {
          setSheetTitle(title.replace(/\.[^/.]+$/, ''));
          const importedWb = importWorkbookFromXlsx(bytes);
          setSheets(
            importedWb.sheets.map((s) => ({
              ...s,
              grid: recomputeGrid(s.grid),
            }))
          );
          setActiveSheetIndex(0);
        }
      } catch (err) {
        console.error('Failed to auto-load spreadsheet:', err);
      }
    };

    loadFromStorage();
  }, []);

  const updateActiveGrid = (newGrid: GridData) => {
    setSheets((prev) =>
      prev.map((s, idx) => (idx === activeSheetIndex ? { ...s, grid: newGrid } : s))
    );
  };

  const handleCellChange = (ref: string, val: string) => {
    const existing = grid[ref] || { value: '' };
    const updated = {
      ...grid,
      [ref]: {
        ...existing,
        value: val,
        formula: val.startsWith('='),
        computed: val.startsWith('=') ? evaluateFormula(val, grid) : val,
      },
    };
    updateActiveGrid(recomputeGrid(updated));
    setFormulaInput(val);
  };

  const handleSelectCell = (ref: string) => {
    setActiveCellRef(ref);
    const cell = grid[ref];
    setFormulaInput(cell ? cell.value : '');
  };

  const handleFormatActiveCell = (stylePatch: Partial<CellValue['style']>) => {
    const cell = grid[activeCellRef] || { value: '', computed: '' };
    const updated = {
      ...grid,
      [activeCellRef]: {
        ...cell,
        style: {
          ...cell.style,
          ...stylePatch,
        },
      },
    };
    updateActiveGrid(updated);
  };

  // Sheet Management
  const handleAddSheet = () => {
    const newName = `Sheet ${sheets.length + 1}`;
    setSheets((prev) => [...prev, { name: newName, grid: {}, rows: 20, cols: 10 }]);
    setActiveSheetIndex(sheets.length);
  };

  const handleRenameSheet = async (index: number) => {
    const currentName = sheets[index].name;
    const newName = await requestText('New sheet name', currentName);
    if (newName && newName.trim()) {
      setSheets((prev) =>
        prev.map((s, idx) => (idx === index ? { ...s, name: newName.trim() } : s))
      );
    }
  };

  const handleDeleteSheet = async (index: number) => {
    if (sheets.length <= 1) {
      showNotice('Cannot delete the only sheet in the workbook.');
      return;
    }
    if (await confirmAction(`Delete "${sheets[index].name}"?`, 'Delete sheet')) {
      setSheets((prev) => prev.filter((_, idx) => idx !== index));
      setActiveSheetIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const handleExportExcel = () => {
    setIsExporting(true);
    try {
      const bytes = exportWorkbookToXlsx(sheets);
      downloadUint8Array(bytes, `${sheetTitle}.xlsx`);
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      showNotice('Error exporting Excel file: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportCsv = () => {
    const csvRows: string[] = [];
    for (let r = 0; r < rows; r++) {
      const rowVals: string[] = [];
      for (let c = 0; c < cols; c++) {
        const ref = toCellRef(c, r);
        const cell = grid[ref];
        const val = cell ? cell.computed || cell.value : '';
        rowVals.push(`"${String(val).replace(/"/g, '""')}"`);
      }
      csvRows.push(rowVals.join(','));
    }
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    downloadBlob(blob, `${sheetTitle}.csv`);
  };

  const handleExportPdfReport = async () => {
    setIsExporting(true);
    try {
      const pdfBytes = await convertOffice(exportWorkbookToXlsx([activeSheet]), 'sheet.xlsx', 'pdf');
      downloadUint8Array(pdfBytes, `${sheetTitle}_Report.pdf`);
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      showNotice('Error exporting PDF report: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const processSpreadsheetFile = async (file: File) => {
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
    setSheetTitle(cleanTitle);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const fileId = `rf-${Date.now()}`;
      await saveFileBytes(fileId, bytes);
      await saveFileBytes(file.name, bytes);
      addFile({
        id: fileId,
        name: file.name,
        type: 'Excel',
        size: file.size,
        modified: 'Just now',
      });

      const importedWb = importWorkbookFromXlsx(bytes);
      setSheets(
        importedWb.sheets.map((s) => ({
          ...s,
          grid: recomputeGrid(s.grid),
        }))
      );
      setActiveSheetIndex(0);
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      showNotice('Error reading spreadsheet file: ' + err.message);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processSpreadsheetFile(file);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await processSpreadsheetFile(file);
    }
  };

  // Compute live selection statistics
  const computeStats = () => {
    let sum = 0;
    let count = 0;
    Object.values(grid).forEach((cell) => {
      const num = parseFloat(cell.computed || cell.value);
      if (!isNaN(num)) {
        sum += num;
        count++;
      }
    });
    return {
      sum: sum.toLocaleString(),
      avg: count > 0 ? (sum / count).toFixed(2) : '0',
      count,
    };
  };

  const stats = computeStats();

  return (
    <div
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="min-h-screen bg-background text-foreground flex flex-col"
    >
      {/* Top Header */}
      <header className="border-b border-border bg-card/60 backdrop-blur sticky top-0 z-20">
        <div className="w-full px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                X
              </div>
              <input
                type="text"
                value={sheetTitle}
                onChange={(e) => setSheetTitle(e.target.value)}
                className="text-sm font-semibold bg-transparent hover:bg-secondary/40 focus:bg-secondary px-2 py-0.5 rounded border border-transparent focus:border-border outline-none transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-md border border-border bg-secondary hover:bg-secondary/80 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Sheet</span>
            </button>

            <button
              onClick={handleExportExcel}
              disabled={isExporting}
              className="px-3 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>

            <button
              onClick={handleExportCsv}
              disabled={isExporting}
              className="px-2.5 py-1.5 rounded-md border border-border bg-secondary hover:bg-secondary/80 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              onClick={handleExportPdfReport}
              disabled={isExporting}
              className="px-3 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF Table Report</span>
            </button>
          </div>
        </div>

        {/* Toolbar & Formatting */}
        <div className="border-t border-border px-4 py-1.5 bg-secondary/30 flex flex-wrap items-center gap-2 text-xs">
          {/* Format styles */}
          <div className="flex items-center gap-1 pr-2 border-r border-border">
            <button
              onClick={() =>
                handleFormatActiveCell({ bold: !(grid[activeCellRef]?.style?.bold) })
              }
              className={`p-1 rounded hover:bg-secondary font-bold ${
                grid[activeCellRef]?.style?.bold ? 'bg-secondary text-primary' : 'text-muted-foreground'
              }`}
              title="Bold"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                handleFormatActiveCell({
                  align:
                    grid[activeCellRef]?.style?.align === 'center' ? 'left' : 'center',
                })
              }
              className="p-1 rounded hover:bg-secondary text-muted-foreground"
              title="Center Align"
            >
              <AlignCenter className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleFormatActiveCell({ align: 'right' })}
              className="p-1 rounded hover:bg-secondary text-muted-foreground"
              title="Right Align"
            >
              <AlignRight className="w-4 h-4" />
            </button>
          </div>

          {/* Grid Size adjustments & Chart */}
          <div className="flex flex-wrap items-center gap-2 pr-2 border-r border-border text-[11px] text-muted-foreground">
            <button
              onClick={() =>
                setSheets((prev) =>
                  prev.map((s, idx) =>
                    idx === activeSheetIndex ? { ...s, rows: s.rows + 5 } : s
                  )
                )
              }
              className="px-2 py-0.5 rounded hover:bg-secondary border border-border text-foreground flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Add 5 Rows</span>
            </button>
            <button
              onClick={() =>
                setSheets((prev) =>
                  prev.map((s, idx) =>
                    idx === activeSheetIndex ? { ...s, cols: Math.min(26, s.cols + 1) } : s
                  )
                )
              }
              className="px-2 py-0.5 rounded hover:bg-secondary border border-border text-foreground flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Add Column</span>
            </button>
            <button
              onClick={() => setIsChartModalOpen(true)}
              className="px-2.5 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 flex items-center gap-1 cursor-pointer transition-colors font-medium"
            >
              <BarChart3 className="w-3 h-3" />
              <span>Insert Chart</span>
            </button>
          </div>

          {/* Formula Bar */}
          <div className="flex-auto min-w-0 basis-64 flex items-center gap-2">
            <div className="px-2.5 py-1 rounded bg-secondary font-mono text-[11px] font-semibold text-primary border border-border shrink-0 min-w-14 text-center">
              {activeCellRef}
            </div>
            <div className="flex-1 min-w-0 flex items-center bg-card rounded border border-border px-2 py-1">
              <span className="text-muted-foreground text-xs font-mono mr-1.5 select-none font-bold">
                fx
              </span>
              <input
                type="text"
                value={formulaInput}
                onChange={(e) => {
                  setFormulaInput(e.target.value);
                  handleCellChange(activeCellRef, e.target.value);
                }}
                placeholder="Enter value or formula e.g. =SUM(B2:D2) or =A1*1.15"
                className="w-full bg-transparent text-xs font-mono outline-none text-foreground placeholder:text-muted-foreground/40"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Grid View */}
      <main className="flex-1 overflow-auto bg-card p-4">
        <div className="inline-block min-w-full border border-border rounded-lg shadow-xs overflow-hidden">
          <table className="w-full border-collapse text-xs select-none">
            {/* Column Headers */}
            <thead>
              <tr className="bg-secondary/70 border-b border-border text-muted-foreground font-semibold">
                <th className="w-12 p-2 border-r border-border text-center text-[11px]">#</th>
                {Array.from({ length: cols }).map((_, c) => {
                  const colLetter = toCellRef(c, 0).replace(/[0-9]/g, '');
                  return (
                    <th
                      key={c}
                      className="min-w-28 p-2 border-r border-border text-center font-mono text-[11px]"
                    >
                      {colLetter}
                    </th>
                  );
                })}
              </tr>
            </thead>

            {/* Row Data Cells */}
            <tbody>
              {Array.from({ length: rows }).map((_, r) => (
                <tr key={r} className="border-b border-border/60 hover:bg-secondary/20 transition-colors">
                  {/* Row index number */}
                  <td className="w-12 p-1.5 bg-secondary/50 border-r border-border text-center font-mono text-[11px] text-muted-foreground select-none">
                    {r + 1}
                  </td>

                  {/* Cell inputs */}
                  {Array.from({ length: cols }).map((_, c) => {
                    const ref = toCellRef(c, r);
                    const cell = grid[ref];
                    const isSelected = activeCellRef === ref;
                    const displayVal = cell ? cell.computed || cell.value : '';

                    return (
                      <td
                        key={c}
                        onClick={() => handleSelectCell(ref)}
                        className={`p-0 border-r border-border/60 relative cursor-cell ${
                          isSelected ? 'ring-2 ring-primary ring-inset z-10 bg-accent/30' : ''
                        }`}
                      >
                        <input
                          type="text"
                          value={isSelected ? cell?.value || '' : displayVal}
                          onChange={(e) => handleCellChange(ref, e.target.value)}
                          onFocus={() => handleSelectCell(ref)}
                          style={{
                            fontWeight: cell?.style?.bold ? 'bold' : 'normal',
                            textAlign: cell?.style?.align || 'left',
                          }}
                          className="w-full h-8 px-2 bg-transparent outline-none text-xs font-mono text-foreground"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {/* Bottom Sheet Tab Bar (Multi-Sheet Tabs) */}
      <div className="border-t border-border bg-secondary/30 px-3 py-1 flex items-center justify-between overflow-x-auto text-xs shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto py-0.5">
          {sheets.map((sheet, index) => {
            const isActive = index === activeSheetIndex;
            return (
              <div
                key={index}
                onClick={() => setActiveSheetIndex(index)}
                className={`group flex items-center gap-1.5 px-3 py-1 rounded-t-md border-t border-x cursor-pointer transition-all ${
                  isActive
                    ? 'bg-card text-foreground font-semibold border-border shadow-xs'
                    : 'bg-transparent text-muted-foreground border-transparent hover:bg-secondary hover:text-foreground'
                }`}
              >
                <span onDoubleClick={() => handleRenameSheet(index)}>{sheet.name}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRenameSheet(index);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-secondary text-muted-foreground"
                  title="Rename sheet"
                >
                  <Edit2 className="w-2.5 h-2.5" />
                </button>
                {sheets.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSheet(index);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-secondary text-muted-foreground hover:text-rose-500"
                    title="Delete sheet"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            onClick={handleAddSheet}
            className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer ml-1"
            title="Add new sheet"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Spreadsheet Status Bar with Auto-Calculation Stats */}
      <footer className="border-t border-border bg-card px-4 py-2 text-xs text-muted-foreground flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1 font-mono">
            SUM: <strong className="text-foreground">{stats.sum}</strong>
          </span>
          <span className="flex items-center gap-1 font-mono">
            AVERAGE: <strong className="text-foreground">{stats.avg}</strong>
          </span>
          <span className="flex items-center gap-1 font-mono">
            COUNT: <strong className="text-foreground">{stats.count}</strong>
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-[11px]">
          <span>Folix Spreadsheet Studio • Multi-Sheet & Charts</span>
        </div>
      </footer>

      {/* Interactive Chart Modal */}
      {isChartModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-card border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">Interactive Chart Generator</h2>
              </div>
              <button
                onClick={() => setIsChartModalOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto max-h-[80vh]">
              {/* Chart Settings */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground mb-1 block">Chart Title</label>
                  <input
                    type="text"
                    value={chartConfig.title}
                    onChange={(e) => setChartConfig({ ...chartConfig, title: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground mb-1 block">Data Range (e.g. A1:B6)</label>
                  <input
                    type="text"
                    value={chartConfig.dataRange}
                    onChange={(e) => setChartConfig({ ...chartConfig, dataRange: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground uppercase font-mono text-xs"
                  />
                </div>
              </div>

              {/* Chart Type Picker */}
              <div>
                <label className="text-[11px] font-medium text-muted-foreground mb-1.5 block">Chart Type</label>
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { type: 'bar', label: 'Bar', icon: BarChart3 },
                    { type: 'line', label: 'Line', icon: TrendingUp },
                    { type: 'area', label: 'Area', icon: Layers },
                    { type: 'pie', label: 'Pie', icon: PieChart },
                    { type: 'doughnut', label: 'Donut', icon: CircleDot },
                  ].map((item) => (
                    <button
                      key={item.type}
                      onClick={() => setChartConfig({ ...chartConfig, type: item.type as ChartType })}
                      className={`flex flex-col items-center justify-center p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                        chartConfig.type === item.type
                          ? 'border-primary bg-primary/10 text-primary shadow-xs'
                          : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                      }`}
                    >
                      <item.icon className="w-4 h-4 mb-1" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live SVG Preview */}
              <div className="rounded-lg border border-border bg-background p-4 flex flex-col items-center justify-center min-h-55">
                <div
                  className="w-full h-56 flex items-center justify-center"
                  dangerouslySetInnerHTML={{
                    __html: generateChartSvg(extractChartData(grid, chartConfig), 480, 220),
                  }}
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-border bg-secondary/20 flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={chartConfig.hasHeaderRow}
                  onChange={(e) => setChartConfig({ ...chartConfig, hasHeaderRow: e.target.checked })}
                  className="rounded border-border text-primary"
                />
                <span>First row is header label</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const svgContent = generateChartSvg(extractChartData(grid, chartConfig), 600, 360);
                    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
                    downloadBlob(blob, `${chartConfig.title || 'chart'}.svg`);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium cursor-pointer shadow-xs transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export SVG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
