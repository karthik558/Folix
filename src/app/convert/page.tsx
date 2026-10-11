'use client';

import React, { useState, useRef, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Image as ImageIcon,
  FileText,
  Table,
  FileImage,
  ArrowRight,
  Download,
  Layers,
  FilePlus,
  Check,
  FileSpreadsheet,
  Presentation,
  Upload,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Plus,
  ArrowUpDown,
  GripVertical,
  ExternalLink,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { imagesToPdf, textToPdf, csvToPdf } from '@/lib/pdf/convert';
import { renderPdfPageToCanvas, extractTextFromPdf } from '@/lib/pdf/pdfjs-loader';
import { getPdfMetadata } from '@/lib/pdf/core';
import { createDocxFile, convertDocToPdf, convertPdfToDocx } from '@/lib/office/word';
import { convertSlidesToPdf } from '@/lib/office/slides';
import { importFromXlsx, exportToXlsx, convertSheetToPdfReport, toCellRef } from '@/lib/office/sheets';
import { fileToUint8Array, downloadUint8Array, downloadBlob, uint8ArrayToBase64 } from '@/lib/utils';
import JSZip from 'jszip';

export type ConvertMode =
  | 'pdf-to-word'
  | 'word-to-pdf'
  | 'pdf-to-excel'
  | 'excel-to-pdf'
  | 'images-to-pdf'
  | 'pdf-to-images'
  | 'pdf-to-text'
  | 'text-to-pdf'
  | 'slides-to-pdf';

function resolveMode(param: string | null): ConvertMode {
  if (!param) return 'pdf-to-word';
  const p = param.toLowerCase().trim();
  if (p === 'pdf-to-word' || p === 'pdf2word' || p === 'pdftoword') return 'pdf-to-word';
  if (p === 'word-to-pdf' || p === 'word2pdf' || p === 'wordtopdf' || p === 'word')
    return 'word-to-pdf';
  if (p === 'pdf-to-excel' || p === 'pdf2excel' || p === 'pdftoexcel') return 'pdf-to-excel';
  if (p === 'excel-to-pdf' || p === 'excel2pdf' || p === 'exceltopdf' || p === 'excel')
    return 'excel-to-pdf';
  if (p === 'images-to-pdf' || p === 'image-to-pdf' || p === 'images') return 'images-to-pdf';
  if (p === 'pdf-to-images' || p === 'pdf-to-image') return 'pdf-to-images';
  if (p === 'pdf-to-text' || p === 'pdf2text') return 'pdf-to-text';
  if (p === 'text-to-pdf' || p === 'text2pdf' || p === 'text') return 'text-to-pdf';
  if (p === 'slides-to-pdf' || p === 'powerpoint-to-pdf' || p === 'pptx-to-pdf')
    return 'slides-to-pdf';
  return 'pdf-to-word';
}

function ConvertContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawParam =
    searchParams.get('mode') || searchParams.get('tab') || searchParams.get('tool');
  const initialMode = resolveMode(rawParam);

  const [mode, setMode] = useState<ConvertMode>(initialMode);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');

  // Sync mode whenever URL query param changes
  useEffect(() => {
    const requested =
      searchParams.get('mode') || searchParams.get('tab') || searchParams.get('tool');
    if (requested) {
      setMode(resolveMode(requested));
    }
  }, [searchParams]);

  // Mode: Word to PDF state
  const [wordFile, setWordFile] = useState<{ name: string; content: string } | null>(null);

  // Mode: PDF to Word state
  const [pdfForWord, setPdfForWord] = useState<{ name: string; bytes: Uint8Array } | null>(null);

  // Mode: Excel to PDF state
  const [excelFile, setExcelFile] = useState<{ name: string; buffer: ArrayBuffer } | null>(null);

  // Mode: PDF to Excel state
  const [pdfForExcel, setPdfForExcel] = useState<{ name: string; bytes: Uint8Array } | null>(null);

  // Mode: Images to PDF state
  const [selectedImages, setSelectedImages] = useState<{ name: string; dataUrl: string }[]>([]);
  const [pageSize, setPageSize] = useState<'A4' | 'Letter' | 'Fit'>('A4');
  const [draggedImgIdx, setDraggedImgIdx] = useState<number | null>(null);
  const addMoreImagesRef = useRef<HTMLInputElement>(null);

  // Mode: PDF to Images state
  const [pdfForImages, setPdfForImages] = useState<{ name: string; bytes: Uint8Array } | null>(null);

  // Mode: Text to PDF state
  const [textInput, setTextInput] = useState('');
  const [docTitle, setDocTitle] = useState('Untitled_Document');

  // Mode: PDF to Text state
  const [extractedText, setExtractedText] = useState('');
  const [textFileName, setTextFileName] = useState('');

  const handleSelectMode = (newMode: ConvertMode) => {
    setMode(newMode);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', newMode);
      window.history.replaceState(null, '', url.toString());
    }
  };

  // --- Handlers ---

  // 1. Word (.docx / .txt) to PDF
  const handleWordSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    setIsProcessing(true);
    setProgressText('Extracting Word document structure...');

    try {
      let rawText = '';
      if (file.name.endsWith('.docx')) {
        const buffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(buffer);
        const docXml = await zip.file('word/document.xml')?.async('text');
        if (docXml) {
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(docXml, 'application/xml');
          const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
          rawText = paragraphs
            .map((p) => p.textContent?.trim())
            .filter(Boolean)
            .join('\n\n');
        }
      } else {
        rawText = await file.text();
      }

      setWordFile({
        name: file.name,
        content: rawText || 'Extracted document content ready for vector conversion.',
      });
    } catch (err) {
      console.error(err);
      alert('Could not parse Word document. Please ensure it is a valid .docx or text file.');
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  const handleConvertWordToPdf = async () => {
    if (!wordFile) return;
    setIsProcessing(true);
    setProgressText('Generating high-resolution letter PDF...');
    try {
      const pdfBytes = await convertDocToPdf({
        title: wordFile.name.replace(/\.[^/.]+$/, ''),
        content: wordFile.content,
      });
      downloadUint8Array(pdfBytes, `${wordFile.name.replace(/\.[^/.]+$/, '')}.pdf`);
    } catch (err: any) {
      alert('Error generating PDF: ' + err.message);
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // 2. PDF to Word (.docx)
  const handlePdfSelectedForWord = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfForWord({ name: file.name, bytes });
  };

  const handleConvertPdfToWord = async () => {
    if (!pdfForWord) return;
    setIsProcessing(true);
    setProgressText('Preserving layout & generating Word (.docx)...');
    try {
      const docxBytes = await convertPdfToDocx(pdfForWord.bytes);
      downloadUint8Array(docxBytes, `${pdfForWord.name.replace(/\.pdf$/i, '')}.docx`);
    } catch (err: any) {
      alert('Error converting PDF to Word: ' + err.message);
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // 3. PDF to Excel (.xlsx)
  const handlePdfSelectedForExcel = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfForExcel({ name: file.name, bytes });
  };

  const handleConvertPdfToExcel = async () => {
    if (!pdfForExcel) return;
    setIsProcessing(true);
    setProgressText('Extracting tabular data & structured text from PDF...');
    try {
      const text = await extractTextFromPdf(pdfForExcel.bytes);
      const lines = text.split('\n').filter((l) => l.trim().length > 0);

      const grid: Record<string, { value: string }> = {};
      let maxCols = 1;

      lines.forEach((line, rowIdx) => {
        let cells = line.split(/\t+/);
        if (cells.length <= 1) {
          cells = line.split(/\s{2,}/);
        }
        if (cells.length <= 1 && line.includes(',')) {
          cells = line.split(',');
        }
        maxCols = Math.max(maxCols, cells.length);
        cells.forEach((cellVal, colIdx) => {
          const key = toCellRef(colIdx, rowIdx);
          grid[key] = { value: cellVal.trim() };
        });
      });

      const xlsxBytes = exportToXlsx(
        grid,
        Math.max(lines.length, 10),
        Math.max(maxCols, 5)
      );
      downloadUint8Array(xlsxBytes, `${pdfForExcel.name.replace(/\.pdf$/i, '')}.xlsx`);
    } catch (err: any) {
      console.error(err);
      alert('Error converting PDF to Excel spreadsheet: ' + err.message);
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // 4. Excel (.xlsx / .csv) to PDF
  const handleExcelSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const buffer = await file.arrayBuffer();
    setExcelFile({ name: file.name, buffer });
  };

  const handleConvertExcelToPdf = async () => {
    if (!excelFile) return;
    setIsProcessing(true);
    setProgressText('Rendering tabular data to formatted PDF report...');
    try {
      const { grid, rows, cols } = importFromXlsx(excelFile.buffer);
      const title = excelFile.name.replace(/\.[^/.]+$/, '');
      const pdfBytes = await convertSheetToPdfReport(grid, title, rows, cols);
      downloadUint8Array(pdfBytes, `${title}_Report.pdf`);
    } catch (err: any) {
      alert('Error converting Excel sheet to PDF: ' + err.message);
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // 5. Images to PDF
  const handleImagesSelected = (files: File[]) => {
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setSelectedImages((prev) => [
            ...prev,
            { name: file.name, dataUrl: reader.result as string },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleMoveImage = (from: number, to: number) => {
    if (to < 0 || to >= selectedImages.length) return;
    setSelectedImages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  };

  const handleSortImagesAZ = () => {
    setSelectedImages((prev) =>
      [...prev].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    );
  };

  const handleReverseImages = () => {
    setSelectedImages((prev) => [...prev].reverse());
  };

  const handleConvertImagesToPdf = async () => {
    if (selectedImages.length === 0) return;
    setIsProcessing(true);
    try {
      const pdfBytes = await imagesToPdf(selectedImages, { pageSize });
      downloadUint8Array(pdfBytes, 'converted_images.pdf');
    } catch (err) {
      console.error(err);
      alert('Error generating PDF from images');
    } finally {
      setIsProcessing(false);
    }
  };

  // 6. PDF to Images
  const handlePdfSelectedForImages = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfForImages({ name: file.name, bytes });
  };

  const handleConvertPdfToImages = async () => {
    if (!pdfForImages) return;
    setIsProcessing(true);
    setProgressText('Analyzing pages...');

    try {
      const meta = await getPdfMetadata(pdfForImages.bytes);
      const zip = new JSZip();

      for (let i = 0; i < meta.pageCount; i++) {
        setProgressText(`Rendering page ${i + 1} of ${meta.pageCount}...`);
        const canvas = document.createElement('canvas');
        await renderPdfPageToCanvas(pdfForImages.bytes, i, canvas, { scale: 2.0 });

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );

        if (blob) {
          zip.file(`page_${String(i + 1).padStart(3, '0')}.png`, blob);
        }
      }

      setProgressText('Packaging into high-res ZIP archive...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `${pdfForImages.name.replace(/\.pdf$/i, '')}_images.zip`);
    } catch (err) {
      console.error(err);
      alert('Error rendering PDF pages to images');
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // 7. Text to PDF
  const handleConvertTextToPdf = async () => {
    if (!textInput.trim()) return;
    setIsProcessing(true);
    try {
      const cleanDocTitle = docTitle.trim() || 'Untitled_Document';
      const pdfBytes = await textToPdf(textInput, { title: cleanDocTitle, includeTitleHeader: false });
      downloadUint8Array(pdfBytes, `${cleanDocTitle.toLowerCase().replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error(err);
      alert('Error generating PDF from text');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenTextPdfInEditor = async () => {
    if (!textInput.trim()) return;
    setIsProcessing(true);
    setProgressText('Generating clean PDF & opening editor...');
    try {
      const cleanDocTitle = docTitle.trim() || 'Untitled_Document';
      const filename = `${cleanDocTitle.toLowerCase().replace(/\s+/g, '_')}.pdf`;
      const pdfBytes = await textToPdf(textInput, { title: cleanDocTitle, includeTitleHeader: false });
      const base64 = uint8ArrayToBase64(pdfBytes);
      const payload = JSON.stringify({ bytes: base64, name: filename });
      try {
        sessionStorage.setItem('folix_open_document', payload);
        localStorage.setItem('folix_open_document', payload);
      } catch (storageErr) {
        console.warn('Storage quota issue:', storageErr);
      }
      const newWin = window.open('/editor', '_blank');
      if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
        router.push('/editor');
      }
    } catch (err) {
      console.error(err);
      alert('Error opening PDF in editor');
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // 8. PDF to Text
  const handlePdfSelectedForText = async (files: File[]) => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setProgressText('Extracting text layer...');
    try {
      setTextFileName(files[0].name);
      const bytes = await fileToUint8Array(files[0]);
      const text = await extractTextFromPdf(bytes);
      setExtractedText(text);
    } catch (err) {
      console.error(err);
      alert('Could not extract text from PDF');
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  const navModes: { id: ConvertMode; label: string; icon: React.ElementType }[] = [
    { id: 'pdf-to-word', label: 'PDF to Word (.docx)', icon: FileText },
    { id: 'word-to-pdf', label: 'Word to PDF', icon: FileText },
    { id: 'pdf-to-excel', label: 'PDF to Excel (.xlsx)', icon: Table },
    { id: 'excel-to-pdf', label: 'Excel to PDF', icon: FileSpreadsheet },
    { id: 'images-to-pdf', label: 'Images to PDF', icon: ImageIcon },
    { id: 'pdf-to-images', label: 'PDF to Images (ZIP)', icon: FileImage },
    { id: 'pdf-to-text', label: 'PDF to Text', icon: FileText },
    { id: 'text-to-pdf', label: 'Text to PDF', icon: FileText },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">

      {/* Header */}
      <div className="pb-4 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          Universal Office & PDF Converter
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Convert seamlessly between Word (.docx), Excel (.xlsx), Images, and PDF with exact typography preservation and zero cloud upload.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {navModes.map((m) => {
          const Icon = m.icon;
          const isActive = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => handleSelectMode(m.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                isActive
                  ? 'bg-primary text-white shadow-xs font-semibold'
                  : 'bg-secondary/70 hover:bg-secondary text-muted-foreground hover:text-foreground border border-border'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mode Workspace */}
      <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-6">
        {/* 1. PDF to Word */}
        {mode === 'pdf-to-word' && (
          <div className="space-y-4">
            {!pdfForWord ? (
              <DropZone
                onFilesSelected={handlePdfSelectedForWord}
                accept="application/pdf"
                title="Select PDF document to convert to Word (.docx)"
                subtitle="Generates native Microsoft Word (.docx) files without formatting breaks"
                buttonText="Choose PDF Document"
              />
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-foreground">{pdfForWord.name}</div>
                    <div className="text-muted-foreground">Ready for OpenXML Word (.docx) generation</div>
                  </div>
                  <button
                    onClick={() => setPdfForWord(null)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change File
                  </button>
                </div>

                <button
                  onClick={handleConvertPdfToWord}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>{progressText || 'Convert to Word Document (.docx)'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 2. Word to PDF */}
        {mode === 'word-to-pdf' && (
          <div className="space-y-4">
            {!wordFile ? (
              <DropZone
                onFilesSelected={handleWordSelected}
                accept=".docx,.txt,.md,.rtf"
                title="Select Word document (.docx) or text file"
                subtitle="Preserves letter spacing, headings, and paragraph margins"
                buttonText="Choose Word File"
              />
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-foreground">{wordFile.name}</div>
                    <div className="text-muted-foreground">Ready for high-resolution vector PDF conversion</div>
                  </div>
                  <button
                    onClick={() => setWordFile(null)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change File
                  </button>
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1">
                    Extracted Text Preview:
                  </label>
                  <textarea
                    rows={6}
                    value={wordFile.content}
                    onChange={(e) => setWordFile({ ...wordFile, content: e.target.value })}
                    className="w-full p-3 rounded-md border border-border bg-secondary/30 text-xs font-serif text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  />
                </div>

                <button
                  onClick={handleConvertWordToPdf}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>{progressText || 'Convert to Letter PDF'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3. PDF to Excel */}
        {mode === 'pdf-to-excel' && (
          <div className="space-y-4">
            {!pdfForExcel ? (
              <DropZone
                onFilesSelected={handlePdfSelectedForExcel}
                accept="application/pdf"
                title="Select PDF document to convert to Excel (.xlsx)"
                subtitle="Extracts tables, rows, and structured cells into an editable spreadsheet"
                buttonText="Choose PDF Document"
              />
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-foreground">{pdfForExcel.name}</div>
                    <div className="text-muted-foreground">Ready for Excel spreadsheet extraction</div>
                  </div>
                  <button
                    onClick={() => setPdfForExcel(null)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change File
                  </button>
                </div>

                <button
                  onClick={handleConvertPdfToExcel}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>{progressText || 'Convert to Excel Spreadsheet (.xlsx)'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 4. Excel to PDF */}
        {mode === 'excel-to-pdf' && (
          <div className="space-y-4">
            {!excelFile ? (
              <DropZone
                onFilesSelected={handleExcelSelected}
                accept=".xlsx,.xls,.csv"
                title="Select Excel (.xlsx) or CSV file"
                subtitle="Calculates formulas and generates formatted PDF table reports"
                buttonText="Choose Spreadsheet"
              />
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-foreground">{excelFile.name}</div>
                    <div className="text-muted-foreground">Tabular workbook loaded</div>
                  </div>
                  <button
                    onClick={() => setExcelFile(null)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change File
                  </button>
                </div>

                <button
                  onClick={handleConvertExcelToPdf}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>{progressText || 'Generate PDF Table Report'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 5. Images to PDF */}
        {mode === 'images-to-pdf' && (
          <div className="space-y-6">
            <DropZone
              onFilesSelected={handleImagesSelected}
              accept="image/png, image/jpeg, image/webp"
              multiple={true}
              title="Select JPG, PNG, or WebP images"
              subtitle="Drag multiple images to combine into a unified multi-page PDF"
            />

            {selectedImages.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-border">
                <input
                  type="file"
                  ref={addMoreImagesRef}
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleImagesSelected(Array.from(e.target.files));
                      e.target.value = '';
                    }
                  }}
                  multiple
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      Selected Images ({selectedImages.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => addMoreImagesRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-secondary hover:bg-secondary/80 border border-border text-[11px] font-medium text-foreground transition-colors"
                    >
                      <Plus className="w-3 h-3 text-primary" />
                      <span>Add More</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSortImagesAZ}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-secondary hover:bg-secondary/80 border border-border text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <ArrowUpDown className="w-3 h-3" />
                      <span>Sort A-Z</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReverseImages}
                      className="px-2 py-1 rounded bg-secondary hover:bg-secondary/80 border border-border text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <span>Reverse</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedImages([])}
                      className="text-[11px] text-muted-foreground hover:text-destructive px-1 py-1 transition-colors"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-muted-foreground font-medium text-[11px]">
                      Page Size:
                    </label>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(e.target.value as any)}
                      className="px-2 py-1 rounded-md border border-border bg-secondary text-foreground text-xs"
                    >
                      <option value="A4">A4 Standard</option>
                      <option value="Letter">US Letter</option>
                      <option value="Fit">Fit to Image Size</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {selectedImages.map((img, idx) => (
                    <div
                      key={idx}
                      draggable
                      onDragStart={() => setDraggedImgIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedImgIdx !== null && draggedImgIdx !== idx) {
                          handleMoveImage(draggedImgIdx, idx);
                        }
                        setDraggedImgIdx(null);
                      }}
                      className={`group relative rounded-lg border bg-card p-2 flex flex-col justify-between transition-all duration-150 ${
                        draggedImgIdx === idx
                          ? 'border-primary opacity-50 shadow-md'
                          : 'border-border hover:border-primary/50 hover:shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold text-[10px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Remove image"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="aspect-square rounded-md border border-border/60 overflow-hidden bg-secondary relative mb-1.5">
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="w-full h-full object-cover pointer-events-none"
                        />
                      </div>

                      <p
                        className="text-[10px] font-medium text-foreground truncate mb-1.5"
                        title={img.name}
                      >
                        {img.name}
                      </p>

                      <div className="pt-1.5 border-t border-border/60 flex items-center justify-between text-muted-foreground">
                        <button
                          type="button"
                          onClick={() => handleMoveImage(idx, idx - 1)}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-secondary hover:text-foreground disabled:opacity-20 transition-colors"
                          title="Move left"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <div
                          className="cursor-grab text-muted-foreground/60 hover:text-foreground"
                          title="Drag to rearrange"
                        >
                          <GripVertical className="w-3 h-3" />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleMoveImage(idx, idx + 1)}
                          disabled={idx === selectedImages.length - 1}
                          className="p-1 rounded hover:bg-secondary hover:text-foreground disabled:opacity-20 transition-colors"
                          title="Move right"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleConvertImagesToPdf}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {isProcessing
                      ? 'Generating PDF...'
                      : `Generate Multi-Page PDF (${selectedImages.length} images)`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 6. PDF to Images */}
        {mode === 'pdf-to-images' && (
          <div className="space-y-6">
            {!pdfForImages ? (
              <DropZone
                onFilesSelected={handlePdfSelectedForImages}
                title="Select PDF document to extract images"
                subtitle="Renders each page into high-resolution PNG and bundles into a ZIP"
              />
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-foreground">{pdfForImages.name}</div>
                    <div className="text-muted-foreground">Ready for multi-page image export</div>
                  </div>
                  <button
                    onClick={() => setPdfForImages(null)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change File
                  </button>
                </div>

                <button
                  onClick={handleConvertPdfToImages}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>{progressText || 'Extract All Pages as PNG (ZIP)'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 7. PDF to Text */}
        {mode === 'pdf-to-text' && (
          <div className="space-y-4">
            <DropZone
              onFilesSelected={handlePdfSelectedForText}
              accept="application/pdf"
              title="Select PDF to extract raw text"
              subtitle="Parses vector text streams and reconstructs paragraphs"
            />

            {extractedText && (
              <div className="space-y-4 pt-4 border-t border-border">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Extracted Text Content</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(extractedText);
                      alert('Copied extracted text to clipboard!');
                    }}
                    className="text-primary hover:underline text-xs"
                  >
                    Copy to Clipboard
                  </button>
                </div>

                <textarea
                  rows={8}
                  readOnly
                  value={extractedText}
                  className="w-full p-3 rounded-md border border-border bg-secondary/30 text-xs font-mono text-foreground outline-none"
                />

                <button
                  onClick={() => {
                    const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
                    downloadBlob(
                      blob,
                      `${(textFileName || 'extracted_document').replace(/\.pdf$/i, '')}.txt`
                    );
                  }}
                  className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Text (.txt)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 8. Text to PDF */}
        {mode === 'text-to-pdf' && (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Document / File Name:</label>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g. My_Document"
                className="w-full px-3 py-1.5 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Body Text Content:</label>
              <textarea
                rows={10}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type or paste your text content here. It will automatically flow cleanly into structured PDF pages with Helvetica typography..."
                className="w-full p-3 rounded-md border border-border bg-secondary/30 text-xs font-mono text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={handleConvertTextToPdf}
                disabled={isProcessing || !textInput.trim()}
                className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Generate & Download PDF</span>
              </button>

              <button
                onClick={handleOpenTextPdfInEditor}
                disabled={isProcessing || !textInput.trim()}
                className="px-4 py-2 rounded-md bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-semibold shadow-xs flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 text-primary" />
                <span>Open & Edit in Editor (New Window)</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ConvertPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">
          <div className="h-4 w-28 bg-secondary/60 rounded animate-pulse" />
          <div className="h-10 w-72 bg-secondary/60 rounded animate-pulse" />
          <div className="h-48 bg-card border border-border rounded-lg animate-pulse" />
        </div>
      }
    >
      <ConvertContent />
    </Suspense>
  );
}
