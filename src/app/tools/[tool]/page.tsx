'use client';

import { showNotice } from '@/components/common/AppDialog';
import { Dropdown } from '@/components/common/Dropdown';
import React, { useState, useRef, useEffect, use } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Layers,
  Split,
  RotateCw,
  Trash2,
  FileOutput,
  Minimize2,
  Stamp,
  Hash,
  Lock,
  EyeOff,
  ShieldCheck,
  SearchCode,
  Download,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  FileText,
  Image as ImageIcon,
  Files,
  ExternalLink,
  MoveLeft,
  MoveRight,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { TOOLS } from '@/lib/toolsData';
import {
  mergePdfs,
  splitPdf,
  rotatePages,
  deletePages,
  extractPages,
  parsePageRangeString,
  combineFilesToPdf,
  CombineItemInput,
} from '@/lib/pdf/organize';
import { compressPdf } from '@/lib/pdf/compress';
import { addWatermark, addPageNumbers } from '@/lib/pdf/annotations';
import { inspectPdf } from '@/lib/pdf/inspect';
import { sanitizePdfMetadata, getPdfMetadata } from '@/lib/pdf/core';
import { renderPdfPageToCanvas, extractTextFromPdf } from '@/lib/pdf/pdfjs-loader';

import { protectPdf } from '@/lib/pdf/protect';
import { convertPdfToDocx } from '@/lib/office/word';
import { exportToXlsx, toCellRef } from '@/lib/office/sheets';
import { fileToUint8Array, downloadUint8Array, downloadBlob, formatFileSize } from '@/lib/utils';
import JSZip from 'jszip';

interface ToolPageProps {
  params: Promise<{ tool: string }>;
}

export interface CombineCard {
  id: string;
  file: File;
  name: string;
  size: number;
  type: 'pdf' | 'image';
  previewUrl?: string;
  pageCount?: number;
}

async function fileToCompatibleImage(
  file: File
): Promise<{ bytes: Uint8Array; dataUrl?: string; mimeType: string }> {
  const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
  const isJpg = file.type === 'image/jpeg' || /\.(jpe?g)$/i.test(file.name);

  if (isPng || isJpg) {
    const bytes = await fileToUint8Array(file);
    return { bytes, mimeType: isPng ? 'image/png' : 'image/jpeg' };
  }

  // For WebP or other formats, convert to PNG data URL via canvas
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        resolve({ bytes: new Uint8Array(), dataUrl, mimeType: 'image/png' });
      } else {
        fileToUint8Array(file)
          .then((bytes) => resolve({ bytes, mimeType: file.type }))
          .catch(reject);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      fileToUint8Array(file)
        .then((bytes) => resolve({ bytes, mimeType: file.type }))
        .catch(reject);
    };
    img.src = objUrl;
  });
}

export default function StandaloneToolPage({ params }: ToolPageProps) {
  const resolvedParams = use(params);
  const toolId = resolvedParams.tool;
  const toolDef = TOOLS.find((t) => t.id === toolId);

  // States
  const [files, setFiles] = useState<File[]>([]);
  const [combineCards, setCombineCards] = useState<CombineCard[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Combine Settings
  const [imagePageSize, setImagePageSize] = useState<'A4' | 'Letter' | 'Fit'>('A4');
  const [imageMargin, setImageMargin] = useState<number>(20);
  const addFilesInputRef = useRef<HTMLInputElement>(null);

  // Specific Tool Settings
  const [outputFileName, setOutputFileName] = useState('');
  const [splitRange, setSplitRange] = useState(toolId === 'split-pdf' ? 'all' : '1');
  const [rotationAngle, setRotationAngle] = useState(90);
  const [deletePagesInput, setDeletePagesInput] = useState('1');
  const [compressPreset, setCompressPreset] = useState<'light' | 'balanced' | 'extreme'>('balanced');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.25);
  const [pageNumberPos, setPageNumberPos] = useState<
    'bottom-center' | 'bottom-right' | 'top-center'
  >('bottom-center');
  const [inspectionReport, setInspectionReport] = useState<any | null>(null);
  const [cropMargin, setCropMargin] = useState(18);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [lockPermissions, setLockPermissions] = useState(true);

  if (!toolDef) {
    notFound();
  }

  // If this tool belongs to the universal converter or another dedicated studio, redirect
  useEffect(() => {
    if (toolDef && toolDef.path && !toolDef.path.startsWith('/tools/')) {
      window.location.replace(toolDef.path);
    }
  }, [toolDef]);

  const isCombineMode = toolId === 'merge-pdf' || toolId === 'images-to-pdf';

  // Process incoming files into combine cards
  const processFilesToCards = async (newFiles: File[], append = false) => {
    setIsProcessing(true);
    const newCards: CombineCard[] = [];

    for (let i = 0; i < newFiles.length; i++) {
      const f = newFiles[i];
      const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
      const isImg =
        f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(f.name);

      const id = `card_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`;
      let previewUrl: string | undefined = undefined;
      let pageCount: number | undefined = undefined;

      if (isImg) {
        previewUrl = URL.createObjectURL(f);
      } else if (isPdf) {
        try {
          const bytes = await fileToUint8Array(f);
          const meta = await getPdfMetadata(bytes);
          pageCount = meta.pageCount;
          // Render page 1 thumbnail
          const canvas = document.createElement('canvas');
          await renderPdfPageToCanvas(bytes, 0, canvas, { scale: 0.35 });
          previewUrl = canvas.toDataURL('image/jpeg', 0.65);
        } catch {
          // Fallback if rendering fails
        }
      }

      newCards.push({
        id,
        file: f,
        name: f.name,
        size: f.size,
        type: isPdf ? 'pdf' : 'image',
        previewUrl,
        pageCount,
      });
    }

    if (append) {
      setCombineCards((prev) => [...prev, ...newCards]);
    } else {
      setCombineCards(newCards);
      if (newFiles.length > 0 && !outputFileName) {
        setOutputFileName(
          toolId === 'images-to-pdf'
            ? 'combined_images.pdf'
            : newFiles[0].name.replace(/\.[^/.]+$/, '') + '_combined.pdf'
        );
      }
    }
    setIsProcessing(false);
  };

  const handleFilesSelected = (newFiles: File[]) => {
    setFiles(newFiles);
    setOutputFileName(newFiles[0]?.name || '');
    setResultMsg(null);
    setInspectionReport(null);

    if (isCombineMode) {
      processFilesToCards(newFiles, false);
    }
  };

  const handleAddMoreFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const added = Array.from(e.target.files);
      processFilesToCards(added, true);
      e.target.value = '';
    }
  };

  const handleMoveCard = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= combineCards.length) return;
    setCombineCards((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleRemoveCard = (id: string) => {
    setCombineCards((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSortAZ = () => {
    setCombineCards((prev) =>
      [...prev].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    );
  };

  const handleReverseCards = () => {
    setCombineCards((prev) => [...prev].reverse());
  };

  const handleExecuteCombine = async () => {
    if (combineCards.length === 0) return;
    setIsProcessing(true);
    setResultMsg(null);

    try {
      const inputs: CombineItemInput[] = [];

      for (const card of combineCards) {
        if (card.type === 'pdf') {
          const bytes = await fileToUint8Array(card.file);
          inputs.push({
            name: card.name,
            type: 'pdf',
            bytes,
          });
        } else {
          const processed = await fileToCompatibleImage(card.file);
          inputs.push({
            name: card.name,
            type: 'image',
            bytes: processed.bytes,
            dataUrl: processed.dataUrl,
            mimeType: processed.mimeType,
          });
        }
      }

      const mergedBytes = await combineFilesToPdf(inputs, {
        imagePageSize,
        imageMargin,
      });

      const finalName = outputFileName.trim().endsWith('.pdf')
        ? outputFileName.trim()
        : `${outputFileName.trim() || 'combined_document'}.pdf`;

      downloadUint8Array(mergedBytes, finalName);
      setResultMsg(
        `Successfully merged ${combineCards.length} files into unified PDF "${finalName}"!`
      );
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      console.error(err);
      showNotice('Error combining files: ' + (err?.message || 'unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  const executeAction = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setResultMsg(null);

    const finalName = (outputFileName.trim() || files[0].name).replace(/(\.pdf)?$/i, '.pdf');

    try {
      if (toolId === 'crop-pages') {
        const { PDFDocument } = await import('pdf-lib');
        const doc = await PDFDocument.load(await fileToUint8Array(files[0]));
        for (const page of doc.getPages()) {
          const { x, y, width, height } = page.getCropBox();
          if (!(cropMargin > 0 && cropMargin * 2 < Math.min(width, height))) throw new Error('Enter a smaller positive margin.');
          page.setCropBox(x + cropMargin, y + cropMargin, width - 2 * cropMargin, height - 2 * cropMargin);
        }
        downloadUint8Array(await doc.save(), finalName);
        setResultMsg('Trimmed the visible margins on all pages.');
      } else if (toolId === 'unlock-pdf') {
        if (!passwordInput) throw new Error('Enter the current password.');
        const { PDFDocument } = await import('@cantoo/pdf-lib');
        const doc = await PDFDocument.load(await fileToUint8Array(files[0]), { password: passwordInput });
        downloadUint8Array(await doc.save(), finalName);
        setPasswordInput('');
        setResultMsg('Saved an unencrypted copy.');
      } else if (toolId === 'split-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const splits = await splitPdf(bytes, splitRange);
        if (splits.length === 1) {
          downloadUint8Array(splits[0].bytes, finalName);
        } else {
          const zip = new JSZip();
          splits.forEach((s) => zip.file(s.filename, s.bytes));
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          downloadBlob(zipBlob, finalName.replace(/\.pdf$/i, '') + '.zip');
        }
        setResultMsg(`Split into ${splits.length} files successfully!`);
      } else if (toolId === 'rotate-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const { pageCount } = await getPdfMetadata(bytes);
        const rotated = await rotatePages(bytes, Object.fromEntries(
          Array.from({ length: pageCount }, (_, i) => [i, rotationAngle])
        ));
        downloadUint8Array(rotated, finalName);
        setResultMsg(`Document pages rotated by ${rotationAngle}°!`);
      } else if (toolId === 'delete-pages') {
        const bytes = await fileToUint8Array(files[0]);
        const indices = parsePageRangeString(deletePagesInput, (await getPdfMetadata(bytes)).pageCount);
        if (!indices.length) throw new Error('Choose pages in this document.');
        const updated = await deletePages(bytes, indices);
        downloadUint8Array(updated, finalName);
        setResultMsg(`Removed specified pages!`);
      } else if (toolId === 'extract-pages') {
        const bytes = await fileToUint8Array(files[0]);
        const indices = parsePageRangeString(splitRange, (await getPdfMetadata(bytes)).pageCount);
        if (!indices.length) throw new Error('Choose pages in this document.');
        const extracted = await extractPages(bytes, indices);
        downloadUint8Array(extracted, finalName);
        setResultMsg(`Extracted selected pages into new PDF!`);
      } else if (toolId === 'pdf-to-images') {
        const bytes = await fileToUint8Array(files[0]);
        const meta = await getPdfMetadata(bytes);
        const zip = new JSZip();
        for (let i = 0; i < meta.pageCount; i++) {
          const canvas = document.createElement('canvas');
          await renderPdfPageToCanvas(bytes, i, canvas, { scale: 2.0 });
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/png')
          );
          if (blob) {
            zip.file(`page_${String(i + 1).padStart(3, '0')}.png`, blob);
          }
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(zipBlob, `${files[0].name.replace(/\.pdf$/i, '')}_images.zip`);
        setResultMsg(`Extracted ${meta.pageCount} pages as PNG images archive!`);
      } else if (toolId === 'pdf-to-text') {
        const bytes = await fileToUint8Array(files[0]);
        const text = await extractTextFromPdf(bytes);
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        downloadBlob(blob, `${files[0].name.replace(/\.pdf$/i, '')}.txt`);
        setResultMsg(`Extracted text layer successfully!`);
      } else if (toolId === 'pdf-to-word') {
        const bytes = await fileToUint8Array(files[0]);
        const docxBytes = await convertPdfToDocx(bytes);
        downloadUint8Array(docxBytes, `${files[0].name.replace(/\.pdf$/i, '')}.docx`);
        setResultMsg(`Converted PDF to Word (.docx) preserving layout and formatting!`);
      } else if (toolId === 'pdf-to-excel') {
        const bytes = await fileToUint8Array(files[0]);
        const text = await extractTextFromPdf(bytes);
        const lines = text.split('\n').filter((l) => l.trim().length > 0);
        const grid: Record<string, { value: string }> = {};
        let maxCols = 1;
        lines.forEach((line, rowIdx) => {
          let cells = line.split(/\t+/);
          if (cells.length <= 1) cells = line.split(/\s{2,}/);
          if (cells.length <= 1 && line.includes(',')) cells = line.split(',');
          maxCols = Math.max(maxCols, cells.length);
          cells.forEach((cellVal, colIdx) => {
            const key = toCellRef(colIdx, rowIdx);
            grid[key] = { value: cellVal.trim() };
          });
        });
        const xlsxBytes = exportToXlsx(grid, Math.max(lines.length, 10), Math.max(maxCols, 5));
        downloadUint8Array(xlsxBytes, `${files[0].name.replace(/\.pdf$/i, '')}.xlsx`);
        setResultMsg(`Extracted data to Excel (.xlsx) spreadsheet successfully!`);
      } else if (toolId === 'compress-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const res = await compressPdf(bytes, compressPreset);
        downloadUint8Array(res.outputBytes, finalName);
        setResultMsg(
          res.isReduced
            ? `Compressed from ${formatFileSize(res.originalSize)} to ${formatFileSize(
                res.compressedSize
              )} (-${res.reductionPercentage}%)!`
            : `This preset did not reduce the size. Downloaded the original PDF.`
        );
      } else if (toolId === 'watermark-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const watermarked = await addWatermark(bytes, {
          text: watermarkText,
          opacity: watermarkOpacity,
        });
        downloadUint8Array(watermarked, finalName);
        setResultMsg(`Watermark applied successfully!`);
      } else if (toolId === 'page-numbers') {
        const bytes = await fileToUint8Array(files[0]);
        const numbered = await addPageNumbers(bytes, { position: pageNumberPos });
        downloadUint8Array(numbered, finalName);
        setResultMsg(`Page numbers inserted!`);
      } else if (toolId === 'inspect-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const report = await inspectPdf(bytes);
        setInspectionReport(report);
        setResultMsg('Inspection completed!');
      } else if (toolId === 'sanitize-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const sanitized = await sanitizePdfMetadata(bytes);
        downloadUint8Array(sanitized, finalName);
        setResultMsg('Document metadata stripped and sanitized!');
      } else if (toolId === 'protect-pdf') {
        if (!passwordInput || passwordInput.trim() === '') {
          showNotice('Please enter a password to protect the document');
          setIsProcessing(false);
          return;
        }
        if (passwordInput !== confirmPassword) {
          showNotice('Passwords do not match. Please verify your password.');
          setIsProcessing(false);
          return;
        }
        const bytes = await fileToUint8Array(files[0]);
        const protectedBytes = await protectPdf(bytes, {
          userPassword: passwordInput,
          allowModifying: !lockPermissions,
          allowCopying: !lockPermissions,
          allowPrinting: !lockPermissions,
        });
        downloadUint8Array(protectedBytes, finalName);
        setResultMsg('Document secured with cryptographic password lock!');
      }
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      console.error(err);
      showNotice('Error executing operation: ' + (err?.message || 'unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">

      {/* Tool Header */}
      <div className="pb-4 border-b border-border space-y-1">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            {toolDef.title}
          </h1>
          {toolDef.badge && (
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-accent text-primary border border-border font-medium">
              {toolDef.badge}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{toolDef.description}</p>
      </div>

      {/* COMBINE & MERGE WORKSPACE (for merge-pdf and images-to-pdf) */}
      {isCombineMode ? (
        combineCards.length === 0 ? (
          <DropZone
            onFilesSelected={handleFilesSelected}
            multiple={true}
            accept=".pdf,image/png,image/jpeg,image/webp"
            title={
              toolId === 'images-to-pdf'
                ? 'Drop JPG, PNG, or WebP images to combine'
                : 'Drop PDF documents & Images to combine'
            }
            subtitle="Visually rearrange order before merging into a unified PDF • 100% private in browser"
          />
        ) : (
          <div className="bg-card border border-border rounded-lg p-5 sm:p-6 shadow-2xs space-y-6">
            {/* Top Sequence Controls Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Document Sequence ({combineCards.length} items)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Total Size:{' '}
                  {formatFileSize(combineCards.reduce((acc, c) => acc + c.size, 0))}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Hidden File Input for Add More */}
                <input
                  type="file"
                  ref={addFilesInputRef}
                  onChange={handleAddMoreFiles}
                  multiple
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => addFilesInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-foreground transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-primary" />
                  <span>Add Files</span>
                </button>

                <button
                  type="button"
                  onClick={handleSortAZ}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  title="Sort by file name alphabetically"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>Sort A-Z</span>
                </button>

                <button
                  type="button"
                  onClick={handleReverseCards}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  title="Reverse sequence order"
                >
                  <span>Reverse</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCombineCards([]);
                    setFiles([]);
                    setResultMsg(null);
                  }}
                  className="text-xs text-muted-foreground hover:text-destructive px-2 py-1.5 transition-colors"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Rearrangeable Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {combineCards.map((card, idx) => (
                <div
                  key={card.id}
                  draggable
                  onDragStart={() => setDraggedIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedIndex !== null && draggedIndex !== idx) {
                      handleMoveCard(draggedIndex, idx);
                    }
                    setDraggedIndex(null);
                  }}
                  className={`group relative rounded-lg border bg-card/60 p-2.5 flex flex-col justify-between transition-all duration-150 ${
                    draggedIndex === idx
                      ? 'border-primary opacity-50 shadow-md'
                      : 'border-border hover:border-primary/50 hover:shadow-xs'
                  }`}
                >
                  {/* Top Bar: Sequence # & Delete */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold text-[11px] flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-secondary text-muted-foreground uppercase">
                        {card.type === 'pdf'
                          ? `PDF ${card.pageCount ? `• ${card.pageCount}p` : ''}`
                          : 'IMG'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveCard(card.id)}
                      className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      title="Remove from combine list"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Visual Preview */}
                  <div className="aspect-4/3 w-full bg-secondary/50 rounded-md border border-border/60 overflow-hidden flex items-center justify-center relative shadow-inner mb-2">
                    {card.previewUrl ? (
                      <img
                        src={card.previewUrl}
                        alt={card.name}
                        className="w-full h-full object-contain pointer-events-none p-1"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-muted-foreground p-2 text-center">
                        {card.type === 'pdf' ? (
                          <FileText className="w-6 h-6 mb-1 text-primary" />
                        ) : (
                          <ImageIcon className="w-6 h-6 mb-1 text-primary" />
                        )}
                        <span className="text-[10px] truncate max-w-22.5">
                          {card.type.toUpperCase()}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Title & Size */}
                  <div className="space-y-0.5 mb-2.5">
                    <p
                      className="text-xs font-semibold text-foreground truncate"
                      title={card.name}
                    >
                      {card.name}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatFileSize(card.size)}
                    </p>
                  </div>

                  {/* Rearrange Action Footer */}
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between text-muted-foreground">
                    <button
                      type="button"
                      onClick={() => handleMoveCard(idx, idx - 1)}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-secondary hover:text-foreground disabled:opacity-20 transition-colors"
                      title="Move earlier in document"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div
                      className="cursor-grab text-muted-foreground/60 hover:text-foreground flex items-center"
                      title="Drag to rearrange"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleMoveCard(idx, idx + 1)}
                      disabled={idx === combineCards.length - 1}
                      className="p-1 rounded hover:bg-secondary hover:text-foreground disabled:opacity-20 transition-colors"
                      title="Move later in document"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Combine Options Configuration */}
            <div className="p-4 rounded-lg bg-secondary/30 border border-border space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Output File Name */}
                <div className="space-y-1.5 sm:col-span-1">
                  <label className="text-xs font-semibold text-foreground block">
                    Save Output As:
                  </label>
                  <input
                    type="text"
                    value={outputFileName}
                    onChange={(e) => setOutputFileName(e.target.value)}
                    placeholder="combined_document.pdf"
                    className="w-full px-3 py-1.5 rounded-md border border-border bg-secondary/50 text-xs font-mono text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  />
                </div>

                {/* Image Page Size */}
                <div className="space-y-1.5 sm:col-span-1">
                  <label className="text-xs font-semibold text-foreground block">
                    Image Page Layout:
                  </label>
                  <Dropdown
                    label="Image page size"
                    value={imagePageSize}
                    onValueChange={(value) => setImagePageSize(value as typeof imagePageSize)}
                    className="w-full px-3 py-1.5 rounded-md border border-border bg-secondary/50 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    options={[
                      { value: "A4", label: "A4 Standard (210 × 297 mm)" },
                      { value: "Letter", label: "US Letter (8.5 × 11 in)" },
                      { value: "Fit", label: "Fit to Image Size" },
                    ]}
                  />
                </div>

                {/* Image Margin */}
                <div className="space-y-1.5 sm:col-span-1">
                  <label className="text-xs font-semibold text-foreground block">
                    Image Margins:
                  </label>
                  <Dropdown
                    label="Image margin"
                    value={imageMargin}
                    onValueChange={(value) => setImageMargin(Number(value))}
                    className="w-full px-3 py-1.5 rounded-md border border-border bg-secondary/50 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    options={[
                      { value: "20", label: "Standard Margins (20pt)" },
                      { value: "10", label: "Compact Margins (10pt)" },
                      { value: "0", label: "Full Bleed (0pt)" },
                      { value: "40", label: "Wide Margins (40pt)" },
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* Primary Action Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs text-muted-foreground">
                Rearranged sequence will be compiled into 1 continuous PDF.
              </div>

              <button
                type="button"
                onClick={handleExecuteCombine}
                disabled={isProcessing || combineCards.length === 0}
                className="px-5 py-2.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs flex items-center gap-2 transition-all disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>
                  {isProcessing
                    ? 'Combining Document...'
                    : `Combine ${combineCards.length} Files into PDF`}
                </span>
              </button>
            </div>

            {/* Result Success Alert */}
            {resultMsg && (
              <div className="p-4 rounded-md bg-accent/40 border border-border text-foreground text-xs space-y-2">
                <div className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-primary" />
                  <span>{resultMsg}</span>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <Link
                    href="/organize"
                    className="text-primary hover:underline font-semibold flex items-center gap-1"
                  >
                    <span>Organize Pages Further</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                  <span className="text-muted-foreground">•</span>
                  <Link
                    href="/editor"
                    className="text-primary hover:underline font-semibold flex items-center gap-1"
                  >
                    <span>Edit in PDF Studio</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        )
      ) : (
        /* STANDARD TOOLS WORKSPACE (Split, Rotate, Compress, Watermark, etc.) */
        files.length === 0 ? (
          <DropZone
            onFilesSelected={handleFilesSelected}
            multiple={false}
            title={`Select document for ${toolDef.title}`}
            subtitle="Processed 100% locally with zero server upload"
          />
        ) : (
          <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-6">
            {/* File info */}
            <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-foreground">
                  {files[0].name}
                </span>
                <span className="text-muted-foreground ml-2">
                  ({formatFileSize(files[0].size)})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFiles([])}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                Change File
              </button>
            </div>

            {toolId !== 'inspect-pdf' && <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                <span>Save Output As:</span>
                <span className="text-[11px] text-muted-foreground font-normal">
                  Original format preserved
                </span>
              </label>
              <input
                type="text"
                value={outputFileName}
                onChange={(e) => setOutputFileName(e.target.value)}
                placeholder={files[0]?.name || 'document.pdf'}
                className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs font-mono text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
              />
            </div>}

            {/* Tool specific configurations */}
            {(toolId === 'split-pdf' || toolId === 'extract-pages') && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  {toolId === 'split-pdf' ? 'Separate files with a semicolon (1-2; 3), or enter all for individual pages' : 'Pages to extract (1-2, 4)'}
                </label>
                <input
                  type="text"
                  value={splitRange}
                  onChange={(e) => setSplitRange(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                />
              </div>
            )}

            {toolId === 'rotate-pdf' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  Rotate all pages clockwise
                </label>
                <div className="flex gap-2">
                  {[90, 180, 270].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => setRotationAngle(deg)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                        rotationAngle === deg
                          ? 'border-primary bg-accent/40 text-primary'
                          : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {deg}° Clockwise
                    </button>
                  ))}
                </div>
              </div>
            )}

            {toolId === 'delete-pages' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  Page numbers to delete (e.g. &quot;1, 3, 5&quot;):
                </label>
                <input
                  type="text"
                  value={deletePagesInput}
                  onChange={(e) => setDeletePagesInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                />
              </div>
            )}

            {toolId === 'compress-pdf' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  Compression Preset:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['light', 'balanced', 'extreme'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCompressPreset(preset)}
                      className={`p-2.5 rounded-md border text-center text-xs font-medium capitalize transition-colors ${
                        compressPreset === preset
                          ? 'border-primary bg-accent/40 text-primary'
                          : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {compressPreset === 'extreme'
                    ? 'May turn pages into JPEG images, losing selectable text, links and interactive fields. Keep your original.'
                    : compressPreset === 'balanced'
                      ? 'Compress objects and remove author and keyword metadata.'
                      : 'Compress PDF objects while keeping document metadata.'}
                </p>
              </div>
            )}

            {toolId === 'watermark-pdf' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-foreground block mb-1">
                    Watermark Text
                  </label>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-foreground block mb-1">
                    Opacity ({Math.round(watermarkOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="0.9"
                    step="0.05"
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                    className="w-full mt-2"
                  />
                </div>
              </div>
            )}

            {toolId === 'page-numbers' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  Page Number Placement:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'bottom-center', label: 'Bottom Center' },
                      { id: 'bottom-right', label: 'Bottom Right' },
                      { id: 'top-center', label: 'Top Center' },
                    ] as const
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => setPageNumberPos(pos.id)}
                      className={`p-2.5 rounded-md border text-center text-xs font-medium transition-colors ${
                        pageNumberPos === pos.id
                          ? 'border-primary bg-accent/40 text-primary'
                          : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {toolId === 'crop-pages' && (
              <label className="block text-sm">Trim each edge in points (72 per inch)
                <input type="number" min={1} value={cropMargin} onChange={event => setCropMargin(Number(event.target.value))}
                  className="mt-2 block w-full rounded-md border border-border bg-secondary p-2" />
              </label>
            )}
            {toolId === 'unlock-pdf' && (
              <label className="block text-sm">Current PDF password
                <input type="password" value={passwordInput} onChange={event => setPasswordInput(event.target.value)}
                  className="mt-2 block w-full rounded-md border border-border bg-secondary p-2" />
              </label>
            )}
            {toolId === 'protect-pdf' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground block">
                      Password:
                    </label>
                    <input
                      type="password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Enter strong password"
                      className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground block">
                      Confirm Password:
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="lockPerms"
                    checked={lockPermissions}
                    onChange={(e) => setLockPermissions(e.target.checked)}
                    className="rounded border-border"
                  />
                  <label htmlFor="lockPerms" className="text-xs text-muted-foreground">
                    Restrict document editing, page extraction, and printing
                  </label>
                </div>
              </div>
            )}

            {/* Execute Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={executeAction}
                disabled={isProcessing}
                className="px-4 py-2.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs flex items-center gap-2 transition-all disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isProcessing ? 'Processing...' : `Execute ${toolDef.title}`}</span>
              </button>
            </div>

            {/* Result Message */}
            {resultMsg && (
              <div className="p-3 rounded-md bg-accent/30 border border-border text-foreground text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-primary" />
                <span>{resultMsg}</span>
              </div>
            )}

            {/* Inspection Report output if tool is inspect-pdf */}
            {inspectionReport && (
              <div className="space-y-4 pt-4 border-t border-border">
                <h3 className="font-semibold text-xs text-foreground">
                  Document Inspection & Accessibility Audit
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-md bg-secondary/40 border border-border">
                    <span className="text-muted-foreground block text-[11px]">
                      PDF Version
                    </span>
                    <span className="font-semibold text-foreground">
                      {inspectionReport.pdfVersion}
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-secondary/40 border border-border">
                    <span className="text-muted-foreground block text-[11px]">
                      WCAG Compliance Score
                    </span>
                    <span className="font-bold text-primary text-sm">
                      {inspectionReport.accessibility.wcagComplianceScore}/100
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-secondary/40 border border-border">
                    <span className="text-muted-foreground block text-[11px]">
                      Tagged PDF Structure
                    </span>
                    <span className="font-semibold text-foreground">
                      {inspectionReport.accessibility.hasTaggedStructure
                        ? 'Yes (/StructTreeRoot)'
                        : 'Untagged'}
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-secondary/40 border border-border">
                    <span className="text-muted-foreground block text-[11px]">
                      PDF/A Profile
                    </span>
                    <span className="font-semibold text-foreground">
                      {inspectionReport.pdfACompliance.conformanceLevel}
                    </span>
                  </div>
                </div>

                {inspectionReport.accessibility.recommendations.length > 0 && (
                  <div className="p-3 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs space-y-1">
                    <div className="font-semibold">Accessibility Recommendations:</div>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {inspectionReport.accessibility.recommendations.map(
                        (rec: string, i: number) => (
                          <li key={i}>{rec}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
