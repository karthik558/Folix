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
  LayoutGrid,
  MoreVertical,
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
  const [activeTab, setActiveTab] = useState<'pages' | 'bookmarks' | 'attachments'>('pages');

  const totalPages = Math.max(pageCount || 4, 4);

  return (
    <aside className="w-48 sm:w-52 shrink-0 border-r border-border bg-card flex flex-col h-full select-none overflow-hidden transition-colors">
      {/* 1. Header Tabs matching Screenshot: Pages, Bookmarks, Attachments */}
      <div className="flex items-center border-b border-border text-xs px-2 pt-2 bg-secondary/30">
        <button
          onClick={() => setActiveTab('pages')}
          className={cn(
            'px-2.5 py-1.5 font-bold text-xs border-b-2 transition-colors cursor-pointer',
            activeTab === 'pages'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          Pages
        </button>
        <button
          onClick={() => setActiveTab('bookmarks')}
          className={cn(
            'px-2.5 py-1.5 font-semibold text-xs border-b-2 transition-colors cursor-pointer',
            activeTab === 'bookmarks'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          Bookmarks
        </button>
        <button
          onClick={() => setActiveTab('attachments')}
          className={cn(
            'px-2.5 py-1.5 font-semibold text-xs border-b-2 transition-colors cursor-pointer',
            activeTab === 'attachments'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          Attachments
        </button>
      </div>

      {/* 2. Action Toolbar: Rotate, Delete, Add page, View */}
      <div className="px-3 py-1.5 border-b border-border/80 flex items-center justify-between text-muted-foreground bg-secondary/15">
        <div className="flex items-center gap-1">
          {onRotatePage && (
            <button
              onClick={() => onRotatePage(currentPage - 1)}
              className="p-1 rounded hover:bg-secondary hover:text-foreground transition-colors"
              title="Rotate current page"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          )}

          {onDeletePage && (
            <button
              onClick={() => onDeletePage(currentPage - 1)}
              disabled={totalPages <= 1}
              className="p-1 rounded hover:bg-secondary hover:text-destructive disabled:opacity-30 transition-colors"
              title="Delete current page"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {onAddBlankPage && (
            <button
              onClick={onAddBlankPage}
              className="p-1 rounded hover:bg-secondary hover:text-foreground transition-colors"
              title="Add blank page"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          className="p-1 rounded hover:bg-secondary hover:text-foreground transition-colors"
          title="Thumbnail settings"
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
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
                  /* Stylized Page Representation matching Document Cover when no raster thumb */
                  <div className="w-full h-full p-2 flex flex-col justify-between text-[6px] text-gray-500 bg-white select-none pointer-events-none">
                    {pageNum === 1 ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-0.5 text-orange-600 font-bold text-[7px]">
                          <span>▲</span>
                          <span>AURORA TECH</span>
                        </div>
                        <div className="font-bold text-gray-800 text-[8px] leading-tight pt-1">
                          Business Proposal
                        </div>
                        <div className="text-[5px] text-gray-400">Driving Growth...</div>
                        <div className="w-full h-8 bg-gray-100 rounded my-1 border border-gray-200" />
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="w-12 h-1 bg-gray-300 rounded" />
                        <div className="w-full h-0.5 bg-gray-200 rounded" />
                        <div className="w-full h-0.5 bg-gray-200 rounded" />
                        <div className="w-4/5 h-0.5 bg-gray-200 rounded" />
                        <div className="w-full h-6 bg-gray-100 rounded my-1 border border-gray-200" />
                      </div>
                    )}
                    <div className="text-right text-[6px] text-gray-400 font-mono">
                      Page {pageNum}
                    </div>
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
