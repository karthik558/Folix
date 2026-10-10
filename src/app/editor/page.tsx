'use client';

import React, { useState, useEffect } from 'react';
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
import { FileEdit, FilePlus } from 'lucide-react';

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

  // If initial load and empty, check if we should auto-create sample or keep upload zone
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
      pageCount: 4,
      title: 'Project Contract Agreement',
    });
    await loadDocument(blankBytes, 'Project_Contract.pdf');

    addFile({
      name: 'Project_Contract.pdf',
      size: blankBytes.byteLength,
      modified: 'Just now',
      pageCount: 4,
      isStarred: true,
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
      const outName = fileName.replace(/\.pdf$/i, '') + '_edited.pdf';
      downloadUint8Array(resultBytes, outName);
    } catch (err) {
      console.error('Failed to export PDF:', err);
      alert('Error during document export. Please review your modifications.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      {/* If no document loaded: Show clean onboarding upload workspace */}
      {!pdfBytes ? (
        <div className="flex-1 flex items-center justify-center p-6 canvas-workspace">
          <div className="w-full max-w-lg bg-card border border-border rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="space-y-1 text-center">
              <div className="w-10 h-10 rounded-xl bg-[#7C6CFF] text-white flex items-center justify-center mx-auto shadow-sm">
                <FileEdit className="w-5 h-5 stroke-[2]" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                OpenPDF Studio Editor
              </h1>
              <p className="text-xs text-muted-foreground">
                Desktop-grade PDF editor. Add text, annotations, signatures, and redactions.
              </p>
            </div>

            <DropZone
              onFilesSelected={handleFilesSelected}
              title="Drop PDF file to open in editor"
              subtitle="Runs locally in browser with zero server uploads"
            />

            <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
              <span>Or start from scratch:</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleCreateBlankDoc('A4')}
                  className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-foreground font-semibold transition-colors"
                >
                  Contract Template (A4)
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Document is loaded: Full Acrobat-Class Studio Workspace matching screenshot */
        <div className="flex flex-col flex-1 h-screen overflow-hidden">
          {/* Top Document Bar & Editing Toolbar */}
          <EditorToolbar
            onExport={handleExport}
            onOpenSignatureModal={() => setIsSigModalOpen(true)}
            onOpenCertModal={() => setIsCertModalOpen(true)}
            onAddBlankPage={handleAddBlankPage}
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
      )}
    </div>
  );
}
