'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import {
  RotateCw,
  RotateCcw,
  Trash2,
  Copy,
  Plus,
  ArrowUpDown,
  Download,
  CheckSquare,
  Square,
  FileOutput,
  Layers,
  ArrowLeft,
  GripVertical,
  Files,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import {
  combinePagesFromDocs,
  reorderPages,
  rotatePages,
  deletePages,
  duplicatePages,
  insertBlankPages,
  extractPages,
} from '@/lib/pdf/organize';
import { imagesToPdf } from '@/lib/pdf/convert';
import { getPdfMetadata, createBlankPdf } from '@/lib/pdf/core';
import { renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-loader';
import { fileToUint8Array, downloadUint8Array } from '@/lib/utils';

interface SourceDocument {
  id: string;
  name: string;
  bytes: Uint8Array;
}

interface PageCard {
  id: string;
  sourceDocIndex: number;
  originalIndex: number;
  rotation: number;
  thumbnailUrl: string;
  sourceDocName: string;
}

export default function OrganizePage() {
  const [sourceDocs, setSourceDocs] = useState<SourceDocument[]>([]);
  const [fileName, setFileName] = useState('Organized_Document.pdf');
  const [pages, setPages] = useState<PageCard[]>([]);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [isProcessing, setIsProcessing] = useState(false);
  const [draggedPageIndex, setDraggedPageIndex] = useState<number | null>(null);
  const appendFileInputRef = useRef<HTMLInputElement>(null);

  // Helper to convert an image file to a single-page PDF
  const convertImageToPdfBytes = async (file: File): Promise<Uint8Array> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          if (typeof reader.result === 'string') {
            const pdfBytes = await imagesToPdf([{ dataUrl: reader.result }], {
              pageSize: 'A4',
              margin: 20,
            });
            resolve(pdfBytes);
          } else {
            reject(new Error('Failed to read image as data URL'));
          }
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = () => reject(new Error('File reader error'));
      reader.readAsDataURL(file);
    });
  };

  // Process and append files into source documents and page cards
  const processAndLoadFiles = async (files: File[], isAppend = false) => {
    if (files.length === 0) return;
    setIsProcessing(true);

    try {
      const currentDocs = isAppend ? [...sourceDocs] : [];
      const newPages: PageCard[] = isAppend ? [...pages] : [];

      for (let fIdx = 0; fIdx < files.length; fIdx++) {
        const file = files[fIdx];
        const isPdf =
          file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

        let bytes: Uint8Array;
        if (isPdf) {
          bytes = await fileToUint8Array(file);
        } else {
          bytes = await convertImageToPdfBytes(file);
        }

        const sourceDocIdx = currentDocs.length;
        currentDocs.push({
          id: `doc_${Date.now()}_${fIdx}`,
          name: file.name,
          bytes,
        });

        const meta = await getPdfMetadata(bytes);
        for (let pIdx = 0; pIdx < meta.pageCount; pIdx++) {
          const offscreenCanvas = document.createElement('canvas');
          await renderPdfPageToCanvas(bytes, pIdx, offscreenCanvas, { scale: 0.55 });
          const thumbUrl = offscreenCanvas.toDataURL('image/jpeg', 0.65);

          newPages.push({
            id: `p_${sourceDocIdx}_${pIdx}_${Date.now()}_${Math.random()
              .toString(36)
              .substring(2, 5)}`,
            sourceDocIndex: sourceDocIdx,
            originalIndex: pIdx,
            rotation: 0,
            thumbnailUrl: thumbUrl,
            sourceDocName: file.name,
          });
        }
      }

      setSourceDocs(currentDocs);
      setPages(newPages);
      if (!isAppend && files.length > 0) {
        setFileName(
          files.length === 1
            ? files[0].name.replace(/\.[^/.]+$/, '') + '_organized.pdf'
            : 'Combined_Organized_Document.pdf'
        );
      }
      setSelectedPages(new Set());
    } catch (err: any) {
      console.error(err);
      alert('Could not render document pages: ' + (err?.message || 'unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileSelect = async (files: File[]) => {
    await processAndLoadFiles(files, false);
  };

  const handleAppendFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processAndLoadFiles(Array.from(e.target.files), true);
      e.target.value = '';
    }
  };

  // Selection toggles
  const toggleSelectPage = (index: number) => {
    const next = new Set(selectedPages);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setSelectedPages(next);
  };

  const handleSelectAll = () => {
    if (selectedPages.size === pages.length) {
      setSelectedPages(new Set());
    } else {
      setSelectedPages(new Set(pages.map((_, i) => i)));
    }
  };

  // Page Operations
  const handleRotatePage = (index: number, degreesToAdd: number) => {
    setPages((prev) =>
      prev.map((p, i) =>
        i === index ? { ...p, rotation: (p.rotation + degreesToAdd + 360) % 360 } : p
      )
    );
  };

  const handleRotateSelected = (degreesToAdd: number) => {
    if (selectedPages.size === 0) {
      setPages((prev) =>
        prev.map((p) => ({ ...p, rotation: (p.rotation + degreesToAdd + 360) % 360 }))
      );
    } else {
      setPages((prev) =>
        prev.map((p, i) =>
          selectedPages.has(i)
            ? { ...p, rotation: (p.rotation + degreesToAdd + 360) % 360 }
            : p
        )
      );
    }
  };

  const handleDeleteSelected = () => {
    if (pages.length <= 1) {
      alert('A document must contain at least 1 page.');
      return;
    }
    const targetSet =
      selectedPages.size > 0 ? selectedPages : new Set([pages.length - 1]);
    if (targetSet.size >= pages.length) {
      alert('Cannot delete all pages.');
      return;
    }
    setPages((prev) => prev.filter((_, i) => !targetSet.has(i)));
    setSelectedPages(new Set());
  };

  const handleDeleteSinglePage = (index: number) => {
    if (pages.length <= 1) {
      alert('A document must contain at least 1 page.');
      return;
    }
    setPages((prev) => prev.filter((_, i) => i !== index));
    setSelectedPages((prev) => {
      const next = new Set<number>();
      prev.forEach((i) => {
        if (i < index) next.add(i);
        else if (i > index) next.add(i - 1);
      });
      return next;
    });
  };

  const handleDuplicateSelected = () => {
    const newPages: PageCard[] = [];
    pages.forEach((p, idx) => {
      newPages.push(p);
      if (selectedPages.has(idx)) {
        newPages.push({
          ...p,
          id: `dup_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 5)}`,
        });
      }
    });
    setPages(newPages);
    setSelectedPages(new Set());
  };

  const handleReverseOrder = () => {
    setPages((prev) => [...prev].reverse());
  };

  const handleMovePage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= pages.length) return;
    const reordered = [...pages];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);
    setPages(reordered);
  };

  // Export & Download
  const handleExport = async () => {
    if (sourceDocs.length === 0 || pages.length === 0) return;
    setIsProcessing(true);

    try {
      const selections = pages.map((p) => ({
        sourceDocIndex: p.sourceDocIndex,
        pageIndex: p.originalIndex,
        rotation: p.rotation,
      }));

      const output = await combinePagesFromDocs(
        sourceDocs.map((d) => d.bytes),
        selections
      );

      downloadUint8Array(output, fileName);
    } catch (err: any) {
      console.error(err);
      alert('Failed to export organized PDF: ' + (err?.message || 'unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExtractSelected = async () => {
    if (sourceDocs.length === 0 || selectedPages.size === 0) {
      alert('Please select at least one page to extract.');
      return;
    }
    setIsProcessing(true);
    try {
      const selectedCards = Array.from(selectedPages).map((i) => pages[i]);
      const selections = selectedCards.map((p) => ({
        sourceDocIndex: p.sourceDocIndex,
        pageIndex: p.originalIndex,
        rotation: p.rotation,
      }));

      const extracted = await combinePagesFromDocs(
        sourceDocs.map((d) => d.bytes),
        selections
      );
      downloadUint8Array(extracted, `extracted_${fileName}`);
    } catch (err: any) {
      console.error(err);
      alert('Failed to extract pages: ' + (err?.message || 'unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  if (pages.length === 0) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">
        {/* Back button */}
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to all tools</span>
        </Link>

        {/* Header */}
        <div className="pb-4 border-b border-border">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Page Organizer & Document Combiner
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Combine multiple PDF files and images, visually rearrange pages, rotate, duplicate,
            and export in any custom order.
          </p>
        </div>

        <DropZone
          onFilesSelected={handleFileSelect}
          multiple={true}
          accept=".pdf,image/png,image/jpeg,image/webp"
          title="Drop one or more PDFs & Images to organize"
          subtitle="Combine multiple documents and arrange individual pages with zero server upload"
        />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col bg-background">
      <div className="flex-1 flex flex-col">
        {/* Action Header Bar */}
        <div className="sticky top-16 z-30 glass border-b border-border px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/tools"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              title="Back to all tools"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to tools</span>
            </Link>

            {/* Hidden Input for Appending More Documents */}
            <input
              type="file"
              ref={appendFileInputRef}
              onChange={handleAppendFiles}
              multiple
              accept=".pdf,image/png,image/jpeg,image/webp"
              className="hidden"
            />

            <button
              type="button"
              onClick={() => appendFileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-primary transition-colors"
              title="Add another PDF or images to combine with this workspace"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add PDF / Images</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSourceDocs([]);
                setPages([]);
                setSelectedPages(new Set());
              }}
              className="text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 rounded-md hover:bg-secondary transition-colors"
            >
              Reset
            </button>

            <div className="h-4 w-px bg-border hidden sm:block" />

            <button
              type="button"
              onClick={handleSelectAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-foreground transition-colors"
            >
              {selectedPages.size === pages.length ? (
                <CheckSquare className="w-4 h-4 text-primary" />
              ) : (
                <Square className="w-4 h-4 text-muted-foreground" />
              )}
              <span>
                {selectedPages.size > 0 ? `${selectedPages.size} Selected` : 'Select All'}
              </span>
            </button>

            <div className="h-4 w-px bg-border hidden sm:block" />

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleRotateSelected(90)}
                className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground text-xs"
                title="Rotate 90° Clockwise"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleRotateSelected(-90)}
                className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground text-xs"
                title="Rotate 90° Counter-Clockwise"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleReverseOrder}
                className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground text-xs"
                title="Reverse All Pages"
              >
                <ArrowUpDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleDuplicateSelected}
                disabled={selectedPages.size === 0}
                className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground text-xs disabled:opacity-40"
                title="Duplicate Selected Pages"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="p-1.5 rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive border border-destructive/20 text-xs"
                title="Delete Selected Pages"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground hidden lg:inline mr-2">
              {sourceDocs.length} {sourceDocs.length === 1 ? 'doc' : 'docs'} • {pages.length} pages
            </span>

            {selectedPages.size > 0 && (
              <button
                type="button"
                onClick={handleExtractSelected}
                disabled={isProcessing}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-foreground transition-colors"
              >
                <FileOutput className="w-3.5 h-3.5" />
                <span>Extract ({selectedPages.size})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExport}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isProcessing ? 'Saving...' : 'Export Combined PDF'}</span>
            </button>
          </div>
        </div>

        {/* Pages Grid Workspace */}
        <div className="flex-1 p-6 sm:p-8 canvas-workspace overflow-y-auto">
          <div className="w-full grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-5">
            {pages.map((page, idx) => {
              const isSelected = selectedPages.has(idx);

              return (
                <div
                  key={page.id}
                  draggable
                  onDragStart={() => setDraggedPageIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedPageIndex !== null && draggedPageIndex !== idx) {
                      handleMovePage(draggedPageIndex, idx);
                    }
                    setDraggedPageIndex(null);
                  }}
                  onClick={() => toggleSelectPage(idx)}
                  className={`group relative rounded-lg border p-3 cursor-pointer transition-all duration-150 ${
                    draggedPageIndex === idx
                      ? 'border-primary opacity-50 shadow-md'
                      : isSelected
                      ? 'border-primary bg-accent/40 shadow-xs'
                      : 'border-border hover:border-primary/40 bg-card shadow-2xs'
                  }`}
                >
                  {/* Checkbox indicator */}
                  <div className="absolute top-4 left-4 z-10">
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                        isSelected
                          ? 'bg-primary border-primary text-white'
                          : 'bg-white/80 border-slate-300 opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {isSelected && <CheckSquare className="w-3.5 h-3.5" />}
                    </div>
                  </div>

                  {/* Single Delete Button */}
                  <div className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSinglePage(idx);
                      }}
                      className="p-1 rounded bg-black/60 hover:bg-destructive text-white transition-colors"
                      title="Delete this page"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Thumbnail Image with Rotation */}
                  <div className="w-full aspect-[1/1.414] bg-white rounded-md border border-border/80 overflow-hidden flex items-center justify-center shadow-inner relative">
                    <img
                      src={page.thumbnailUrl}
                      alt={`Page ${idx + 1}`}
                      style={{
                        transform: `rotate(${page.rotation}deg)`,
                        transition: 'transform 0.2s ease',
                      }}
                      className="w-full h-full object-contain pointer-events-none"
                    />
                  </div>

                  {/* Document Name Badge (if multiple docs) */}
                  {sourceDocs.length > 1 && (
                    <div className="mt-2 text-[10px] text-muted-foreground truncate" title={page.sourceDocName}>
                      {page.sourceDocName}
                    </div>
                  )}

                  {/* Page Bar Actions */}
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-foreground text-xs">#{idx + 1}</span>
                      <span className="text-[10px] text-muted-foreground">
                        (P.{page.originalIndex + 1})
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMovePage(idx, idx - 1);
                        }}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-20"
                        title="Move Left"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRotatePage(idx, 90);
                        }}
                        className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                        title="Rotate 90°"
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMovePage(idx, idx + 1);
                        }}
                        disabled={idx === pages.length - 1}
                        className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-20"
                        title="Move Right"
                      >
                        →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
