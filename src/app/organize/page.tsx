'use client';

import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import {
  reorderPages,
  rotatePages,
  deletePages,
  duplicatePages,
  insertBlankPages,
  extractPages,
} from '@/lib/pdf/organize';
import { getPdfMetadata, createBlankPdf } from '@/lib/pdf/core';
import { renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-loader';
import { fileToUint8Array, downloadUint8Array } from '@/lib/utils';

interface PageCard {
  id: string;
  originalIndex: number;
  rotation: number;
  thumbnailUrl: string;
}

export default function OrganizePage() {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('Document.pdf');
  const [pages, setPages] = useState<PageCard[]>([]);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [isProcessing, setIsProcessing] = useState(false);

  // Load PDF file and render page thumbnails
  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    await loadDocumentPages(bytes, file.name);
  };

  const loadDocumentPages = async (bytes: Uint8Array, name: string) => {
    setIsProcessing(true);
    setPdfBytes(bytes);
    setFileName(name);
    setSelectedPages(new Set());

    try {
      const meta = await getPdfMetadata(bytes);
      const newPages: PageCard[] = [];

      for (let i = 0; i < meta.pageCount; i++) {
        // Render offscreen canvas to generate thumbnail
        const offscreenCanvas = document.createElement('canvas');
        await renderPdfPageToCanvas(bytes, i, offscreenCanvas, { scale: 0.6 });
        const thumbUrl = offscreenCanvas.toDataURL('image/jpeg', 0.65);

        newPages.push({
          id: `page_${i}_${Date.now()}`,
          originalIndex: i,
          rotation: 0,
          thumbnailUrl: thumbUrl,
        });
      }

      setPages(newPages);
    } catch (err) {
      console.error(err);
      alert('Could not render document pages');
    } finally {
      setIsProcessing(false);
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
      // If none selected, rotate all
      setPages((prev) =>
        prev.map((p) => ({ ...p, rotation: (p.rotation + degreesToAdd + 360) % 360 }))
      );
    } else {
      setPages((prev) =>
        prev.map((p, i) =>
          selectedPages.has(i) ? { ...p, rotation: (p.rotation + degreesToAdd + 360) % 360 } : p
        )
      );
    }
  };

  const handleDeleteSelected = () => {
    if (pages.length <= 1) {
      alert('A PDF must contain at least 1 page.');
      return;
    }
    const targetSet = selectedPages.size > 0 ? selectedPages : new Set([pages.length - 1]);
    if (targetSet.size >= pages.length) {
      alert('Cannot delete all pages.');
      return;
    }
    setPages((prev) => prev.filter((_, i) => !targetSet.has(i)));
    setSelectedPages(new Set());
  };

  const handleDuplicateSelected = () => {
    const newPages: PageCard[] = [];
    pages.forEach((p, idx) => {
      newPages.push(p);
      if (selectedPages.has(idx)) {
        newPages.push({
          ...p,
          id: `dup_${Date.now()}_${idx}`,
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
    if (!pdfBytes || pages.length === 0) return;
    setIsProcessing(true);

    try {
      // 1. Apply Reorder
      const order = pages.map((p) => p.originalIndex);
      let output = await reorderPages(pdfBytes, order);

      // 2. Apply Rotations
      const rotationMap: Record<number, number> = {};
      pages.forEach((p, idx) => {
        if (p.rotation !== 0) {
          rotationMap[idx] = p.rotation;
        }
      });
      if (Object.keys(rotationMap).length > 0) {
        output = await rotatePages(output, rotationMap);
      }

      downloadUint8Array(output, `organized_${fileName}`);
    } catch (err) {
      console.error(err);
      alert('Failed to export organized PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExtractSelected = async () => {
    if (!pdfBytes || selectedPages.size === 0) {
      alert('Please select at least one page to extract.');
      return;
    }
    setIsProcessing(true);
    try {
      const selectedIndices = Array.from(selectedPages).map((i) => pages[i].originalIndex);
      const extracted = await extractPages(pdfBytes, selectedIndices);
      downloadUint8Array(extracted, `extracted_${fileName}`);
    } catch (err) {
      console.error(err);
      alert('Failed to extract pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!pdfBytes) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-foreground">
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
            Page Organizer
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Reorder, rotate, delete, duplicate, and extract pages in a visual grid workspace.
          </p>
        </div>

        <DropZone
          onFilesSelected={handleFileSelect}
          title="Drop PDF to organize pages"
          subtitle="Preview and reorder pages with zero server upload"
        />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col bg-background">
      <div className="flex-1 flex flex-col">
        {/* Action Header Bar */}
        <div className="sticky top-16 z-30 glass border-b border-border px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/tools"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              title="Back to all tools"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to tools</span>
            </Link>

            <button
              onClick={() => {
                setPdfBytes(null);
                setPages([]);
                setSelectedPages(new Set());
              }}
              className="text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 rounded-md hover:bg-secondary transition-colors"
            >
              Change file
            </button>

            <div className="h-4 w-px bg-border" />

            <button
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

              <div className="h-4 w-px bg-border" />

              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleRotateSelected(90)}
                  className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground text-xs"
                  title="Rotate 90° Clockwise"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleRotateSelected(-90)}
                  className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground text-xs"
                  title="Rotate 90° Counter-Clockwise"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={handleReverseOrder}
                  className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground text-xs"
                  title="Reverse All Pages"
                >
                  <ArrowUpDown className="w-4 h-4" />
                </button>
                <button
                  onClick={handleDuplicateSelected}
                  disabled={selectedPages.size === 0}
                  className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground text-xs disabled:opacity-40"
                  title="Duplicate Selected Pages"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  onClick={handleDeleteSelected}
                  className="p-1.5 rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive border border-destructive/20 text-xs"
                  title="Delete Selected Pages"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {selectedPages.size > 0 && (
                <button
                  onClick={handleExtractSelected}
                  disabled={isProcessing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-foreground transition-colors"
                >
                  <FileOutput className="w-3.5 h-3.5" />
                  <span>Extract ({selectedPages.size})</span>
                </button>
              )}

              <button
                onClick={handleExport}
                disabled={isProcessing}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs transition-all disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isProcessing ? 'Saving...' : 'Export PDF'}</span>
              </button>
            </div>
          </div>

          {/* Pages Grid */}
          <div className="flex-1 p-6 sm:p-8 canvas-workspace overflow-y-auto">
            <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
              {pages.map((page, idx) => {
                const isSelected = selectedPages.has(idx);

                return (
                  <div
                    key={page.id}
                    onClick={() => toggleSelectPage(idx)}
                    className={`group relative rounded-lg border p-3 cursor-pointer transition-all duration-150 ${
                      isSelected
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

                    {/* Page Bar Actions */}
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-foreground text-xs">
                          #{idx + 1}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          (Orig: {page.originalIndex + 1})
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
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
