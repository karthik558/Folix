'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MousePointer,
  Hand,
  PenLine,
  Type,
  ImageIcon,
  Highlighter,
  PenTool,
  Square,
  EyeOff,
  MoreHorizontal,
  Undo2,
  Redo2,
  Minus,
  Plus,
  Search,
  LayoutGrid,
  Printer,
  Download,
  X,
} from 'lucide-react';
import { usePdfStore, EditorTool } from '@/store/pdfStore';
import { cn } from '@/lib/utils';

interface EditorToolbarProps {
  onExport: () => void;
  onOpenSignatureModal: () => void;
  onOpenCertModal?: () => void;
  onAddBlankPage?: () => void;
  onCloseDocument?: () => void;
  onAddImageClick?: () => void;
}

export function EditorToolbar({
  onExport,
  onOpenSignatureModal,
  onOpenCertModal,
  onAddBlankPage,
  onCloseDocument,
  onAddImageClick,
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

  const [docName, setDocName] = useState(fileName || 'Untitled_Document.pdf');
  const [isEditingName, setIsEditingName] = useState(false);

  React.useEffect(() => {
    if (fileName) setDocName(fileName);
  }, [fileName]);

  const tools: { id: EditorTool; label: string; icon: React.ElementType; shortcut?: string }[] = [
    { id: 'select', label: 'Select', icon: MousePointer, shortcut: 'V' },
    { id: 'hand', label: 'Hand', icon: Hand, shortcut: 'H' },
    { id: 'text', label: 'Add Text', icon: Type, shortcut: 'T' },
    { id: 'highlight', label: 'Highlight', icon: Highlighter, shortcut: 'U' },
    { id: 'draw', label: 'Draw', icon: PenTool, shortcut: 'P' },
    { id: 'rectangle', label: 'Rectangle', icon: Square, shortcut: 'R' },
    { id: 'redact', label: 'Redact', icon: EyeOff, shortcut: 'X' },
    { id: 'signature', label: 'Sign', icon: PenLine, shortcut: 'S' },
    { id: 'stamp', label: 'Add Image', icon: ImageIcon },
  ];

  const handleToolClick = (id: EditorTool, label: string) => {
    if (label === 'Sign' || id === 'signature') {
      onOpenSignatureModal();
    } else if (label === 'Add Image' || id === 'stamp') {
      if (onAddImageClick) onAddImageClick();
    } else {
      setActiveTool(id);
    }
  };

  return (
    <div className="flex flex-col border-b border-border bg-card shrink-0 select-none">
      {/* 1. Top Window Bar: macOS Dots, Title Bar, Document Tab, Zoom, View, Print */}
      <div className="h-11 px-3 sm:px-4 flex items-center justify-between border-b border-border/70 bg-secondary/30">
        {/* Left: macOS Dots + Title Bar + Document Tabs */}
        <div className="flex items-center gap-3">
          {/* macOS window controls */}
          <div className="flex items-center gap-1.5 pr-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ED6A5E] hover:opacity-80 transition-opacity cursor-pointer inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#F5BF4F] hover:opacity-80 transition-opacity cursor-pointer inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#62C554] hover:opacity-80 transition-opacity cursor-pointer inline-block" />
          </div>

          {/* Title Bar Brand Indicator */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs pr-2 border-r border-border/70 select-none">
            <span className="font-bold text-foreground">Folix</span>
            <span className="text-muted-foreground/60 font-light">|</span>
            <span className="text-muted-foreground font-medium">PDF Editor</span>
          </div>

          {/* Document Tab */}
          <div className="flex items-center gap-1 bg-card border border-border/90 px-3 py-1 rounded-md shadow-2xs">
            {isEditingName ? (
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
                autoFocus
                className="text-xs font-semibold text-foreground bg-transparent outline-none max-w-40"
              />
            ) : (
              <span
                onClick={() => setIsEditingName(true)}
                className="text-xs font-semibold text-foreground hover:underline cursor-pointer truncate max-w-40 sm:max-w-xs"
                title="Click to rename"
              >
                {docName}
              </span>
            )}

            {onCloseDocument && (
              <button
                onClick={onCloseDocument}
                className="p-0.5 text-muted-foreground hover:text-foreground rounded transition-colors ml-1 cursor-pointer"
                title="Close document tab"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Add Tab Button */}
          {onAddBlankPage && (
            <button
              onClick={onAddBlankPage}
              className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Add page / new tab"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right: History, Zoom, Search, Print & Document Status */}
        <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground">
          {/* Undo / Redo */}
          <button
            onClick={undo}
            disabled={historyIndex <= 0}
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground disabled:opacity-30 transition-colors cursor-pointer"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground disabled:opacity-30 transition-colors cursor-pointer"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-3.5 w-px bg-border mx-0.5" />

          {/* Zoom Controller */}
          <div className="flex items-center bg-secondary/80 rounded-md px-1 py-0.5 border border-border/80 text-xs text-foreground font-medium">
            <button
              onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
              className="p-1 text-muted-foreground hover:text-foreground rounded cursor-pointer"
              title="Zoom out"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="font-mono text-xs w-11 text-center font-semibold select-none">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(Math.min(2.5, zoom + 0.1))}
              className="p-1 text-muted-foreground hover:text-foreground rounded cursor-pointer"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-3.5 w-px bg-border mx-0.5" />

          <button
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
            title="Search document"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
          <button
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
            title="Page view mode"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => window.print()}
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground transition-colors hidden sm:inline-flex cursor-pointer"
            title="Print document"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          {/* Document Status Indicator */}
          <div className="hidden md:flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium bg-secondary/60 px-2 py-0.5 rounded-full border border-border/50 select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Ready</span>
          </div>
        </div>
      </div>

      {/* 2. Secondary Sub-Toolbar: Editing Tools & Export Action */}
      <div className="h-11 px-3 sm:px-4 flex items-center justify-between gap-3 overflow-x-auto">
        {/* Left Tools Row */}
        <div className="flex items-center gap-1 overflow-x-auto py-1">
          {tools.map((t, idx) => {
            const Icon = t.icon;
            const isActive = activeTool === t.id;

            return (
              <button
                key={`${t.label}-${idx}`}
                onClick={() => handleToolClick(t.id, t.label)}
                title={t.shortcut ? `${t.label} (${t.shortcut})` : t.label}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer',
                  isActive
                    ? 'bg-accent text-primary border border-primary/30 shadow-2xs font-bold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/80'
                )}
              >
                <Icon className={cn('w-3.5 h-3.5', isActive ? 'text-primary' : 'text-muted-foreground')} />
                <span>{t.label}</span>
                {t.shortcut && (
                  <span className={cn(
                    'hidden lg:inline text-[9px] px-1 py-0.2 rounded font-mono',
                    isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground/50'
                  )}>
                    {t.shortcut}
                  </span>
                )}
              </button>
            );
          })}

          <button
            className="px-2 py-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary flex items-center gap-1 cursor-pointer"
            title="More tools"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
            <span>More</span>
          </button>
        </div>

        {/* Right Action: Export Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onExport}
            disabled={isSaving}
            className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all hover:shadow-md disabled:opacity-50 cursor-pointer active:scale-[0.98]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Export'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

