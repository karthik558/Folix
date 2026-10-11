'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePdfStore } from '@/store/pdfStore';
import { EditorToolbar } from '@/components/editor/EditorToolbar';
import { EditorSidebar } from '@/components/editor/EditorSidebar';
import { DocumentCanvas } from '@/components/editor/DocumentCanvas';
import { PropertiesPanel } from '@/components/editor/PropertiesPanel';
import { SignatureModal } from '@/components/editor/SignatureModal';
import { CertModal } from '@/components/editor/CertModal';
import { DropZone } from '@/components/common/DropZone';
import { createBlankPdf } from '@/lib/pdf/core';
import { applyAnnotationsToPdf, addWatermark } from '@/lib/pdf/annotations';
import { applyTrueRedactions } from '@/lib/pdf/redact';
import { duplicatePages, deletePages, insertBlankPages } from '@/lib/pdf/organize';
import { fileToUint8Array, downloadUint8Array } from '@/lib/utils';
import { useRecentFilesStore } from '@/store/recentFilesStore';
import {
  FileEdit,
  FilePlus,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  EyeOff,
  PenTool,
  FileText,
  Layers,
  CheckCircle2,
  Zap,
} from 'lucide-react';

export default function EditorPage() {
  const {
    pdfBytes,
    fileName,
    loadDocument,
    annotations,
    redactions,
    pageCount,
    currentPage,
  } = usePdfStore();

  const { addFile } = useRecentFilesStore();

  const [isSigModalOpen, setIsSigModalOpen] = useState(false);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    document.title = 'Folix | PDF Editor';
  }, []);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    await loadDocument(bytes, file.name);

    addFile({
      name: file.name,
      size: file.size,
      modified: 'Just now',
      pageCount: 1,
      isStarred: false,
    });
  };

  const handleCreateBlankDoc = async (size: 'A4' | 'Letter' = 'A4') => {
    const blankBytes = await createBlankPdf({
      size,
      pageCount: 1,
      title: 'Untitled Document',
    });
    await loadDocument(blankBytes, `Untitled_${size}.pdf`);

    addFile({
      name: `Untitled_${size}.pdf`,
      size: blankBytes.byteLength,
      modified: 'Just now',
      pageCount: 1,
      isStarred: false,
    });
  };

  const handleLoadSampleDoc = async () => {
    const sampleBytes = await createBlankPdf({
      size: 'A4',
      pageCount: 2,
      title: 'Sample Document - Folix Studio',
    });
    await loadDocument(sampleBytes, 'Sample_Document.pdf');

    // Pre-populate sample interactive annotations
    usePdfStore.getState().addAnnotation({
      id: `sample_text_${Date.now()}`,
      pageIndex: 0,
      type: 'text',
      x: 64,
      y: 64,
      width: 320,
      height: 38,
      text: 'Folix Studio - PDF Editor Sample',
      fontSize: 18,
      color: '#FA5E29',
    });

    addFile({
      name: 'Sample_Document.pdf',
      size: sampleBytes.byteLength,
      modified: 'Just now',
      pageCount: 2,
      isStarred: false,
    });
  };

  // Page Operations
  const handleDeletePage = async (pageIdx: number) => {
    if (!pdfBytes || pageCount <= 1) return;
    const updated = await deletePages(pdfBytes, [pageIdx]);
    await loadDocument(updated, fileName);
  };

  const handleDuplicatePage = async (pageIdx: number) => {
    if (!pdfBytes) return;
    const updated = await duplicatePages(pdfBytes, [pageIdx]);
    await loadDocument(updated, fileName);
  };

  const handleAddBlankPage = async () => {
    if (!pdfBytes) return;
    const updated = await insertBlankPages(pdfBytes, currentPage - 1, 1);
    await loadDocument(updated, fileName);
  };

  const handleAddWatermarkQuick = async () => {
    if (!pdfBytes) return;
    const watermarked = await addWatermark(pdfBytes, {
      text: 'CONFIDENTIAL',
      opacity: 0.2,
    });
    await loadDocument(watermarked, fileName);
  };

  // Export Document
  const handleExport = async () => {
    if (!pdfBytes) return;
    setIsExporting(true);

    try {
      let resultBytes = pdfBytes;

      // 1. Apply user annotations, text overlays, highlights
      if (annotations.length > 0) {
        resultBytes = await applyAnnotationsToPdf(resultBytes, annotations);
      }

      // 2. Apply True Irreversible Redactions if any exist
      if (redactions.length > 0) {
        const redactionResult = await applyTrueRedactions(resultBytes, redactions);
        resultBytes = redactionResult.outputBytes;
      }

      // 3. Download clean PDF
      const outName = fileName || 'document.pdf';
      downloadUint8Array(resultBytes, outName);
    } catch (err) {
      console.error('Failed to export PDF:', err);
      alert('Error during document export. Please review your modifications.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!pdfBytes) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-foreground">
        {/* Navigation & Status Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/tools"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to all tools</span>
          </Link>

          <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>100% Client-Side Privacy</span>
          </div>
        </div>

        {/* Hero Banner with Modern Aesthetic */}
        <div className="rounded-2xl border border-border bg-gradient-to-br from-[#F6EFE7] via-[#F3EBE0] to-[#EBE0D2] dark:from-[#262420] dark:via-[#22201D] dark:to-[#1C1A17] p-6 sm:p-8 shadow-xs">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] font-bold tracking-wide uppercase">
              <Sparkles className="w-3 h-3" />
              <span>Folix PDF Studio</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              PDF Editor & Annotation Studio
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Add text, highlighters, shapes, and stamps. Apply irreversible cryptographic redactions and legally binding digital signatures directly in your browser.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="text-[11px] px-2.5 py-1 rounded-md bg-card/80 border border-border/70 text-foreground font-medium">
                Direct Text Editing
              </span>
              <span className="text-[11px] px-2.5 py-1 rounded-md bg-card/80 border border-border/70 text-foreground font-medium">
                True Irreversible Redaction
              </span>
              <span className="text-[11px] px-2.5 py-1 rounded-md bg-card/80 border border-border/70 text-foreground font-medium">
                Digital Signatures
              </span>
              <span className="text-[11px] px-2.5 py-1 rounded-md bg-card/80 border border-border/70 text-foreground font-medium">
                Zero Server Uploads
              </span>
            </div>
          </div>
        </div>

        {/* DropZone for uploading an existing PDF */}
        <DropZone
          onFilesSelected={handleFilesSelected}
          title="Drop PDF file to open in editor"
          subtitle="Directly processes via browser WebAssembly with zero data transmission"
        />

        {/* Quick Starter Templates */}
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Or start instantly with a template
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => handleCreateBlankDoc('A4')}
              className="p-4 rounded-xl bg-card hover:bg-secondary/60 border border-border text-left transition-all hover:border-primary/40 hover:shadow-2xs group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-primary mb-2">
                <FilePlus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                <span className="font-bold text-xs text-foreground">Blank A4 Document</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                Standard international paper format (210 × 297 mm) ready for writing.
              </p>
            </button>

            <button
              onClick={() => handleCreateBlankDoc('Letter')}
              className="p-4 rounded-xl bg-card hover:bg-secondary/60 border border-border text-left transition-all hover:border-primary/40 hover:shadow-2xs group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-primary mb-2">
                <FileText className="w-4 h-4 group-hover:scale-110 transition-transform" />
                <span className="font-bold text-xs text-foreground">Blank US Letter</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                Standard US Letter format (8.5 × 11 in) for letters and memos.
              </p>
            </button>

            <button
              onClick={handleLoadSampleDoc}
              className="p-4 rounded-xl bg-card hover:bg-secondary/60 border border-border text-left transition-all hover:border-primary/40 hover:shadow-2xs group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-primary mb-2">
                <Zap className="w-4 h-4 group-hover:scale-110 transition-transform" />
                <span className="font-bold text-xs text-foreground">Open Sample Document</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                Test text editing, drawing, and redactions immediately with a demo document.
              </p>
            </button>
          </div>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2">
            <div className="flex items-center gap-2 text-foreground font-semibold text-xs">
              <PenTool className="w-4 h-4 text-primary" />
              <span>Full Editing Suite</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Add and reposition text boxes, draw vector freehand annotations, and place color highlights.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2">
            <div className="flex items-center gap-2 text-foreground font-semibold text-xs">
              <EyeOff className="w-4 h-4 text-primary" />
              <span>Permanent Redaction</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              True binary redaction permanently destroys underlying text and pixels so data can never be recovered.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2">
            <div className="flex items-center gap-2 text-foreground font-semibold text-xs">
              <Layers className="w-4 h-4 text-primary" />
              <span>Page Management</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Duplicate, delete, rotate, and reorder pages on the interactive visual thumbnail sidebar.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden bg-background">
      {/* Top Document Bar & Editing Toolbar */}
      <EditorToolbar
        onExport={handleExport}
        onOpenSignatureModal={() => setIsSigModalOpen(true)}
        onOpenCertModal={() => setIsCertModalOpen(true)}
        onAddBlankPage={handleAddBlankPage}
        onCloseDocument={() => loadDocument(new Uint8Array(0), '')}
      />

      {/* Central Workspace: Left Page Strip + Center Document Canvas + Right Properties Panel */}
      <div className="flex flex-1 overflow-hidden relative min-h-0">
        {/* Left Page Strip (1, 2, 3...) with active violet outline */}
        <EditorSidebar
          onDeletePage={handleDeletePage}
          onDuplicatePage={handleDuplicatePage}
          onAddBlankPage={handleAddBlankPage}
        />

        {/* Central Document Canvas */}
        <DocumentCanvas />

        {/* Right Contextual Properties Panel */}
        <div className="hidden xl:block">
          <PropertiesPanel
            onAddWatermarkClick={handleAddWatermarkQuick}
            onRedactClick={() => usePdfStore.getState().setActiveTool('redact')}
          />
        </div>
      </div>

      {/* Modals */}
      <SignatureModal
        isOpen={isSigModalOpen}
        onClose={() => setIsSigModalOpen(false)}
      />
      <CertModal
        isOpen={isCertModalOpen}
        onClose={() => setIsCertModalOpen(false)}
      />
    </div>
  );
}
