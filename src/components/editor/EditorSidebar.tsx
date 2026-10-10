'use client';

import React from 'react';
import { usePdfStore } from '@/store/pdfStore';
import { cn } from '@/lib/utils';
import { FileText, Copy, Trash2, Plus } from 'lucide-react';

interface EditorSidebarProps {
  onDuplicatePage?: (index: number) => void;
  onDeletePage?: (index: number) => void;
  onAddBlankPage?: () => void;
}

export function EditorSidebar({
  onDuplicatePage,
  onDeletePage,
  onAddBlankPage,
}: EditorSidebarProps) {
  const { pageCount, currentPage, setCurrentPage, thumbnails } = usePdfStore();

  return (
    <aside className="w-32 sm:w-36 flex-shrink-0 border-r border-border bg-card flex flex-col h-full select-none overflow-hidden transition-colors">
      {/* Pages Header */}
      <div className="p-3 border-b border-border flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Pages ({pageCount})
        </span>
        {onAddBlankPage && (
          <button
            onClick={onAddBlankPage}
            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
            title="Add blank page"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Pages Vertical Strip */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {Array.from({ length: pageCount || 1 }, (_, idx) => {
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
                  'w-24 sm:w-28 aspect-[1/1.414] bg-white rounded-md overflow-hidden flex items-center justify-center relative shadow-sm transition-all',
                  isSelected
                    ? 'ring-2 ring-[#7C6CFF] shadow-md'
                    : 'border border-border/80 hover:border-[#7C6CFF]/60'
                )}
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={`Page ${pageNum}`}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 gap-1">
                    <FileText className="w-5 h-5 stroke-1" />
                  </div>
                )}
              </div>

              {/* Page Number Label matching screenshot */}
              <div className="mt-1 flex items-center justify-between w-full px-1">
                <span
                  className={cn(
                    'text-xs font-semibold',
                    isSelected ? 'text-[#7C6CFF] font-bold' : 'text-muted-foreground'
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
                  {onDeletePage && pageCount > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePage(idx);
                      }}
                      className="p-0.5 rounded text-muted-foreground hover:text-destructive"
                      title="Delete"
                    >
                      <Trash2 className="w-3 h-3" />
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
