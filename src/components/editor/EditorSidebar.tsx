'use client';

import React, { useState } from 'react';
import { usePdfStore } from '@/store/pdfStore';
import { cn } from '@/lib/utils';
import {
  FileText,
  RotateCw,
  Trash2,
  Plus,
  Copy,
  Layers,
} from 'lucide-react';

interface EditorSidebarProps {
  onDuplicatePage?: (index: number) => void;
  onDeletePage?: (index: number) => void;
  onAddBlankPage?: () => void;
  onRotatePage?: (index: number) => void;
}

export function EditorSidebar({
  onDuplicatePage,
  onDeletePage,
  onAddBlankPage,
  onRotatePage,
}: EditorSidebarProps) {
  const { pageCount, currentPage, setCurrentPage, thumbnails } = usePdfStore();

  const totalPages = Math.max(pageCount || 1, 1);

  return (
    <aside className="w-48 sm:w-52 shrink-0 border-r border-border bg-card flex flex-col h-full select-none overflow-hidden transition-colors">
      {/* 1. Clean Pages Panel Header with Page Count & Action Toolbar */}
      <div className="h-11 px-3 border-b border-border flex items-center justify-between text-xs font-semibold text-foreground bg-secondary/30">
        <div className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-primary" />
          <span>Pages</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded bg-secondary text-muted-foreground font-mono font-medium">
            {totalPages}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {onRotatePage && (
            <button
              onClick={() => onRotatePage(currentPage - 1)}
              className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Rotate current page"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          )}

          {onAddBlankPage && (
            <button
              onClick={onAddBlankPage}
              className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Add blank page"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}

          {onDuplicatePage && (
            <button
              onClick={() => onDuplicatePage(currentPage - 1)}
              className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Duplicate current page"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          {onDeletePage && (
            <button
              onClick={() => onDeletePage(currentPage - 1)}
              disabled={totalPages <= 1}
              className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 disabled:opacity-30 transition-colors cursor-pointer"
              title="Delete current page"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Pages Vertical Strip matching Screenshot */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {Array.from({ length: totalPages }, (_, idx) => {
          const pageNum = idx + 1;
          const isSelected = currentPage === pageNum;
          const thumbSrc = thumbnails[idx];

          return (
            <div
              key={pageNum}
              onClick={() => setCurrentPage(pageNum)}
              className="flex flex-col items-center group cursor-pointer"
            >
              {/* Thumbnail sheet */}
              <div
                className={cn(
                  'w-32 sm:w-36 aspect-[1/1.414] bg-white rounded-md overflow-hidden flex items-center justify-center relative shadow-sm transition-all',
                  isSelected
                    ? 'ring-2 ring-primary shadow-sm'
                    : 'border border-border/90 hover:border-primary/50'
                )}
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={`Page ${pageNum}`}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full p-2 flex flex-col items-center justify-center text-muted-foreground bg-white select-none pointer-events-none gap-1">
                    <FileText className="w-5 h-5 opacity-40 text-muted-foreground stroke-1" />
                    <span className="text-[9px] text-muted-foreground/70 font-mono">Page {pageNum}</span>
                  </div>
                )}
              </div>

              {/* Page Number Label */}
              <div className="mt-1.5 flex items-center justify-between w-full px-2">
                <span
                  className={cn(
                    'text-xs font-bold',
                    isSelected ? 'text-primary' : 'text-muted-foreground'
                  )}
                >
                  {pageNum}
                </span>

                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                  {onDuplicatePage && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicatePage(idx);
                      }}
                      className="p-0.5 rounded text-muted-foreground hover:text-foreground"
                      title="Duplicate"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
