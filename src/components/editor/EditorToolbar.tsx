'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MousePointer,
  Hand,
  PenLine,
  Type,
  Image as ImageIcon,
  MessageSquare,
  Highlighter,
  EyeOff,
  PenTool,
  ShieldCheck,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
  Download,
  FileText,
  ArrowLeft,
  Check,
} from 'lucide-react';
import { usePdfStore, EditorTool } from '@/store/pdfStore';
import { cn } from '@/lib/utils';

interface EditorToolbarProps {
  onExport: () => void;
  onOpenSignatureModal: () => void;
  onOpenCertModal: () => void;
  onAddBlankPage?: () => void;
}

export function EditorToolbar({
  onExport,
  onOpenSignatureModal,
  onOpenCertModal,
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

  const [isDark, setIsDark] = useState(false);
  const [docName, setDocName] = useState(fileName || 'Document.pdf');
  const [isEditingName, setIsEditingName] = useState(false);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    }
  };

  // Acrobat Tool Groups: Navigation | Editing | Review | Document Operations
  const navTools: { id: EditorTool; label: string; icon: React.ElementType }[] = [
    { id: 'select', label: 'Select', icon: MousePointer },
    { id: 'hand', label: 'Hand', icon: Hand },
  ];

  const editTools: { id: EditorTool; label: string; icon: React.ElementType }[] = [
    { id: 'text', label: 'Add Text', icon: Type },
    { id: 'rectangle', label: 'Shape', icon: PenLine },
  ];

  const reviewTools: { id: EditorTool; label: string; icon: React.ElementType }[] = [
    { id: 'highlight', label: 'Highlight', icon: Highlighter },
    { id: 'draw', label: 'Comment', icon: MessageSquare },
  ];

  const docTools: { id: EditorTool; label: string; icon: React.ElementType }[] = [
    { id: 'redact', label: 'Redact', icon: EyeOff },
    { id: 'signature', label: 'Sign', icon: PenTool },
  ];

  const renderToolButton = (t: { id: EditorTool; label: string; icon: React.ElementType }) => {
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
          'px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap',
          isActive
            ? 'bg-[#F5E6DE] text-[#C56848] border border-[#C56848]/30 dark:bg-[#3E2B25] dark:text-[#E88C6E]'
            : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
        )}
      >
        <Icon className="w-3.5 h-3.5" />
        <span>{t.label}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col border-b border-border bg-card select-none z-30 shadow-2xs">
      {/* 1. Top Document Header */}
      <div className="h-13 px-4 flex items-center justify-between border-b border-border bg-card">
        {/* Left: Back button + Document Name + Saved status */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            title="Back to files"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#C56848]" />
            {isEditingName ? (
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
                autoFocus
                className="px-2 py-0.5 rounded border border-[#C56848] bg-card text-xs font-medium text-foreground outline-none"
              />
            ) : (
              <span
                onClick={() => setIsEditingName(true)}
                className="font-medium text-xs sm:text-sm text-foreground hover:underline cursor-pointer truncate max-w-[200px] sm:max-w-xs"
                title="Click to rename"
              >
                {docName}
              </span>
            )}
            <span className="hidden sm:inline-flex text-[10px] px-1.5 py-0.2 rounded bg-secondary text-muted-foreground border border-border/80">
              Saved locally
            </span>
          </div>
        </div>

        {/* Center: Undo/Redo & Zoom Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-secondary/60 p-0.5 rounded border border-border">
            <button
              onClick={undo}
              disabled={historyIndex <= 0}
              className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-30"
              title="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={historyIndex >= history.length - 1}
              className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-30"
              title="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom */}
          <div className="flex items-center gap-1 bg-secondary/60 px-1.5 py-0.5 rounded border border-border text-xs">
            <button
              onClick={() => setZoom(Math.max(0.25, zoom - 0.15))}
              className="p-0.5 rounded hover:bg-card text-muted-foreground hover:text-foreground"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-xs w-9 text-center font-medium">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(Math.min(3, zoom + 0.15))}
              className="p-0.5 rounded hover:bg-card text-muted-foreground hover:text-foreground"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Theme Toggle, Certify & Export Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            title="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenCertModal}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium border border-border transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#34765A]" />
            <span>Certify</span>
          </button>

          <button
            onClick={onExport}
            disabled={isSaving}
            className="px-3.5 py-1.5 rounded bg-[#C56848] hover:bg-[#AD563A] text-white text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Export'}</span>
          </button>
        </div>
      </div>

      {/* 2. Acrobat Functional Editing Toolbar with Separators */}
      <div className="h-10 px-4 flex items-center gap-2 overflow-x-auto bg-card border-b border-border/80">
        {/* Navigation Group */}
        <div className="flex items-center gap-1">
          {navTools.map(renderToolButton)}
        </div>

        <div className="h-4 w-px bg-border flex-shrink-0" />

        {/* Editing Group */}
        <div className="flex items-center gap-1">
          {editTools.map(renderToolButton)}
        </div>

        <div className="h-4 w-px bg-border flex-shrink-0" />

        {/* Review Group */}
        <div className="flex items-center gap-1">
          {reviewTools.map(renderToolButton)}
        </div>

        <div className="h-4 w-px bg-border flex-shrink-0" />

        {/* Document Operations Group */}
        <div className="flex items-center gap-1">
          {docTools.map(renderToolButton)}
        </div>
      </div>
    </div>
  );
}
