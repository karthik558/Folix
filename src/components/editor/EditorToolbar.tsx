'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MousePointer,
  Hand,
  PenLine,
  Type,
  ImageIcon,
  Link as LinkIcon,
  MessageSquare,
  Highlighter,
  PenTool,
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
  Sun,
  Moon,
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

  const tools: { id: EditorTool; label: string; icon: React.ElementType }[] = [
    { id: 'select', label: 'Select', icon: MousePointer },
    { id: 'hand', label: 'Hand', icon: Hand },
    { id: 'text', label: 'Edit Text', icon: PenLine },
    { id: 'rectangle', label: 'Add Text', icon: Type },
    { id: 'stamp', label: 'Add Image', icon: ImageIcon },
    { id: 'form', label: 'Link', icon: LinkIcon },
    { id: 'form', label: 'Comment', icon: MessageSquare },
    { id: 'highlight', label: 'Highlight', icon: Highlighter },
    { id: 'draw', label: 'Draw', icon: PenTool },
    { id: 'redact', label: 'Redact', icon: EyeOff },
    { id: 'signature', label: 'Sign', icon: PenLine },
  ];

  const handleToolClick = (id: EditorTool, label: string) => {
    if (label === 'Sign' || id === 'signature') {
      onOpenSignatureModal();
    } else if (label === 'Add Image') {
      if (onAddImageClick) onAddImageClick();
    } else {
      setActiveTool(id);
    }
  };

  return (
    <div className="flex flex-col border-b border-border bg-card shrink-0 select-none">
      {/* 1. Top Window Bar: macOS Dots, Document Tabs, Zoom, View, Print & Avatar */}
      <div className="h-11 px-3 sm:px-4 flex items-center justify-between border-b border-border/70 bg-secondary/30">
        {/* Left: macOS Dots + Document Tabs */}
        <div className="flex items-center gap-3">
          {/* macOS window controls */}
          <div className="flex items-center gap-1.5 pr-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ED6A5E] hover:opacity-80 transition-opacity cursor-pointer inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#F5BF4F] hover:opacity-80 transition-opacity cursor-pointer inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#62C554] hover:opacity-80 transition-opacity cursor-pointer inline-block" />
          </div>

          {/* Document Tab matching Screenshot */}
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
                className="p-0.5 text-muted-foreground hover:text-foreground rounded transition-colors ml-1"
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
              className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              title="Add page / new tab"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right: History, Zoom, Search, Print & User Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground">
          {/* Undo / Redo */}
          <button
            onClick={undo}
            disabled={historyIndex <= 0}
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground disabled:opacity-30 transition-colors"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground disabled:opacity-30 transition-colors"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-3.5 w-px bg-border mx-0.5" />

          {/* Zoom Controller matching Screenshot: - 100% + */}
          <div className="flex items-center bg-secondary/80 rounded-md px-1 py-0.5 border border-border/80 text-xs text-foreground font-medium">
            <button
              onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
              className="p-1 text-muted-foreground hover:text-foreground rounded"
              title="Zoom out"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="font-mono text-xs w-11 text-center font-semibold">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(Math.min(2.5, zoom + 0.1))}
              className="p-1 text-muted-foreground hover:text-foreground rounded"
              title="Zoom in"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <div className="h-3.5 w-px bg-border mx-0.5" />

          <button
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground transition-colors"
            title="Search document"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
          <button
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground transition-colors"
            title="Page view mode"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => window.print()}
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground transition-colors hidden sm:inline-flex"
            title="Print document"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          {/* User Profile Avatar with warm coral ring matching Screenshot */}
          <div className="ml-1 w-6 h-6 rounded-full bg-primary/10 border-2 border-primary/80 flex items-center justify-center text-primary text-[10px] font-bold cursor-pointer hover:opacity-90">
            A
          </div>
        </div>
      </div>

      {/* 2. Secondary Sub-Toolbar matching Screenshot */}
      <div className="h-11 px-3 sm:px-4 flex items-center justify-between gap-3 overflow-x-auto">
        {/* Left Tools Row */}
        <div className="flex items-center gap-1 overflow-x-auto py-1">
          {tools.map((t, idx) => {
            const Icon = t.icon;
            const isActive =
              (t.label === 'Edit Text' && activeTool === 'text') ||
              (t.label === 'Select' && activeTool === 'select') ||
              (t.label === 'Hand' && activeTool === 'hand') ||
              (t.label === 'Highlight' && activeTool === 'highlight') ||
              (t.label === 'Draw' && activeTool === 'draw') ||
              (t.label === 'Redact' && activeTool === 'redact');

            return (
              <button
                key={`${t.label}-${idx}`}
                onClick={() => handleToolClick(t.id, t.label)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer',
                  isActive
                    ? 'bg-accent text-primary border border-primary/30 shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/80'
                )}
              >
                <Icon className={cn('w-3.5 h-3.5', isActive ? 'text-primary' : 'text-muted-foreground')} />
                <span>{t.label}</span>
              </button>
            );
          })}

          <button
            className="px-2 py-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary flex items-center gap-1"
            title="More tools"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
            <span>More</span>
          </button>
        </div>

        {/* Right Action: Export Button (Solid Terracotta matching Screenshot) */}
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
