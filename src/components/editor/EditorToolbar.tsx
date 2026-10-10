'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MousePointer,
  Hand,
  PenLine,
  Type,
  Image as ImageIcon,
  Link as LinkIcon,
  MessageSquare,
  Highlighter,
  EyeOff,
  PenTool,
  ShieldCheck,
  MoreHorizontal,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sun,
  Moon,
  Download,
  Share2,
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

  const [isDark, setIsDark] = useState(true);
  const [docName, setDocName] = useState(fileName || 'Contract_Project.pdf');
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

  const tools: { id: EditorTool; label: string; icon: React.ElementType }[] = [
    { id: 'select', label: 'Select', icon: MousePointer },
    { id: 'hand', label: 'Hand', icon: Hand },
    { id: 'text', label: 'Add Text', icon: Type },
    { id: 'highlight', label: 'Highlight', icon: Highlighter },
    { id: 'rectangle', label: 'Shape', icon: PenLine },
    { id: 'draw', label: 'Comment', icon: MessageSquare },
    { id: 'redact', label: 'Redact', icon: EyeOff },
    { id: 'signature', label: 'Sign', icon: PenTool },
  ];

  return (
    <div className="flex flex-col border-b border-border bg-card select-none">
      {/* 1. Top Document Bar matching screenshot */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-border">
        {/* Left: Back button + Document Name + Saved status */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#7C6CFF]" />
            {isEditingName ? (
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
                autoFocus
                className="px-2 py-0.5 rounded border border-border bg-background text-xs font-semibold text-foreground outline-none"
              />
            ) : (
              <span
                onClick={() => setIsEditingName(true)}
                className="font-semibold text-xs sm:text-sm text-foreground hover:underline cursor-pointer truncate max-w-[200px] sm:max-w-xs"
                title="Click to rename"
              >
                {docName}
              </span>
            )}
            <span className="hidden sm:inline-flex text-[10px] px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
              Saved Locally
            </span>
          </div>
        </div>

        {/* Center: Undo/Redo & Zoom Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 bg-muted/60 p-0.5 rounded-lg border border-border">
            <button
              onClick={undo}
              disabled={historyIndex <= 0}
              className="p-1.5 rounded text-muted-foreground hover:text-foreground disabled:opacity-40"
              title="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={historyIndex >= history.length - 1}
              className="p-1.5 rounded text-muted-foreground hover:text-foreground disabled:opacity-40"
              title="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom */}
          <div className="flex items-center gap-1 bg-muted/60 px-2 py-1 rounded-lg border border-border text-xs">
            <button
              onClick={() => setZoom(zoom - 0.15)}
              className="p-0.5 rounded hover:bg-background text-muted-foreground hover:text-foreground"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-xs w-10 text-center font-medium">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(zoom + 0.15)}
              className="p-0.5 rounded hover:bg-background text-muted-foreground hover:text-foreground"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Theme Toggle & Export Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
            title="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenCertModal}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 hover:bg-indigo-500/20 text-xs font-semibold border border-indigo-500/20"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Certify</span>
          </button>

          <button
            onClick={onExport}
            disabled={isSaving}
            className="px-4 py-1.5 rounded-lg bg-[#7C6CFF] hover:bg-[#6957F5] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Export'}</span>
          </button>
        </div>
      </div>

      {/* 2. Secondary Editing Toolbar matching screenshot */}
      <div className="h-11 px-4 flex items-center gap-1 overflow-x-auto bg-muted/20">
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
                'px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap',
                isActive
                  ? 'bg-[#7C6CFF] text-white font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
