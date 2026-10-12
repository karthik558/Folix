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
  Trash2,
  ArrowRight,
  ChevronRight,
  Square,
  CheckSquare,
  List,
  LayoutGrid,
  Eye,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { useRecentFilesStore, RecentFileItem } from '@/store/recentFilesStore';
import { fileToUint8Array, formatFileSize } from '@/lib/utils';
import { createBlankPdf } from '@/lib/pdf/core';
import { getFileBytes, saveFileBytes } from '@/lib/cache/fileCache';
import { createSampleDocumentPdf } from '@/lib/pdf/sampleDocs';
import {
  createSampleWordDoc,
  createSampleExcelDoc,
  createSamplePowerPointDoc,
} from '@/lib/office/sampleOfficeDocs';
import { QuickLookModal } from '@/components/common/QuickLookModal';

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

  // Quick Look Preview State & Spacebar Shortcut
  const [quickLookFile, setQuickLookFile] = useState<RecentFileItem | null>(null);
  const [isQuickLookOpen, setIsQuickLookOpen] = useState(false);
  const [hoveredFile, setHoveredFile] = useState<RecentFileItem | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Global Spacebar Quick Look shortcut on home page
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.code === 'Space') {
        const target = e.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
          return;
        }

        const candidate = hoveredFile || (recentFiles.length > 0 ? recentFiles[0] : null);
        if (candidate && !isQuickLookOpen) {
          e.preventDefault();
          setQuickLookFile(candidate);
          setIsQuickLookOpen(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hoveredFile, isQuickLookOpen, recentFiles]);

  useEffect(() => {
    const checkHashAndTab = () => {
      if (typeof window === 'undefined') return;
      const hash = window.location.hash;
      const search = window.location.search;
      if (hash === '#starred' || search.includes('tab=starred')) {
        setActiveTab('Starred');
        const el = document.getElementById('recent-files');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      } else if (hash === '#recent-files' || search.includes('tab=recent')) {
        setActiveTab('All Files');
        const el = document.getElementById('recent-files');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }
    };

    checkHashAndTab();
    window.addEventListener('hashchange', checkHashAndTab);
    return () => window.removeEventListener('hashchange', checkHashAndTab);
  }, []);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const name = file.name.toLowerCase();

    const bytes = await fileToUint8Array(file);
    const fileId = `rf-${Date.now()}`;
    await saveFileBytes(fileId, bytes);
    await saveFileBytes(file.name, bytes);
    try {
      sessionStorage.setItem('folix_open_file_id', fileId);
    } catch (e) {}

    // Universal file format router
    if (name.endsWith('.docx') || name.endsWith('.doc') || name.endsWith('.txt') || name.endsWith('.md')) {
      addFile({
        id: fileId,
        name: file.name,
        type: 'Word',
        size: file.size,
        modified: 'Just now',
      });
      router.push(`/word?file=${encodeURIComponent(fileId)}`);
      return;
    }
    if (name.endsWith('.pptx') || name.endsWith('.ppt')) {
      addFile({
        id: fileId,
        name: file.name,
        type: 'PowerPoint',
        size: file.size,
        modified: 'Just now',
      });
      router.push(`/powerpoint?file=${encodeURIComponent(fileId)}`);
      return;
    }
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      addFile({
        id: fileId,
        name: file.name,
        type: 'Excel',
        size: file.size,
        modified: 'Just now',
      });
      router.push(`/excel?file=${encodeURIComponent(fileId)}`);
      return;
    }
    if (name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.webp')) {
      router.push('/ocr');
      return;
    }

    // Default: PDF Editor
    await loadDocument(bytes, file.name);

    addFile({
      id: fileId,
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
    try {
      sessionStorage.setItem('folix_open_file_id', item.id);
    } catch (e) {}

    if (type === 'Word') {
      let bytes = await getFileBytes(item.id);
      if (!bytes && item.name) bytes = await getFileBytes(item.name);
      if (!bytes) {
        bytes = await createSampleWordDoc(item.name);
        await saveFileBytes(item.id, bytes);
        await saveFileBytes(item.name, bytes);
      }
      router.push(`/word?file=${encodeURIComponent(item.id)}`);
      return;
    }
    if (type === 'Excel') {
      let bytes = await getFileBytes(item.id);
      if (!bytes && item.name) bytes = await getFileBytes(item.name);
      if (!bytes) {
        bytes = await createSampleExcelDoc(item.name);
        await saveFileBytes(item.id, bytes);
        await saveFileBytes(item.name, bytes);
      }
      router.push(`/excel?file=${encodeURIComponent(item.id)}`);
      return;
    }
    if (type === 'PowerPoint') {
      let bytes = await getFileBytes(item.id);
      if (!bytes && item.name) bytes = await getFileBytes(item.name);
      if (!bytes) {
        bytes = await createSamplePowerPointDoc(item.name);
        await saveFileBytes(item.id, bytes);
        await saveFileBytes(item.name, bytes);
      }
      router.push(`/powerpoint?file=${encodeURIComponent(item.id)}`);
      return;
    }

    // Default: PDF Editor - Retrieve real bytes from IndexedDB cache or rich sample doc
    let bytes = await getFileBytes(item.id);
    if (!bytes && item.name) {
      bytes = await getFileBytes(item.name);
    }
    if (!bytes) {
      bytes = await createSampleDocumentPdf(item.name);
      await saveFileBytes(item.id, bytes);
      await saveFileBytes(item.name, bytes);
    }

    await loadDocument(bytes, item.name);
    router.push('/editor');
  };

  const handleCreateNewDoc = async () => {
    const docBytes = await createSampleDocumentPdf('Untitled.pdf');
    await loadDocument(docBytes, 'Untitled.pdf');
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
    {
      title: 'Image Studio',
      description: 'Compress, resize, crop, and convert pictures.',
      href: '/image',
      letter: 'I',
      bgColor: 'bg-[#9333EA]',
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

      {/* 1. Hero Banner: Matching website card theme in both light and dark mode */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-card min-h-62.5 sm:min-h-70 lg:min-h-75 w-full flex items-center shadow-2xs transition-colors">
        {/* Ambient Warm Glow Backdrop */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none z-0" />

        {/* 3D Glass Artwork with smooth mask feathering */}
        <div className="absolute inset-y-0 right-0 w-full md:w-3/5 lg:w-[54%] h-full pointer-events-none select-none">
          <img
            src="/hero-suite-light.webp"
            alt="Folix Document Studio"
            className="w-full h-full object-cover object-center md:object-right dark:hidden mask-[linear-gradient(to_right,transparent_0%,black_30%)] opacity-95"
          />
          <img
            src="/hero-suite.webp"
            alt="Folix Document Studio"
            className="w-full h-full object-cover object-center md:object-right hidden dark:block mask-[linear-gradient(to_right,transparent_0%,black_30%)] opacity-95"
          />
        </div>

        {/* Seamless Linear Gradient Overlays matching website card color */}
        <div className="absolute inset-0 bg-linear-to-r from-card via-card/95 sm:via-card/85 via-40% to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-linear-to-t from-card/90 via-transparent to-transparent pointer-events-none md:hidden" />

        {/* Banner Content Container */}
        <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 flex items-center justify-between">
          {/* Left Text & Call to Actions */}
          <div className="max-w-xl space-y-3.5 sm:space-y-4">
            <div className="text-[11px] font-bold tracking-[0.2em] text-primary uppercase select-none">
              FOLIX DOCUMENT SUITE
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[42px] font-extrabold tracking-tight text-foreground leading-[1.12]">
                Your documents.<br />
                Your <span className="text-primary">control.</span>
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md leading-relaxed font-normal">
                Edit, convert, organize, sign and create documents with native Word, Excel, PowerPoint, and complete PDF tools — running entirely on your device.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs sm:text-sm shadow-md flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                <FileText className="w-4 h-4" />
                <span>Open Document</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={handleCreateNewDoc}
                className="px-4 py-2.5 rounded-lg bg-card hover:bg-secondary text-foreground border border-border font-semibold text-xs sm:text-sm shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Plus className="w-4 h-4 text-muted-foreground" />
                <span>Create PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Quick Tools Grid: 6 Rectangular Cards with Chevron on top-right */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">Quick Tools</h2>
          <Link
            href="/tools"
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 transition-colors"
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
                className="p-3.5 rounded-lg bg-card border border-border hover:border-border-strong hover:shadow-xs transition-all flex flex-col justify-between min-h-29.5 group cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <div
                    className={`w-8 h-8 rounded-md flex items-center justify-center border transition-transform group-hover:scale-105 ${tool.iconColor}`}
                  >
                    <Icon className="w-4 h-4 stroke-2" />
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
                </div>

                <div className="space-y-0.5 pt-2">
                  <h3 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">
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

      {/* 3. Office & Creative Studio Applications */}
      <div className="space-y-3">
        <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">Office & Creative Studios</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {officeApps.map((app) => (
            <Link
              key={app.title}
              href={app.href}
              className="p-3.5 sm:p-4 rounded-lg bg-card border border-border hover:border-border-strong hover:shadow-xs transition-all flex items-center justify-between gap-3 group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-md ${app.bgColor} text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-2xs`}
                >
                  {app.letter}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">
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
        <div className="flex items-center justify-between gap-4 pb-1 border-b border-border/60">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight shrink-0">Recent Files</h2>

            {/* Filter Tabs with scrollbars hidden to eliminate scrollbar dot/thumb artifact */}
            <div className="flex items-center gap-2 sm:gap-3 text-xs overflow-x-auto scrollbar-none [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {filterTabs.map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`relative py-1 px-1.5 font-medium transition-colors cursor-pointer select-none whitespace-nowrap ${isActive
                      ? 'text-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    {tab}
                    {isActive && (
                      <span className="absolute -bottom-1.25 left-0 right-0 h-0.5 bg-primary rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* List View Table */}
        {viewMode === 'list' ? (
          <div className="rounded-lg border border-border bg-card overflow-hidden shadow-2xs">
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
                            <CheckSquare className="w-4 h-4 text-primary" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </th>
                      <th className="py-2.5 px-4">Name</th>
                      <th className="py-2.5 px-4 w-28 hidden sm:table-cell">Type</th>
                      <th className="py-2.5 px-4 w-28 hidden md:table-cell">Size</th>
                      <th className="py-2.5 px-4 w-44 hidden lg:table-cell">Last Opened</th>
                      <th className="py-2.5 px-4 text-right w-20"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredFiles.map((item) => {
                      const isSelected = selectedFileIds.has(item.id);
                      const fileType = item.type || (item.name.endsWith('.docx') ? 'Word' : item.name.endsWith('.xlsx') ? 'Excel' : item.name.endsWith('.pptx') ? 'PowerPoint' : 'PDF');

                      return (
                        <tr
                          key={item.id}
                          onMouseEnter={() => setHoveredFile(item)}
                          className={`hover:bg-secondary/40 transition-colors group cursor-pointer ${isSelected ? 'bg-secondary/60' : ''
                            }`}
                          onClick={() => handleOpenFile(item)}
                        >
                          {/* Checkbox */}
                          <td className="py-3 px-4 w-10" onClick={(e) => toggleSelectOne(item.id, e)}>
                            <button className="text-muted-foreground hover:text-foreground cursor-pointer flex items-center">
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-primary" />
                              ) : (
                                <Square className="w-4 h-4 text-muted-foreground/60" />
                              )}
                            </button>
                          </td>

                          {/* File Icon & Name */}
                          <td className="py-3 px-4 min-w-0">
                            <div className="flex items-center gap-3 min-w-0">
                              {fileType === 'PDF' && (
                                <div className="w-6 h-6 rounded-md bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 shrink-0">
                                  <FileText className="w-3.5 h-3.5 stroke-2" />
                                </div>
                              )}
                              {fileType === 'Word' && (
                                <div className="w-6 h-6 rounded-md bg-[#2563EB] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                                  W
                                </div>
                              )}
                              {fileType === 'Excel' && (
                                <div className="w-6 h-6 rounded-md bg-[#16A34A] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                                  X
                                </div>
                              )}
                              {fileType === 'PowerPoint' && (
                                <div className="w-6 h-6 rounded-md bg-[#EA580C] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                                  P
                                </div>
                              )}

                              <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                                {item.name}
                              </span>
                            </div>
                          </td>

                          {/* Type */}
                          <td className="py-3 px-4 w-28 text-muted-foreground hidden sm:table-cell">
                            {fileType}
                          </td>

                          {/* Size */}
                          <td className="py-3 px-4 w-28 text-muted-foreground hidden md:table-cell font-mono text-[11px]">
                            {formatFileSize(item.size)}
                          </td>

                          {/* Last Opened */}
                          <td className="py-3 px-4 w-44 text-muted-foreground hidden lg:table-cell">
                            {item.modified}
                          </td>

                          {/* Row Actions: Quick Look + Star + Delete */}
                          <td className="py-3 px-4 w-24 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setQuickLookFile(item);
                                  setIsQuickLookOpen(true);
                                }}
                                className="p-1 rounded hover:bg-secondary text-muted-foreground/40 hover:text-foreground transition-colors cursor-pointer"
                                title="Quick Look Preview (Space)"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => toggleStar(item.id)}
                                className={`p-1 rounded hover:bg-secondary transition-colors ${item.isStarred ? 'text-amber-500' : 'text-muted-foreground/40 hover:text-muted-foreground'
                                  }`}
                                title={item.isStarred ? 'Unstar' : 'Star'}
                              >
                                <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-amber-500' : ''}`} />
                              </button>

                              <button
                                onClick={() => removeFile(item.id)}
                                className="p-1 rounded text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                                title="Delete file"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
            {filteredFiles.map((item) => {
              const fileType = item.type || (item.name.endsWith('.docx') ? 'Word' : item.name.endsWith('.xlsx') ? 'Excel' : item.name.endsWith('.pptx') ? 'PowerPoint' : 'PDF');
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setHoveredFile(item)}
                  onClick={() => handleOpenFile(item)}
                  className="p-3.5 rounded-lg border border-border bg-card hover:border-border-strong hover:shadow-xs transition-all flex flex-col justify-between group cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-3">
                    {fileType === 'PDF' && (
                      <div className="w-7 h-7 rounded-md bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500">
                        <FileText className="w-4 h-4 stroke-2" />
                      </div>
                    )}
                    {fileType === 'Word' && (
                      <div className="w-7 h-7 rounded-md bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center">
                        W
                      </div>
                    )}
                    {fileType === 'Excel' && (
                      <div className="w-7 h-7 rounded-md bg-[#16A34A] text-white font-bold text-xs flex items-center justify-center">
                        X
                      </div>
                    )}
                    {fileType === 'PowerPoint' && (
                      <div className="w-7 h-7 rounded-md bg-[#EA580C] text-white font-bold text-xs flex items-center justify-center">
                        P
                      </div>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuickLookFile(item);
                          setIsQuickLookOpen(true);
                        }}
                        className="p-1 rounded hover:bg-secondary text-muted-foreground/40 hover:text-foreground transition-colors"
                        title="Quick Look (Space)"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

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
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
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

      {/* macOS Finder-style Quick Look Modal */}
      <QuickLookModal
        isOpen={isQuickLookOpen}
        onClose={() => setIsQuickLookOpen(false)}
        file={quickLookFile}
        allFiles={filteredFiles}
        onSelectFile={(f) => setQuickLookFile(f)}
      />
    </div>
  );
}
