'use client';

import React from 'react';
import { RotateCw, Trash2, Copy, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { cn } from '@/lib/utils';

interface EditorSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  onDeletePage: (pageIndex: number) => void;
  onDuplicatePage: (pageIndex: number) => void;
}

export function EditorSidebar({
  isOpen,
  onToggle,
  onDeletePage,
  onDuplicatePage,
}: EditorSidebarProps) {
  const { pageCount, currentPage, setCurrentPage, thumbnails } = usePdfStore();

  if (!isOpen) {
    return (
      <button
        onClick={onToggle}
        className="fixed left-2 top-24 z-20 p-2 rounded-xl glass border border-border shadow-lg text-muted-foreground hover:text-foreground"
        title="Show Page Thumbnails"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    );
  }

  return (
    <aside className="w-56 glass border-r border-border h-full flex flex-col z-20 relative transition-all">
      {/* Sidebar Header */}
      <div className="p-3 border-b border-border flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Pages ({pageCount})
        </span>
        <button
          onClick={onToggle}
          className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
          title="Collapse Sidebar"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Thumbnails Scroll Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {Array.from({ length: pageCount }, (_, idx) => {
          const pageNum = idx + 1;
          const isSelected = currentPage === pageNum;
          const thumbSrc = thumbnails[idx];

          return (
            <div
              key={pageNum}
              onClick={() => setCurrentPage(pageNum)}
              className={cn(
                'group relative rounded-xl border p-2 cursor-pointer transition-all',
                isSelected
                  ? 'border-blue-500 bg-blue-500/10 shadow-sm'
                  : 'border-border hover:border-blue-500/40 bg-card/60'
              )}
            >
              {/* Thumbnail Canvas Preview or Placeholder */}
              <div className="w-full aspect-[1/1.414] bg-white rounded-lg border border-border/80 overflow-hidden flex items-center justify-center relative shadow-sm">
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={`Page ${pageNum}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 gap-1">
                    <FileText className="w-6 h-6 stroke-1" />
                    <span className="text-[10px]">Page {pageNum}</span>
                  </div>
                )}
              </div>

              {/* Page Number & Hover Actions */}
              <div className="mt-1.5 flex items-center justify-between text-xs">
                <span
                  className={cn(
                    'font-medium text-xs',
                    isSelected ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-muted-foreground'
                  )}
                >
                  Page {pageNum}
                </span>

                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicatePage(idx);
                    }}
                    className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                    title="Duplicate Page"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeletePage(idx);
                    }}
                    disabled={pageCount <= 1}
                    className="p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive disabled:opacity-30"
                    title="Delete Page"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
