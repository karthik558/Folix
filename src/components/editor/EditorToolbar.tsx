'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MousePointer,
  Hand, Link2, MessageSquare,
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
  SlidersHorizontal,
} from 'lucide-react';
import { usePdfStore, EditorTool } from '@/store/pdfStore';
import { cn } from '@/lib/utils';

interface EditorToolbarProps {
  exporting?: boolean;
  onExport: () => void;
  onOpenSignatureModal: () => void;
  onOpenCertModal?: () => void;
  onAddBlankPage?: () => void;
  onCloseDocument?: () => void;
  onAddImageClick?: () => void;
  isPropertiesOpen?: boolean;
  onToggleProperties?: () => void;
}

export function EditorToolbar({
  exporting: isSaving,
  onExport,
  onOpenSignatureModal,
  onOpenCertModal,
  onAddBlankPage,
  onCloseDocument,
  onAddImageClick,
  isPropertiesOpen,
  onToggleProperties,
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
  } = usePdfStore();

  const [docName, setDocName] = useState(fileName || 'Untitled_Document.pdf');
  const [isEditingName, setIsEditingName] = useState(false);
  const imageInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (fileName) setDocName(fileName);
  }, [fileName]);

  const tools: { id: EditorTool; label: string; icon: React.ElementType; shortcut?: string }[] = [
    { id: 'select', label: 'Select / Edit Text', icon: MousePointer, shortcut: 'V' },
    { id: 'hand', label: 'Hand', icon: Hand, shortcut: 'H' },
    { id: 'text', label: 'Add Text', icon: Type, shortcut: 'T' },
    { id: 'highlight', label: 'Highlight', icon: Highlighter, shortcut: 'U' },
    { id: 'draw', label: 'Draw', icon: PenTool, shortcut: 'P' },
    { id: 'rectangle', label: 'Shape', icon: Square, shortcut: 'R' },
    { id: 'link', label: 'Link', icon: Link2 },
    { id: 'comment', label: 'Note', icon: MessageSquare },
    { id: 'redact', label: 'Redact', icon: EyeOff, shortcut: 'X' },
    { id: 'signature', label: 'Sign', icon: PenLine, shortcut: 'S' },
    { id: 'stamp', label: 'Add Image', icon: ImageIcon },
  ];

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const { currentPage, addAnnotation } = usePdfStore.getState();
        addAnnotation({
          id: `img_${Date.now()}`,
          pageIndex: Math.max(0, currentPage - 1),
          type: 'image',
          imageDataUrl: reader.result,
          x: 60,
          y: 80,
          width: 180,
          height: 120,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleToolClick = (id: EditorTool, label: string) => {
    if (label === 'Sign' || id === 'signature') {
      onOpenSignatureModal();
    } else if (label === 'Add Image' || id === 'stamp') {
      if (onAddImageClick) {
        onAddImageClick();
      } else {
        imageInputRef.current?.click();
      }
    } else {
      setActiveTool(id);
    }
  };

  return (
    <div className="flex flex-col border-b border-border bg-card shrink-0 select-none">
      {/* Hidden File Input for Add Image */}
      <input
        data-editor-image
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageFileChange}
      />

      {/* 1. Top Document Tab Bar: Clean Document Tab & Controls (No macOS Dots or Extra Brand Text) */}
      <div className="h-11 px-3 sm:px-4 flex items-center justify-between overflow-x-auto border-b border-border/70 bg-secondary/30">
        {/* Left: Document Tab & Add Page */}
        <div className="flex items-center gap-2">
          {/* Document Tab */}
          <div className="flex items-center gap-2 bg-card border border-border px-3 py-1 rounded-md shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Loaded locally" />
            {isEditingName ? (
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                onBlur={() => {
                  const name = docName.trim() || fileName;
                  usePdfStore.setState({ fileName: /\.pdf$/i.test(name) ? name : name + '.pdf' });
                  setIsEditingName(false);
                }}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                autoFocus
                className="text-xs font-semibold text-foreground bg-transparent outline-none max-w-48"
              />
            ) : (
              <span
                onClick={() => setIsEditingName(true)}
                className="text-xs font-semibold text-foreground hover:underline cursor-pointer truncate max-w-48 sm:max-w-xs"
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

          {/* Add Tab / Page Button */}
          {onAddBlankPage && (
            <button
              onClick={onAddBlankPage}
              className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Add blank page"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right: History, Zoom, Search, Print */}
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
            onClick={() => window.print()}
            className="p-1.5 rounded hover:bg-secondary hover:text-foreground transition-colors hidden sm:inline-flex cursor-pointer"
            title="Print document (Ctrl+P / ⌘P)"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          {onToggleProperties && (
            <button
              onClick={onToggleProperties}
              className={cn(
                'p-1.5 rounded transition-colors cursor-pointer flex items-center gap-1 text-xs',
                isPropertiesOpen
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
              title="Toggle Text & Style Properties (Side Panel)"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline text-[11px]">Styles</span>
            </button>
          )}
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
                aria-pressed={isActive}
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

