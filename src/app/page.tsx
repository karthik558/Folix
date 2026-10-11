'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Files,
  Layers,
  Repeat,
  Minimize2,
  PenTool,
  Plus,
  Star,
  MoreHorizontal,
  ArrowRight,
  ChevronRight,
  Square,
  CheckSquare,
  List,
  LayoutGrid,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { useRecentFilesStore, RecentFileItem } from '@/store/recentFilesStore';
import { fileToUint8Array, formatFileSize } from '@/lib/utils';
import { createBlankPdf } from '@/lib/pdf/core';

type FilterTab = 'All Files' | 'PDF' | 'Word' | 'Excel' | 'PowerPoint' | 'Starred';
type ViewMode = 'list' | 'grid';

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { loadDocument } = usePdfStore();
  const { files: recentFiles, addFile, toggleStar, removeFile } = useRecentFilesStore();

  const [activeTab, setActiveTab] = useState<FilterTab>('All Files');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const name = file.name.toLowerCase();

    // Universal file format router
    if (name.endsWith('.docx') || name.endsWith('.doc') || name.endsWith('.txt') || name.endsWith('.md')) {
      addFile({
        name: file.name,
        type: 'Word',
        size: file.size,
        modified: 'Just now',
      });
      router.push('/word');
      return;
    }
    if (name.endsWith('.pptx') || name.endsWith('.ppt')) {
      addFile({
        name: file.name,
        type: 'PowerPoint',
        size: file.size,
        modified: 'Just now',
      });
      router.push('/powerpoint');
      return;
    }
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      addFile({
        name: file.name,
        type: 'Excel',
        size: file.size,
        modified: 'Just now',
      });
      router.push('/excel');
      return;
    }
    if (name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.webp')) {
      router.push('/ocr');
      return;
    }

    const bytes = await fileToUint8Array(file);
    await loadDocument(bytes, file.name);

    addFile({
      name: file.name,
      type: 'PDF',
      size: file.size,
      modified: 'Just now',
      pageCount: 1,
      isStarred: false,
    });

    router.push('/editor');
  };

  const handleOpenFile = async (item: RecentFileItem) => {
    const type = item.type || 'PDF';
    if (type === 'Word') {
      router.push('/word');
      return;
    }
    if (type === 'Excel') {
      router.push('/excel');
      return;
    }
    if (type === 'PowerPoint') {
      router.push('/powerpoint');
      return;
    }

    // Default: PDF Editor
    const blank = await createBlankPdf({
      pageCount: item.pageCount || 2,
      title: item.name.replace(/\.pdf$/i, ''),
    });
    await loadDocument(blank, item.name);
    router.push('/editor');
  };

  const handleCreateNewDoc = async () => {
    const blank = await createBlankPdf({ pageCount: 1, title: 'Untitled Document' });
    await loadDocument(blank, 'Untitled.pdf');
    router.push('/editor');
  };

  const toggleSelectAll = () => {
    if (selectedFileIds.size === filteredFiles.length) {
      setSelectedFileIds(new Set());
    } else {
      setSelectedFileIds(new Set(filteredFiles.map((f) => f.id)));
    }
  };

  const toggleSelectOne = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFileIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const quickTools = [
    {
      title: 'Edit PDF',
      description: 'Modify text, images and pages',
      href: '/editor',
      icon: FileText,
      iconColor: 'text-red-500 bg-red-500/10 border-red-500/20',
    },
    {
      title: 'Merge PDF',
      description: 'Combine multiple PDF files',
      href: '/tools/merge-pdf',
      icon: Files,
      iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
    },
    {
      title: 'Organize Pages',
      description: 'Reorder, rotate and remove pages',
      href: '/organize',
      icon: Layers,
      iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
    },
    {
      title: 'Convert PDF',
      description: 'To Word, Excel, PPT and more',
      href: '/convert',
      icon: Repeat,
      iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    },
    {
      title: 'Compress PDF',
      description: 'Reduce file size without losing quality',
      href: '/tools/compress-pdf',
      icon: Minimize2,
      iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
    },
    {
      title: 'Sign & Fill',
      description: 'Add signatures and fill forms',
      href: '/sign',
      icon: PenTool,
      iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
    },
  ];

  const officeApps = [
    {
      title: 'Word Processor',
      description: 'Create and edit documents, letters, reports and more.',
      href: '/word',
      letter: 'W',
      bgColor: 'bg-[#2563EB]',
    },
    {
      title: 'Presentation Slides',
      description: 'Design presentations with modern templates.',
      href: '/powerpoint',
      letter: 'P',
      bgColor: 'bg-[#EA580C]',
    },
    {
      title: 'Spreadsheet Editor',
      description: 'Work with formulas, data and financial sheets.',
      href: '/excel',
      letter: 'X',
      bgColor: 'bg-[#16A34A]',
    },
  ];

  const filteredFiles = isMounted
    ? recentFiles.filter((file) => {
        if (activeTab === 'Starred') return Boolean(file.isStarred);
        if (activeTab === 'PDF') return file.type === 'PDF' || file.name.endsWith('.pdf');
        if (activeTab === 'Word') return file.type === 'Word' || file.name.endsWith('.docx') || file.name.endsWith('.doc');
        if (activeTab === 'Excel') return file.type === 'Excel' || file.name.endsWith('.xlsx') || file.name.endsWith('.csv');
        if (activeTab === 'PowerPoint') return file.type === 'PowerPoint' || file.name.endsWith('.pptx') || file.name.endsWith('.ppt');
        return true;
      })
    : [];

  const filterTabs: FilterTab[] = ['All Files', 'PDF', 'Word', 'Excel', 'PowerPoint', 'Starred'];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 sm:space-y-7 text-foreground">
      {/* Hidden File Input for universal opening */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelected(Array.from(e.target.files));
          }
        }}
      />

      {/* 1. Hero Banner: Spans fully across with light/dark adaptive artwork and typography */}
      <div className="relative overflow-hidden rounded-2xl border border-[#E8E2D8] dark:border-[#27272A] bg-gradient-to-br from-[#FFF6F2] via-[#FFF9F6] to-[#FDEDE6] dark:from-[#0E0E11] dark:to-[#0E0E11] min-h-[260px] sm:min-h-[290px] lg:min-h-[310px] w-full flex items-center shadow-sm dark:shadow-lg">
        {/* Full Edge-to-Edge Banner Artwork Background (brightened in light mode, deep in dark mode) */}
        <img
          src="/banner.png"
          alt="Folix Document Suite"
          className="absolute inset-0 w-full h-full object-cover object-right md:object-center pointer-events-none select-none opacity-85 dark:opacity-100 mix-blend-multiply dark:mix-blend-normal filter brightness-115 dark:brightness-100 contrast-105"
        />

        {/* Gradient Overlay on the Left ensuring crystal-clear text readability in both modes */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#FFF6F2]/95 via-[#FFF6F2]/80 to-transparent dark:from-[#0E0E11] dark:via-[#0E0E11]/85 dark:to-transparent w-full md:w-3/5 lg:w-1/2 pointer-events-none" />

        {/* Banner Content Container */}
        <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 flex items-center justify-between">
          {/* Left Text & Call to Actions */}
          <div className="max-w-xl space-y-3.5 sm:space-y-4">
            <div className="text-[11px] font-bold tracking-[0.22em] text-[#E05338] dark:text-[#FF5A36] uppercase select-none">
              FOLIX DOCUMENT SUITE
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#18181B] dark:text-white leading-[1.12]">
                Your documents.<br />
                Your <span className="text-[#E05338] dark:text-[#FF5A36]">control.</span>
              </h1>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#D4D4D8] max-w-md leading-relaxed font-normal">
                Edit, convert, organize, sign and manage your PDF and Office documents — all in one place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2.5 rounded-lg bg-[#E05338] hover:bg-[#C9442C] dark:bg-gradient-to-r dark:from-[#FF5A36] dark:to-[#EA4A26] dark:hover:from-[#EA4A26] dark:hover:to-[#D43B1A] text-white font-semibold text-xs sm:text-sm shadow-md flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                <FileText className="w-4 h-4" />
                <span>Open File</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={handleCreateNewDoc}
                className="px-4 py-2.5 rounded-lg bg-white/90 hover:bg-white text-[#18181B] border border-[#E4E4E7] dark:bg-white/10 dark:hover:bg-white/15 dark:border-white/20 dark:text-white font-semibold text-xs sm:text-sm shadow-xs backdrop-blur-xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Plus className="w-4 h-4 text-muted-foreground dark:text-white/80" />
                <span>Create PDF</span>
              </button>
            </div>
          </div>

          {/* Far Right Taglines matching Reference Screenshot */}
          <div className="hidden xl:flex flex-col items-start justify-center gap-1.5 text-[10px] font-bold tracking-[0.25em] text-[#71717A] dark:text-white/70 select-none pr-4 shrink-0">
            <span>SIMPLE</span>
            <span>POWERFUL</span>
            <span>PRIVATE</span>
            <div className="w-6 h-0.5 bg-[#E05338] dark:bg-[#FF5A36] rounded mt-1.5" />
          </div>
        </div>
      </div>

      {/* 2. Quick Tools Grid: 6 Rectangular Cards with Chevron on top-right */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">Quick Tools</h2>
          <Link
            href="/tools"
            className="text-xs font-semibold text-[#FF5A36] hover:underline flex items-center gap-1 transition-colors"
          >
            <span>See All Tools</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.title}
                href={tool.href}
                className="p-3.5 rounded-xl bg-card border border-border hover:border-border-strong hover:shadow-xs transition-all flex flex-col justify-between min-h-[118px] group cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-transform group-hover:scale-105 ${tool.iconColor}`}
                  >
                    <Icon className="w-4 h-4 stroke-[2]" />
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
                </div>

                <div className="space-y-0.5 pt-2">
                  <h3 className="text-xs font-bold text-foreground group-hover:text-[#FF5A36] transition-colors truncate">
                    {tool.title}
                  </h3>
                  <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
                    {tool.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 3. Office Applications Section */}
      <div className="space-y-3">
        <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">Office Applications</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {officeApps.map((app) => (
            <Link
              key={app.title}
              href={app.href}
              className="p-3.5 sm:p-4 rounded-xl bg-card border border-border hover:border-border-strong hover:shadow-xs transition-all flex items-center justify-between gap-3 group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg ${app.bgColor} text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-2xs`}
                >
                  {app.letter}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-foreground group-hover:text-[#FF5A36] transition-colors truncate">
                    {app.title}
                  </h3>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {app.description}
                  </p>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      {/* 4. Recent Files Section matching Reference Screenshot */}
      <div id="recent-files" className="space-y-3 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1 border-b border-border/60">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">Recent Files</h2>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 sm:gap-3 text-xs overflow-x-auto">
              {filterTabs.map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`relative py-1 px-1.5 font-medium transition-colors cursor-pointer select-none whitespace-nowrap ${
                      isActive
                        ? 'text-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab}
                    {isActive && (
                      <span className="absolute bottom-[-5px] left-0 right-0 h-0.5 bg-[#FF5A36] rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* List vs Grid View Toggle */}
          <div className="flex items-center gap-1 self-end sm:self-auto">
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title="List view"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* List View Table */}
        {viewMode === 'list' ? (
          <div className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs">
            {filteredFiles.length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground space-y-2">
                <FileText className="w-8 h-8 mx-auto text-muted-foreground/40 stroke-[1.5]" />
                <p className="font-semibold text-foreground">No recent documents found</p>
                <p className="text-[11px]">Open or create a PDF above to begin working</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/30 text-muted-foreground font-medium text-[11px]">
                      <th className="py-2.5 px-4 w-10">
                        <button
                          onClick={toggleSelectAll}
                          className="text-muted-foreground hover:text-foreground cursor-pointer flex items-center"
                        >
                          {selectedFileIds.size > 0 && selectedFileIds.size === filteredFiles.length ? (
                            <CheckSquare className="w-4 h-4 text-[#FF5A36]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </th>
                      <th className="py-2.5 px-4">Name</th>
                      <th className="py-2.5 px-4 hidden sm:table-cell">Type</th>
                      <th className="py-2.5 px-4 hidden md:table-cell">Size</th>
                      <th className="py-2.5 px-4 hidden lg:table-cell">Last Opened</th>
                      <th className="py-2.5 px-4 text-right w-24"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredFiles.map((item) => {
                      const isSelected = selectedFileIds.has(item.id);
                      const fileType = item.type || (item.name.endsWith('.docx') ? 'Word' : item.name.endsWith('.xlsx') ? 'Excel' : item.name.endsWith('.pptx') ? 'PowerPoint' : 'PDF');

                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-secondary/40 transition-colors group cursor-pointer ${
                            isSelected ? 'bg-secondary/60' : ''
                          }`}
                          onClick={() => handleOpenFile(item)}
                        >
                          {/* Checkbox */}
                          <td className="py-3 px-4" onClick={(e) => toggleSelectOne(item.id, e)}>
                            <button className="text-muted-foreground hover:text-foreground cursor-pointer flex items-center">
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-[#FF5A36]" />
                              ) : (
                                <Square className="w-4 h-4 text-muted-foreground/60" />
                              )}
                            </button>
                          </td>

                          {/* File Icon & Name */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              {fileType === 'PDF' && (
                                <div className="w-6 h-6 rounded bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 shrink-0">
                                  <FileText className="w-3.5 h-3.5 stroke-[2]" />
                                </div>
                              )}
                              {fileType === 'Word' && (
                                <div className="w-6 h-6 rounded bg-[#2563EB] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                                  W
                                </div>
                              )}
                              {fileType === 'Excel' && (
                                <div className="w-6 h-6 rounded bg-[#16A34A] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                                  X
                                </div>
                              )}
                              {fileType === 'PowerPoint' && (
                                <div className="w-6 h-6 rounded bg-[#EA580C] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                                  P
                                </div>
                              )}

                              <span className="font-medium text-foreground group-hover:text-[#FF5A36] transition-colors truncate max-w-xs sm:max-w-md">
                                {item.name}
                              </span>
                            </div>
                          </td>

                          {/* Type */}
                          <td className="py-3 px-4 text-muted-foreground hidden sm:table-cell">
                            {fileType}
                          </td>

                          {/* Size */}
                          <td className="py-3 px-4 text-muted-foreground hidden md:table-cell font-mono text-[11px]">
                            {formatFileSize(item.size)}
                          </td>

                          {/* Last Opened */}
                          <td className="py-3 px-4 text-muted-foreground hidden lg:table-cell">
                            {item.modified}
                          </td>

                          {/* Row Actions: Star + More */}
                          <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => toggleStar(item.id)}
                                className={`p-1 rounded hover:bg-secondary transition-colors ${
                                  item.isStarred ? 'text-amber-500' : 'text-muted-foreground/40 hover:text-muted-foreground'
                                }`}
                                title={item.isStarred ? 'Unstar' : 'Star'}
                              >
                                <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-amber-500' : ''}`} />
                              </button>

                              <button
                                onClick={() => removeFile(item.id)}
                                className="p-1 rounded text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors"
                                title="Remove file"
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          /* Grid View Cards */
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {filteredFiles.map((item) => {
              const fileType = item.type || (item.name.endsWith('.docx') ? 'Word' : item.name.endsWith('.xlsx') ? 'Excel' : item.name.endsWith('.pptx') ? 'PowerPoint' : 'PDF');
              return (
                <div
                  key={item.id}
                  onClick={() => handleOpenFile(item)}
                  className="p-3.5 rounded-xl border border-border bg-card hover:border-border-strong hover:shadow-xs transition-all flex flex-col justify-between group cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-3">
                    {fileType === 'PDF' && (
                      <div className="w-7 h-7 rounded bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500">
                        <FileText className="w-4 h-4 stroke-[2]" />
                      </div>
                    )}
                    {fileType === 'Word' && (
                      <div className="w-7 h-7 rounded bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center">
                        W
                      </div>
                    )}
                    {fileType === 'Excel' && (
                      <div className="w-7 h-7 rounded bg-[#16A34A] text-white font-bold text-xs flex items-center justify-center">
                        X
                      </div>
                    )}
                    {fileType === 'PowerPoint' && (
                      <div className="w-7 h-7 rounded bg-[#EA580C] text-white font-bold text-xs flex items-center justify-center">
                        P
                      </div>
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleStar(item.id);
                      }}
                      className="p-1 rounded hover:bg-secondary text-muted-foreground/40 hover:text-amber-500 transition-colors"
                    >
                      <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-amber-500 text-amber-500' : ''}`} />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-xs font-semibold text-foreground group-hover:text-[#FF5A36] transition-colors truncate">
                      {item.name}
                    </h3>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{fileType}</span>
                      <span className="font-mono">{formatFileSize(item.size)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
