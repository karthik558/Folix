'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MousePointer,
  Hand,
  PenLine,
  Type,
  Highlighter,
  EyeOff,
  PenTool,
  ShieldCheck,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Download,
  FileText,
  ArrowLeft,
  X,
} from 'lucide-react';
import { usePdfStore, EditorTool } from '@/store/pdfStore';
import { cn } from '@/lib/utils';

interface EditorToolbarProps {
  onExport: () => void;
  onOpenSignatureModal: () => void;
  onOpenCertModal: () => void;
  onAddBlankPage?: () => void;
  onCloseDocument?: () => void;
}

export function EditorToolbar({
  onExport,
  onOpenSignatureModal,
  onOpenCertModal,
  onCloseDocument,
}: EditorToolbarProps) {
  const {
    fileName,
    activeTool,
    setActiveTool,
    zoom,
    setZoom,
    undo,
    redo,
    historyIndex,
    history,
    isSaving,
  } = usePdfStore();

  const [docName, setDocName] = useState(fileName || 'Document.pdf');
  const [isEditingName, setIsEditingName] = useState(false);

  const tools: { id: EditorTool; label: string; icon: React.ElementType }[] = [
    { id: 'select', label: 'Select', icon: MousePointer },
    { id: 'hand', label: 'Hand', icon: Hand },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'rectangle', label: 'Shape', icon: PenLine },
    { id: 'highlight', label: 'Highlight', icon: Highlighter },
    { id: 'redact', label: 'Redact', icon: EyeOff },
    { id: 'signature', label: 'Sign', icon: PenTool },
  ];

  const handleToolClick = (id: EditorTool) => {
    if (id === 'signature') {
      onOpenSignatureModal();
    } else {
      setActiveTool(id);
    }
  };

  return (
    <div className="sticky top-0 z-30 glass border-b border-border px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 select-none">
      {/* Left: Navigation, Change File & Document Name */}
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          href="/tools"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-xs font-medium text-muted-foreground hover:text-foreground transition-colors shrink-0"
          title="Back to all tools"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Back to tools</span>
        </Link>

        {onCloseDocument && (
          <button
            onClick={onCloseDocument}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 rounded-md hover:bg-secondary transition-colors shrink-0"
            title="Close document and choose another file"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Change file</span>
          </button>
        )}

        <div className="h-4 w-px bg-border shrink-0" />

        {/* Editable Title */}
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-primary shrink-0" />
          {isEditingName ? (
            <input
              type="text"
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              onBlur={() => setIsEditingName(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
              autoFocus
              className="px-2 py-0.5 rounded border border-primary bg-card text-xs font-medium text-foreground outline-none max-w-44 sm:max-w-xs"
            />
          ) : (
            <span
              onClick={() => setIsEditingName(true)}
              className="font-medium text-xs sm:text-sm text-foreground hover:underline cursor-pointer truncate max-w-36 sm:max-w-xs"
              title="Click to rename"
            >
              {docName}
            </span>
          )}
          <span className="hidden lg:inline-flex text-[10px] px-1.5 py-0.5 rounded-full bg-secondary text-muted-foreground font-medium shrink-0">
            Saved locally
          </span>
        </div>
      </div>

      {/* Center: Editing Tools */}
      <div className="flex items-center bg-secondary/50 p-1 rounded-lg border border-border overflow-x-auto gap-0.5 shrink-0">
        {tools.map((t) => {
          const Icon = t.icon;
          const isActive = activeTool === t.id;
          return (
            <button
              key={t.id}
              onClick={() => handleToolClick(t.id)}
              className={cn(
                'px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap',
                isActive
                  ? 'bg-card text-primary font-semibold shadow-xs border border-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-card/60'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: History, Zoom, Certify & Export */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Undo/Redo */}
        <div className="flex items-center bg-secondary/70 p-0.5 rounded-md border border-border/60">
          <button
            onClick={undo}
            disabled={historyIndex <= 0}
            className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
            className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Zoom */}
        <div className="flex items-center gap-1 bg-secondary/70 px-1.5 py-0.5 rounded-md border border-border/60 text-xs">
          <button
            onClick={() => setZoom(Math.max(0.5, zoom - 0.15))}
            className="p-0.5 rounded hover:bg-card text-muted-foreground hover:text-foreground transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-xs w-9 text-center font-medium">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(Math.min(2.5, zoom + 0.15))}
            className="p-0.5 rounded hover:bg-card text-muted-foreground hover:text-foreground transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Certify Modal */}
        <button
          onClick={onOpenCertModal}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium border border-border transition-colors"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Certify</span>
        </button>

        {/* Export PDF */}
        <button
          onClick={onExport}
          disabled={isSaving}
          className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isSaving ? 'Saving...' : 'Export'}</span>
        </button>
      </div>
    </div>
  );
}
