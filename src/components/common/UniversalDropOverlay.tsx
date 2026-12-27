'use client';

import React, { useState, useEffect, useRef } from 'react';
import { routeFile } from '@/lib/route-file';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Minimize2,
  Repeat,
  ScanText,
  UploadCloud,
  X,
  FileCheck,
} from 'lucide-react';
import { fileToUint8Array } from '@/lib/utils';
import { saveFileBytes } from '@/lib/cache/fileCache';
import { useRecentFilesStore } from '@/store/recentFilesStore';
import { usePdfStore } from '@/store/pdfStore';

export type DropActionTarget = 'open' | 'compress' | 'convert' | 'ocr';

export function UniversalDropOverlay() {
  const router = useRouter();
  const { addFile } = useRecentFilesStore();
  const { loadDocument } = usePdfStore();

  const [isDraggingOverWindow, setIsDraggingOverWindow] = useState(false);
  const [activeTarget, setActiveTarget] = useState<DropActionTarget>('open');
  const [isProcessingDrop, setIsProcessingDrop] = useState(false);
  const dragCounterRef = useRef(0);

  // Global Drag and Drop event listeners on window
  useEffect(() => {
    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      if (document.querySelector('main [data-drop-zone]')) return;
      // Only trigger if dragged item contains files
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
        dragCounterRef.current++;
        if (dragCounterRef.current === 1) {
          setIsDraggingOverWindow(true);
        }
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current--;
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setIsDraggingOverWindow(false);
      }
    };

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDropWindow = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsDraggingOverWindow(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dragCounterRef.current = 0;
        setIsDraggingOverWindow(false);
      }
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDropWindow);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDropWindow);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Handle file drop on specific target action
  const handleDropOnAction = async (e: React.DragEvent, target: DropActionTarget) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDraggingOverWindow(false);

    const files = Array.from(e.dataTransfer.files);
    if (!files || files.length === 0) return;

    const file = files[0];
    const name = file.name.toLowerCase();
    setIsProcessingDrop(true);

    try {
      if (target !== 'open' || file.type.startsWith('image/')) {
        const mode = /\.(docx?|rtf|odt|txt|md)$/.test(name) ? 'word-to-pdf'
          : /\.(xlsx?|csv|ods)$/.test(name) ? 'excel-to-pdf'
          : /\.(pptx?|odp)$/.test(name) ? 'slides-to-pdf'
          : file.type.startsWith('image/') ? 'images-to-pdf' : 'pdf-to-word';
        const path = target === 'compress' ? (file.type.startsWith('image/') ? '/image?tool=compress' : '/tools/compress-pdf')
          : target === 'convert' ? '/convert?mode=' + mode : target === 'ocr' ? '/ocr' : '/image';
        router.push(routeFile(path, file));
        return;
      }
      const bytes = await fileToUint8Array(file);
      const fileId = `rf-${Date.now()}`;
      await saveFileBytes(fileId, bytes);
      await saveFileBytes(file.name, bytes);

      // Default: 'open' -> Inspect extension and launch appropriate studio
      if (name.endsWith('.docx') || name.endsWith('.doc') || name.endsWith('.txt') || name.endsWith('.md')) {
        addFile({ id: fileId, name: file.name, type: 'Word', size: file.size, modified: 'Just now' });
        router.push(`/word?file=${encodeURIComponent(fileId)}`);
        return;
      }

      if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
        addFile({ id: fileId, name: file.name, type: 'Excel', size: file.size, modified: 'Just now' });
        router.push(`/excel?file=${encodeURIComponent(fileId)}`);
        return;
      }

      if (name.endsWith('.pptx') || name.endsWith('.ppt')) {
        addFile({ id: fileId, name: file.name, type: 'PowerPoint', size: file.size, modified: 'Just now' });
        router.push(`/powerpoint?file=${encodeURIComponent(fileId)}`);
        return;
      }

      // Default: PDF Editor
      await loadDocument(bytes, file.name);
      addFile({ id: fileId, name: file.name, type: 'PDF', size: file.size, modified: 'Just now' });
      router.push('/editor');
    } catch (err) {
      console.error('Error processing dropped document:', err);
    } finally {
      setIsProcessingDrop(false);
    }
  };

  if (!isDraggingOverWindow && !isProcessingDrop) return null;

  const actionTiles: Array<{
    id: DropActionTarget;
    title: string;
    description: string;
    icon: React.ElementType;
    colorClasses: {
      activeBorder: string;
      activeBg: string;
      iconBg: string;
      iconColor: string;
    };
  }> = [
    {
      id: 'open',
      title: 'Open in Studio',
      description: 'PDF Editor, Word Processor, Excel Sheets, or PowerPoint Slides',
      icon: FileText,
      colorClasses: {
        activeBorder: 'border-primary ring-2 ring-primary/30',
        activeBg: 'bg-primary/10',
        iconBg: 'bg-primary/15 text-primary',
        iconColor: 'text-primary',
      },
    },
    {
      id: 'compress',
      title: 'Compress Document',
      description: 'Shrink file size with client-side stream optimization',
      icon: Minimize2,
      colorClasses: {
        activeBorder: 'border-emerald-500 ring-2 ring-emerald-500/30',
        activeBg: 'bg-emerald-500/10',
        iconBg: 'bg-emerald-500/15 text-emerald-500',
        iconColor: 'text-emerald-500',
      },
    },
    {
      id: 'convert',
      title: 'Convert Document',
      description: 'Cross-convert between PDF, Word, Excel, and Image files',
      icon: Repeat,
      colorClasses: {
        activeBorder: 'border-blue-500 ring-2 ring-blue-500/30',
        activeBg: 'bg-blue-500/10',
        iconBg: 'bg-blue-500/15 text-blue-500',
        iconColor: 'text-blue-500',
      },
    },
    {
      id: 'ocr',
      title: 'Scan & OCR Text',
      description: 'Extract searchable text and structured tables with OCR',
      icon: ScanText,
      colorClasses: {
        activeBorder: 'border-purple-500 ring-2 ring-purple-500/30',
        activeBg: 'bg-purple-500/10',
        iconBg: 'bg-purple-500/15 text-purple-500',
        iconColor: 'text-purple-500',
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xl flex flex-col items-center justify-center p-4 sm:p-8 animate-in fade-in duration-150 select-none"
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={(e) => handleDropOnAction(e, 'open')}
    >
      <div className="relative w-full max-w-2xl bg-card border border-border rounded-xl shadow-2xl p-6 sm:p-8 flex flex-col items-center text-center space-y-6 animate-in zoom-in-95 duration-150">
        {/* Close hint */}
        <button
          onClick={() => {
            dragCounterRef.current = 0;
            setIsDraggingOverWindow(false);
          }}
          className="absolute top-4 right-4 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
          title="Cancel (Esc)"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Icon & Title */}
        <div className="space-y-2">
          <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 text-primary mx-auto flex items-center justify-center shadow-xs">
            <UploadCloud className="w-6 h-6 animate-bounce" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Drop Document to Process
          </h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Drag onto any specific action tile below, or drop anywhere to automatically open in its native studio. 100% private in-browser execution.
          </p>
        </div>

        {/* 4 Interactive Drop Action Target Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
          {actionTiles.map((tile) => {
            const Icon = tile.icon;
            const isHovered = activeTarget === tile.id;

            return (
              <div
                key={tile.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveTarget(tile.id);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveTarget(tile.id);
                }}
                onDrop={(e) => handleDropOnAction(e, tile.id)}
                className={`p-4 rounded-lg border-2 border-dashed transition-all flex items-start gap-3.5 text-left cursor-pointer ${
                  isHovered
                    ? `${tile.colorClasses.activeBorder} ${tile.colorClasses.activeBg} scale-[1.02] shadow-md`
                    : 'border-border/80 bg-secondary/30 hover:border-border hover:bg-secondary/50'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 transition-transform ${
                    isHovered ? 'scale-110' : ''
                  } ${tile.colorClasses.iconBg}`}
                >
                  <Icon className="w-4 h-4 stroke-2" />
                </div>

                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <span>{tile.title}</span>
                    {isHovered && <FileCheck className="w-3.5 h-3.5 text-primary" />}
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
                    {tile.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Keyboard Dismiss Helper */}
        <div className="text-[11px] text-muted-foreground pt-1">
          Release file to drop • Press <kbd className="px-1.5 py-0.5 rounded bg-secondary border border-border font-mono text-[10px]">ESC</kbd> to cancel
        </div>
      </div>
    </div>
  );
}
