'use client';

import React, { useState } from 'react';
import { usePdfStore } from '@/store/pdfStore';
import { EditorToolbar } from '@/components/editor/EditorToolbar';
import { EditorSidebar } from '@/components/editor/EditorSidebar';
import { DocumentCanvas } from '@/components/editor/DocumentCanvas';
import { SignatureModal } from '@/components/editor/SignatureModal';
import { CertModal } from '@/components/editor/CertModal';
import { DropZone } from '@/components/common/DropZone';
import { createBlankPdf } from '@/lib/pdf/core';
import { applyAnnotationsToPdf } from '@/lib/pdf/annotations';
import { applyTrueRedactions } from '@/lib/pdf/redact';
import { duplicatePages, deletePages, insertBlankPages } from '@/lib/pdf/organize';
import { fileToUint8Array, downloadUint8Array } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { FilePlus, Sparkles, Layers, FileEdit } from 'lucide-react';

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

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSigModalOpen, setIsSigModalOpen] = useState(false);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // File loading
  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    await loadDocument(bytes, file.name);
  };

  const handleCreateBlankDoc = async (size: 'A4' | 'Letter' = 'A4') => {
    const blankBytes = await createBlankPdf({
      size,
      pageCount: 1,
      title: 'New Document',
    });
    await loadDocument(blankBytes, 'New_Document.pdf');
  };

  // Page Operations from Sidebar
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
      const outName = fileName.replace(/\.pdf$/i, '') + '_edited.pdf';
      downloadUint8Array(resultBytes, outName);

      // Micro-delight
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
        });
      } catch {
        // Ignore in environments where canvas is limited
      }
    } catch (err) {
      console.error('Failed to export PDF:', err);
      alert('Error during document export. Please review your modifications.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden bg-background">
      {/* If no document loaded: Show clean onboarding upload workspace */}
      {!pdfBytes ? (
        <div className="flex-1 flex items-center justify-center p-6 canvas-bg">
          <div className="w-full max-w-xl bg-card border border-border rounded-3xl p-8 sm:p-10 shadow-2xl space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-blue-500/20">
                <FileEdit className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Studio PDF Editor
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Full desktop-grade editor with text overlays, freehand drawing, shapes, stamps, electronic signatures, and true irreversible redaction.
              </p>
            </div>

            <DropZone
              onFilesSelected={handleFilesSelected}
              title="Drop your PDF here to edit"
              subtitle="All document manipulation runs 100% locally in your browser"
            />

            <div className="pt-2 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>Or create a brand new blank document:</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleCreateBlankDoc('A4')}
                  className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-medium transition-colors"
                >
                  Blank A4
                </button>
                <button
                  onClick={() => handleCreateBlankDoc('Letter')}
                  className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-medium transition-colors"
                >
                  Blank Letter
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Document is loaded: Full Acrobat-Class Studio Workspace */
        <div className="flex flex-col flex-1 h-full overflow-hidden">
          {/* Top Toolbar */}
          <EditorToolbar
            onExport={handleExport}
            onOpenSignatureModal={() => setIsSigModalOpen(true)}
            onOpenCertModal={() => setIsCertModalOpen(true)}
            onAddBlankPage={handleAddBlankPage}
          />

          {/* Central Workspace */}
          <div className="flex flex-1 overflow-hidden relative">
            {/* Left Thumbnail Sidebar */}
            <EditorSidebar
              isOpen={isSidebarOpen}
              onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
              onDeletePage={handleDeletePage}
              onDuplicatePage={handleDuplicatePage}
            />

            {/* Document Canvas */}
            <DocumentCanvas />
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
      )}
    </div>
  );
}
