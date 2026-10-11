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
import { fileToUint8Array, downloadUint8Array, base64ToUint8Array } from '@/lib/utils';
import { useRecentFilesStore } from '@/store/recentFilesStore';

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

    // Check if a generated PDF was opened from Convert / Text to PDF or another window
    try {
      const staged = sessionStorage.getItem('folix_open_document') || localStorage.getItem('folix_open_document');
      if (staged) {
        sessionStorage.removeItem('folix_open_document');
        localStorage.removeItem('folix_open_document');
        const parsed = JSON.parse(staged);
        if (parsed.bytes && parsed.name) {
          const bytes = base64ToUint8Array(parsed.bytes);
          loadDocument(bytes, parsed.name);
          addFile({
            name: parsed.name,
            size: bytes.byteLength,
            modified: 'Just now',
            pageCount: 1,
            isStarred: false,
          });
        }
      }
    } catch (err) {
      console.error('Failed to auto-load staged document in editor:', err);
    }
  }, [loadDocument, addFile]);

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

  // Page Operations
  const handleDeletePage = async (pageIdx: number) => {
    if (!pdfBytes || pageCount <= 1) return;
    const updated = await deletePages(pdfBytes, [pageIdx]);
    await loadDocument(updated, fileName, true);
  };

  const handleDuplicatePage = async (pageIdx: number) => {
    if (!pdfBytes) return;
    const updated = await duplicatePages(pdfBytes, [pageIdx]);
    await loadDocument(updated, fileName, true);
  };

  const handleAddBlankPage = async () => {
    if (!pdfBytes) return;
    // Insert blank page after current page
    const updated = await insertBlankPages(pdfBytes, currentPage, 1);
    await loadDocument(updated, fileName, true);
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
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">

        {/* Header */}
        <div className="pb-4 border-b border-border">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            PDF Editor
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Add text, annotations, signatures, and redactions locally in your browser.
          </p>
        </div>

        <DropZone
          onFilesSelected={handleFilesSelected}
          title="Drop PDF file to open in editor"
          subtitle="Runs locally in browser with zero server uploads"
        />

        <div className="p-4 rounded-md bg-secondary/40 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>Or start with a clean document:</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleCreateBlankDoc('A4')}
              className="px-3 py-1.5 rounded-md bg-card hover:bg-secondary border border-border text-foreground font-medium transition-colors shadow-2xs cursor-pointer"
            >
              Create Blank Document (A4)
            </button>
            <button
              onClick={() => handleCreateBlankDoc('Letter')}
              className="px-3 py-1.5 rounded-md bg-card hover:bg-secondary border border-border text-foreground font-medium transition-colors shadow-2xs cursor-pointer"
            >
              Create Blank Document (Letter)
            </button>
          </div>
        </div>
      </div>
    );
  }

  const [isPropertiesOpen, setIsPropertiesOpen] = useState(true);

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden bg-background">
      {/* Top Document Bar & Editing Toolbar */}
      <EditorToolbar
        onExport={handleExport}
        onOpenSignatureModal={() => setIsSigModalOpen(true)}
        onOpenCertModal={() => setIsCertModalOpen(true)}
        onAddBlankPage={handleAddBlankPage}
        onCloseDocument={() => loadDocument(new Uint8Array(0), '')}
        isPropertiesOpen={isPropertiesOpen}
        onToggleProperties={() => setIsPropertiesOpen(!isPropertiesOpen)}
      />

      {/* Central Workspace: Left Page Strip + Center Document Canvas + Right Properties Panel */}
      <div className="flex flex-1 overflow-hidden relative min-h-0">
        {/* Left Page Strip with thumbnails */}
        <EditorSidebar
          onDeletePage={handleDeletePage}
          onDuplicatePage={handleDuplicatePage}
          onAddBlankPage={handleAddBlankPage}
        />

        {/* Central Document Canvas */}
        <DocumentCanvas />

        {/* Right Contextual Properties Panel */}
        {isPropertiesOpen && (
          <div className="shrink-0 h-full border-l border-border bg-card">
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

