'use client';

import { showNotice, confirmAction } from '@/components/common/AppDialog';
import React, { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { usePdfStore } from '@/store/pdfStore';
import { EditorToolbar } from '@/components/editor/EditorToolbar';
import { EditorSidebar } from '@/components/editor/EditorSidebar';
import { DocumentCanvas } from '@/components/editor/DocumentCanvas';
import { PropertiesPanel } from '@/components/editor/PropertiesPanel';
import { SignatureModal } from '@/components/editor/SignatureModal';
import { CertModal } from '@/components/editor/CertModal';
import { DropZone } from '@/components/common/DropZone';
import { saveFileBytes } from '@/lib/cache/fileCache';
import { createBlankPdf } from '@/lib/pdf/core';
import { applyAnnotationsToPdf, addWatermark } from '@/lib/pdf/annotations';
import { applyTrueRedactions } from '@/lib/pdf/redact';
import { duplicatePages, deletePages, insertBlankPages } from '@/lib/pdf/organize';
import { fileToUint8Array, downloadUint8Array } from '@/lib/utils';
import { useRecentFilesStore } from '@/store/recentFilesStore';

function EditorMode() {
  const tool = useSearchParams().get('tool');
  useEffect(() => {
    const state = usePdfStore.getState();
    state.setSelectedItemId(null);
    state.setActiveTool(
      tool === 'redact' || tool === 'highlight' || tool === 'rectangle' || tool === 'text' ||
      tool === 'comment' || tool === 'link' || tool === 'stamp' ? tool : 'select'
    );
  }, [tool]);
  return null;
}

export default function EditorPage() {
  const {
    pdfBytes,
    fileName,
    loadDocument,
    annotations,
    signatures,
    redactions,
    pageCount,
    currentPage,
  } = usePdfStore();

  const { addFile } = useRecentFilesStore();

  const [isSigModalOpen, setIsSigModalOpen] = useState(false);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(false);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    await loadDocument(bytes, file.name);
    await saveFileBytes(file.name, bytes);

    addFile({
      name: file.name,
      size: file.size,
      modified: 'Just now',
      pageCount: usePdfStore.getState().pageCount,
      isStarred: false,
    });
  };

  const handleCreateBlankDoc = async (size: 'A4' | 'Letter' = 'A4') => {
    const blankBytes = await createBlankPdf({
      size,
      pageCount: 1,
      title: 'Untitled Document',
    });
    await saveFileBytes(`Untitled_${size}.pdf`, blankBytes);
    await loadDocument(blankBytes, `Untitled_${size}.pdf`);

    addFile({
      name: `Untitled_${size}.pdf`,
      size: blankBytes.byteLength,
      modified: 'Just now',
      pageCount: 1,
      isStarred: false,
    });
  };

  const pageOrder = () => Array.from({ length: pageCount }, (_, i) => i);
  // Page Operations
  const handleDeletePage = async (pageIdx: number) => {
    if (!pdfBytes || pageCount <= 1) return;
    const updated = await deletePages(pdfBytes, [pageIdx]);
    usePdfStore.getState().remapPages(pageOrder().filter(i => i !== pageIdx));
    await loadDocument(updated, fileName, true);
  };

  const handleDuplicatePage = async (pageIdx: number) => {
    if (!pdfBytes) return;
    const updated = await duplicatePages(pdfBytes, [pageIdx]);
    usePdfStore.getState().remapPages(pageOrder().flatMap(i => i === pageIdx ? [i, i] : [i]));
    await loadDocument(updated, fileName, true);
  };

  const handleAddBlankPage = async () => {
    if (!pdfBytes) return;
    // Insert blank page after current page
    const updated = await insertBlankPages(pdfBytes, currentPage - 1, 1);
    const order: (number | null)[] = pageOrder();
    order.splice(currentPage, 0, null);
    usePdfStore.getState().remapPages(order);
    await loadDocument(updated, fileName, true);
  };

  const handleAddWatermarkQuick = async () => {
    if (!pdfBytes) return;
    const watermarked = await addWatermark(pdfBytes, {
      text: 'CONFIDENTIAL',
      opacity: 0.2,
    });
    await loadDocument(watermarked, fileName, true);
  };

  // Export Document
  const handleExport = async () => {
    if (!pdfBytes) return;
    setIsExporting(true);

    try {
      let resultBytes = pdfBytes;

      // 1. Apply user annotations, text overlays, highlights
      if (annotations.length || signatures.length) {
        resultBytes = await applyAnnotationsToPdf(resultBytes, [
          ...annotations,
          ...signatures.map(sig => ({ ...sig, type: 'image' as const, imageDataUrl: sig.dataUrl })),
        ]);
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
      showNotice('Error during document export. Please review your modifications.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!pdfBytes) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">

        {/* Header */}
        <div className="pb-4 border-b border-border">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            PDF Editor
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Text edits cover existing content. Use Redact to permanently remove sensitive areas.
          </p>
        </div>

        <DropZone
          onFilesSelected={handleFilesSelected}
          title="Drop a PDF here"
          subtitle="Or choose a file from your device"
        />

        <div className="p-4 rounded-md bg-secondary/40 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>Start with a blank page</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleCreateBlankDoc('A4')}
              className="px-3 py-1.5 rounded-md bg-card hover:bg-secondary border border-border text-foreground font-medium transition-colors shadow-2xs cursor-pointer"
            >
              A4
            </button>
            <button
              onClick={() => handleCreateBlankDoc('Letter')}
              className="px-3 py-1.5 rounded-md bg-card hover:bg-secondary border border-border text-foreground font-medium transition-colors shadow-2xs cursor-pointer"
            >
              US Letter
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden bg-background">
      <Suspense fallback={null}><EditorMode /></Suspense>
      {/* Top Document Bar & Editing Toolbar */}
      <EditorToolbar
        exporting={isExporting}
        onExport={handleExport}
        onOpenSignatureModal={() => setIsSigModalOpen(true)}
        onOpenCertModal={() => setIsCertModalOpen(true)}
        onAddBlankPage={handleAddBlankPage}
        onCloseDocument={async () => {
          if ((annotations.length || signatures.length || redactions.length) &&
            !(await confirmAction('Close this PDF? Changes you have not exported will be lost.', 'Close PDF'))) return;
          usePdfStore.getState().reset();
          setPagesOpen(false);
          setIsPropertiesOpen(false);
          setIsSigModalOpen(false);
          setIsCertModalOpen(false);
        }}
        isPropertiesOpen={isPropertiesOpen}
        onToggleProperties={() => { setPagesOpen(false); setIsPropertiesOpen(!isPropertiesOpen); }}
      />

      <button
        className="sm:hidden bg-card border-b border-border px-3 py-2 text-xs text-left"
        aria-expanded={pagesOpen}
        onClick={() => { setIsPropertiesOpen(false); setPagesOpen(!pagesOpen); }}
      >
        {pagesOpen ? 'Hide pages' : 'Show pages'} · {currentPage} of {pageCount}
      </button>

      {/* Central Workspace: Left Page Strip + Center Document Canvas + Right Properties Panel */}
      <div className="flex flex-1 overflow-hidden relative min-h-0">
        {/* Left Page Strip with thumbnails */}
        <div className={`${pagesOpen ? 'absolute inset-y-0 left-0 z-40' : 'hidden'} sm:block sm:static shrink-0`}>
          <EditorSidebar
            onDeletePage={handleDeletePage}
            onDuplicatePage={handleDuplicatePage}
            onAddBlankPage={handleAddBlankPage}
          />
        </div>

        {/* Central Document Canvas */}
        <DocumentCanvas onSign={() => setIsSigModalOpen(true)} />

        {/* Right Contextual Properties Panel */}
        {isPropertiesOpen && (
          <div className="absolute right-0 z-40 lg:static shrink-0 h-full border-l border-border bg-card">
            <PropertiesPanel
              onClose={() => setIsPropertiesOpen(false)}
              onAddWatermarkClick={handleAddWatermarkQuick}
              onRedactClick={() => usePdfStore.getState().setActiveTool('redact')}
            />
          </div>
        )}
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

