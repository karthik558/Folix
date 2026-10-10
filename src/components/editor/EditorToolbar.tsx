'use client';

import React from 'react';
import {
  MousePointer,
  Type,
  Highlighter,
  Square,
  Pen,
  FileSignature,
  EyeOff,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Undo2,
  Redo2,
  Download,
  Plus,
  ShieldCheck,
  CheckSquare,
} from 'lucide-react';
import { usePdfStore, EditorTool } from '@/store/pdfStore';
import { cn } from '@/lib/utils';

interface EditorToolbarProps {
  onExport: () => void;
  onOpenSignatureModal: () => void;
  onOpenCertModal: () => void;
  onAddBlankPage: () => void;
}

export function EditorToolbar({
  onExport,
  onOpenSignatureModal,
  onOpenCertModal,
  onAddBlankPage,
}: EditorToolbarProps) {
  const {
    activeTool,
    setActiveTool,
    currentPage,
    pageCount,
    setCurrentPage,
    zoom,
    setZoom,
    rotation,
    setRotation,
    undo,
    redo,
    historyIndex,
    history,
    isSaving,
  } = usePdfStore();

  const tools: { id: EditorTool; label: string; icon: React.ElementType }[] = [
    { id: 'select', label: 'Select', icon: MousePointer },
    { id: 'text', label: 'Text Box', icon: Type },
    { id: 'highlight', label: 'Highlight', icon: Highlighter },
    { id: 'rectangle', label: 'Shape', icon: Square },
    { id: 'draw', label: 'Pencil', icon: Pen },
    { id: 'signature', label: 'Signature', icon: FileSignature },
    { id: 'redact', label: 'Redact', icon: EyeOff },
    { id: 'form', label: 'Form Field', icon: CheckSquare },
  ];

  return (
    <div className="w-full glass border-b border-border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-foreground">
      {/* Tool Selector */}
      <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-xl border border-border">
        {tools.map((t) => {
          const Icon = t.icon;
          const isActive = activeTool === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                if (t.id === 'signature') {
                  onOpenSignatureModal();
                } else {
                  setActiveTool(t.id);
                }
              }}
              className={cn(
                'p-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5',
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-background'
              )}
              title={t.label}
            >
              <Icon className="w-4 h-4" />
              <span className="hidden xl:inline text-xs">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Page Navigation & Zoom */}
      <div className="flex items-center gap-2">
        {/* Page Switcher */}
        <div className="flex items-center gap-1 bg-secondary/80 px-2 py-1 rounded-xl border border-border text-xs">
          <button
            onClick={() => setCurrentPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1 rounded hover:bg-background disabled:opacity-40"
            title="Previous Page"
          >
            ←
          </button>
          <span className="font-mono px-1 font-medium">
            {currentPage} / {pageCount || 1}
          </span>
          <button
            onClick={() => setCurrentPage(currentPage + 1)}
            disabled={currentPage >= pageCount}
            className="p-1 rounded hover:bg-background disabled:opacity-40"
            title="Next Page"
          >
            →
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 bg-secondary/80 px-2 py-1 rounded-xl border border-border text-xs">
          <button
            onClick={() => setZoom(zoom - 0.15)}
            disabled={zoom <= 0.4}
            className="p-1 rounded hover:bg-background disabled:opacity-40"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-xs w-10 text-center font-medium">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(zoom + 0.15)}
            disabled={zoom >= 2.5}
            className="p-1 rounded hover:bg-background disabled:opacity-40"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Rotate Page */}
        <button
          onClick={() => setRotation(rotation + 90)}
          className="p-2 rounded-xl bg-secondary/80 border border-border text-muted-foreground hover:text-foreground hover:bg-secondary text-xs"
          title="Rotate 90° Clockwise"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        {/* Undo / Redo */}
        <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-xl border border-border">
          <button
            onClick={undo}
            disabled={historyIndex <= 0}
            className="p-1 rounded hover:bg-background disabled:opacity-40 text-muted-foreground hover:text-foreground"
            title="Undo (⌘Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
            className="p-1 rounded hover:bg-background disabled:opacity-40 text-muted-foreground hover:text-foreground"
            title="Redo (⌘⇧Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Primary Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onAddBlankPage}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium transition-colors"
          title="Insert Blank Page"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Page</span>
        </button>

        <button
          onClick={onOpenCertModal}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-xs font-medium transition-colors"
          title="Cryptographic X.509 Certification"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Certify</span>
        </button>

        <button
          onClick={onExport}
          disabled={isSaving}
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-all disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isSaving ? 'Saving...' : 'Export PDF'}</span>
        </button>
      </div>
    </div>
  );
}
