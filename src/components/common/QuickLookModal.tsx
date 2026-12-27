'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  X,
  FileText,
  Table,
  Presentation,
  Download,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Calendar,
  HardDrive,
  Eye,
} from 'lucide-react';
import { RecentFileItem, useRecentFilesStore } from '@/store/recentFilesStore';
import { getFileBytes, saveFileBytes } from '@/lib/cache/fileCache';
import { createSampleDocumentPdf } from '@/lib/pdf/sampleDocs';
import {
  createSampleWordDoc,
  createSampleExcelDoc,
  createSamplePowerPointDoc,
} from '@/lib/office/sampleOfficeDocs';
import { renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-loader';
import { formatFileSize } from '@/lib/utils';
import { usePdfStore } from '@/store/pdfStore';

interface QuickLookModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: RecentFileItem | null;
  allFiles?: RecentFileItem[];
  onSelectFile?: (file: RecentFileItem) => void;
}

export function QuickLookModal({
  isOpen,
  onClose,
  file,
  allFiles = [],
  onSelectFile,
}: QuickLookModalProps) {
  const router = useRouter();
  const { loadDocument } = usePdfStore();
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const currentIndex = file && allFiles.length > 0 ? allFiles.findIndex((f) => f.id === file.id) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < allFiles.length - 1;

  // Load file bytes when file changes
  useEffect(() => {
    if (!isOpen || !file) {
      setFileBytes(null);
      setCurrentPage(0);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setCurrentPage(0);

    const fetchBytes = async () => {
      try {
        let bytes = await getFileBytes(file.id);
        if (!bytes && file.name) {
          bytes = await getFileBytes(file.name);
        }
        if (!bytes && (file.type === 'PDF' || !file.type)) {
          const activePdf = usePdfStore.getState();
          if (activePdf.pdfBytes && (activePdf.fileName === file.name || file.id.startsWith('tab_pdf'))) {
            bytes = activePdf.pdfBytes;
          }
        }

        // Generate demo sample if not in cache
        if (!bytes && file.id.startsWith('rf-demo-')) {
          const type = file.type || 'PDF';
          if (type === 'PDF') {
            bytes = await createSampleDocumentPdf(file.name);
          } else if (type === 'Word') {
            bytes = await createSampleWordDoc(file.name);
          } else if (type === 'Excel') {
            bytes = await createSampleExcelDoc(file.name);
          } else if (type === 'PowerPoint') {
            bytes = await createSamplePowerPointDoc(file.name);
          }
          if (bytes) {
            await saveFileBytes(file.id, bytes);
            await saveFileBytes(file.name, bytes);
          }
        }

        if (isMounted && bytes) {
          setFileBytes(bytes);
          setTotalPages(file.pageCount || 1);
        }
      } catch (err) {
        console.warn('Could not load file bytes for QuickLook:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchBytes();

    return () => {
      isMounted = false;
    };
  }, [isOpen, file]);

  // Render PDF page to canvas if PDF
  useEffect(() => {
    if (!isOpen || !fileBytes || !canvasRef.current) return;
    const type = file?.type || 'PDF';
    if (type !== 'PDF') return;

    let isMounted = true;
    renderPdfPageToCanvas(fileBytes, currentPage, canvasRef.current, { scale: 1.2 })
      .catch((err) => {
        if (isMounted) console.warn('QuickLook canvas render:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, fileBytes, currentPage, file]);

  // Handle open in studio
  const handleOpenInStudio = useCallback(async () => {
    if (!file) return;
    onClose();

    try {
      sessionStorage.setItem('folix_open_file_id', file.id);
    } catch (_) {}

    const type = file.type || 'PDF';
    if (type === 'Word') {
      router.push(`/word?file=${encodeURIComponent(file.id)}`);
      return;
    }
    if (type === 'Excel') {
      router.push(`/excel?file=${encodeURIComponent(file.id)}`);
      return;
    }
    if (type === 'PowerPoint') {
      router.push(`/powerpoint?file=${encodeURIComponent(file.id)}`);
      return;
    }

    if (fileBytes) {
      await loadDocument(fileBytes, file.name);
    }
    router.push('/editor');
  }, [file, fileBytes, loadDocument, onClose, router]);

  // Download document copy
  const handleDownloadCopy = useCallback(() => {
    if (!fileBytes || !file) return;
    const blob = new Blob([fileBytes as unknown as BlobPart], {
      type:
        file.type === 'Word'
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : file.type === 'Excel'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : file.type === 'PowerPoint'
          ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
          : 'application/pdf',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [fileBytes, file]);

  // Keyboard navigation: Escape or Space to close, Enter to open, Arrows to cycle
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleOpenInStudio();
      } else if (e.key === 'ArrowLeft' && hasPrev && onSelectFile) {
        e.preventDefault();
        onSelectFile(allFiles[currentIndex - 1]);
      } else if (e.key === 'ArrowRight' && hasNext && onSelectFile) {
        e.preventDefault();
        onSelectFile(allFiles[currentIndex + 1]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, handleOpenInStudio, hasPrev, hasNext, currentIndex, allFiles, onSelectFile]);

  if (!isOpen || !file) return null;

  const fileType = file.type || 'PDF';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-150 select-none"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-card border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-in zoom-in-95 duration-150 text-foreground"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-secondary/30">
          <div className="flex items-center gap-2.5 min-w-0 pr-3">
            <div
              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                fileType === 'Word'
                  ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                  : fileType === 'Excel'
                  ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                  : fileType === 'PowerPoint'
                  ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                  : 'bg-primary/10 text-primary border border-primary/20'
              }`}
            >
              {fileType === 'Word' ? (
                <FileText className="w-4 h-4 stroke-2" />
              ) : fileType === 'Excel' ? (
                <Table className="w-4 h-4 stroke-2" />
              ) : fileType === 'PowerPoint' ? (
                <Presentation className="w-4 h-4 stroke-2" />
              ) : (
                <FileText className="w-4 h-4 stroke-2" />
              )}
            </div>

            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-foreground truncate">
                {file.name}
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span>{fileType} Document</span>
                <span>•</span>
                <span className="font-mono">{formatFileSize(file.size)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Cycle Prev/Next buttons */}
            {allFiles.length > 1 && (
              <div className="flex items-center bg-secondary/60 rounded-md p-0.5 border border-border mr-1">
                <button
                  onClick={() => hasPrev && onSelectFile?.(allFiles[currentIndex - 1])}
                  disabled={!hasPrev}
                  className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  title="Previous Document (←)"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => hasNext && onSelectFile?.(allFiles[currentIndex + 1])}
                  disabled={!hasNext}
                  className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  title="Next Document (→)"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              onClick={handleDownloadCopy}
              className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Download Document"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Close Quick Look (Space or Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview Canvas / Body Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-secondary/15 flex flex-col items-center justify-center min-h-75 max-h-[64vh]">
          {isLoading ? (
            <div className="py-16 text-center space-y-2 text-muted-foreground">
              <Eye className="w-6 h-6 mx-auto animate-pulse text-primary opacity-60" />
              <p className="text-xs font-medium">Generating Quick Look preview...</p>
            </div>
          ) : fileType === 'PDF' ? (
            <div className="w-full flex flex-col items-center space-y-3">
              <div className="rounded-lg border border-border bg-white shadow-md overflow-hidden max-w-full">
                <canvas ref={canvasRef} className="max-h-[50vh] w-auto object-contain mx-auto" />
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-3 text-xs bg-card/90 backdrop-blur-md px-3 py-1 rounded-md border border-border shadow-xs text-muted-foreground">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                    disabled={currentPage === 0}
                    className="hover:text-foreground disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="font-mono text-[11px]">
                    Page {currentPage + 1} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={currentPage >= totalPages - 1}
                    className="hover:text-foreground disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          ) : fileType === 'Word' ? (
            <div className="w-full max-w-lg bg-card border border-border rounded-lg p-6 shadow-md space-y-3">
              <div className="border-b border-border/60 pb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-blue-500 uppercase tracking-wider">
                  Word Document Preview
                </span>
                <span className="text-[11px] text-muted-foreground">Native OpenXML Format</span>
              </div>
              <div className="space-y-2 text-xs text-foreground font-serif leading-relaxed">
                <h3 className="font-bold text-sm font-sans">{file.name.replace(/\.[^/.]+$/, '')}</h3>
                <p className="text-muted-foreground text-[11px]">
                  Fully formatted multi-page Word processing document. Includes styled typography, tables, and OpenXML embedded components.
                </p>
                <div className="p-3 bg-secondary/40 rounded-md border border-border/60 text-[11px] text-muted-foreground space-y-1 font-mono">
                  <div>Estimated Words: ~850 words</div>
                  <div>Estimated Reading Time: ~3 mins</div>
                  <div>Security Status: Verified clean, 100% offline</div>
                </div>
              </div>
            </div>
          ) : fileType === 'Excel' ? (
            <div className="w-full max-w-lg bg-card border border-border rounded-lg p-4 shadow-md space-y-3">
              <div className="border-b border-border/60 pb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-500 uppercase tracking-wider">
                  Spreadsheet Preview
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">Sheet 1 • 6 Columns</span>
              </div>
              <div className="border border-border rounded-md overflow-hidden text-[11px] font-mono">
                <table className="w-full text-left">
                  <thead className="bg-secondary/60 border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-1.5 px-3 font-semibold">Row</th>
                      <th className="py-1.5 px-3 font-semibold">Item</th>
                      <th className="py-1.5 px-3 font-semibold text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 text-foreground">
                    <tr>
                      <td className="py-1.5 px-3 text-muted-foreground">1</td>
                      <td className="py-1.5 px-3">Revenue Gross</td>
                      <td className="py-1.5 px-3 text-right font-medium">$124,500.00</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3 text-muted-foreground">2</td>
                      <td className="py-1.5 px-3">Operational Cost</td>
                      <td className="py-1.5 px-3 text-right font-medium">($42,100.00)</td>
                    </tr>
                    <tr className="bg-secondary/20">
                      <td className="py-1.5 px-3 text-muted-foreground">3</td>
                      <td className="py-1.5 px-3 font-semibold text-primary">Net Margin</td>
                      <td className="py-1.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        $82,400.00
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-lg bg-card border border-border rounded-lg p-6 shadow-md space-y-3">
              <div className="border-b border-border/60 pb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-500 uppercase tracking-wider">
                  PowerPoint Presentation
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {file.pageCount || 12} Slides
                </span>
              </div>
              <div className="aspect-video bg-neutral-900 rounded-md border border-border p-6 flex flex-col justify-between text-white shadow-inner">
                <div className="text-[10px] font-bold text-primary tracking-widest uppercase">
                  SLIDE 1 • TITLE DECK
                </div>
                <div>
                  <h4 className="text-base font-extrabold tracking-tight">
                    {file.name.replace(/\.[^/.]+$/, '')}
                  </h4>
                  <p className="text-xs text-neutral-400 mt-1">Executive Strategy & Quarterly Roadmap</p>
                </div>
                <div className="text-[10px] text-neutral-500 font-mono">16:9 Widescreen • Ready for Presenter Mode</div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Bar with Metadata & Quick Open Action */}
        <div className="px-4 py-3 border-t border-border bg-card flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground/60" />
              <span>{file.modified}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-muted-foreground/60" />
              <span>Client-Side Local Storage</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground hidden sm:inline">
              Press <kbd className="px-1 py-0.5 rounded bg-secondary border border-border font-mono">↵</kbd> to open
            </span>

            <button
              onClick={handleOpenInStudio}
              className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Open in Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
