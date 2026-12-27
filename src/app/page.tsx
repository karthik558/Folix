'use client';

import { showNotice } from '@/components/common/AppDialog';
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
import { routeFile } from '@/lib/route-file';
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

    if (file.type.startsWith('image/')) {
      router.push(routeFile('/image', file));
      return;
    }
    const bytes = await fileToUint8Array(file);
    const fileId = `rf-${Date.now()}`;
    await saveFileBytes(fileId, bytes);
    await saveFileBytes(file.name, bytes);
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
    // Default: PDF Editor
    await loadDocument(bytes, file.name);

    addFile({
      id: fileId,
      name: file.name,
      type: 'PDF',
      size: file.size,
      modified: 'Just now',
      pageCount: usePdfStore.getState().pageCount,
      isStarred: false,
    });

    router.push('/editor');
  };

  const handleOpenFile = async (item: RecentFileItem) => {
    const type = item.type || 'PDF';
    let bytes = await getFileBytes(item.id) || await getFileBytes(item.name);
    if (!bytes && item.id.startsWith('rf-demo-')) {
      const create = type === 'Word' ? createSampleWordDoc : type === 'Excel' ? createSampleExcelDoc
        : type === 'PowerPoint' ? createSamplePowerPointDoc : createSampleDocumentPdf;
      bytes = await create(item.name);
      await saveFileBytes(item.id, bytes);
    }
    if (!bytes) {
      showNotice('The local copy is unavailable. Open the original file again.');
      return;
    }
    if (type !== 'PDF') {
      router.push('/' + type.toLowerCase() + '?file=' + encodeURIComponent(item.id));
      return;
    }
    await loadDocument(bytes, item.name);
    router.push('/editor');
  };

  const handleCreateNewDoc = async () => {
    const docBytes = await createBlankPdf({ pageCount: 1 });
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
      href: '/editor',
      icon: FileText,
    },
    {
      title: 'Merge PDF',
      href: '/tools/merge-pdf',
      icon: Files,
    },
    {
      title: 'Organize Pages',
      href: '/organize',
      icon: Layers,
    },
    {
      title: 'Convert PDF',
      href: '/convert',
      icon: Repeat,
    },
    {
      title: 'Compress PDF',
      href: '/tools/compress-pdf',
      icon: Minimize2,
    },
    {
      title: 'Sign & Fill',
      href: '/sign',
      icon: PenTool,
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
            void handleFilesSelected(Array.from(e.target.files)).catch(error => showNotice(error.message));
            e.target.value = '';
          }
        }}
      />

      <section className="desk-intro">
        <h1>Workspace</h1>
        <div className="flex gap-2">
          <button className="desk-new" onClick={handleCreateNewDoc}><Plus size={16}/>New PDF</button>
          <button className="desk-open" onClick={() => fileInputRef.current?.click()}>
            <Files size={16}/>Open file
          </button>
        </div>
      </section>

      {/* 2. Quick Tools Grid: 6 Rectangular Cards with Chevron on top-right */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">Quick actions</h2>
          <Link
            href="/tools"
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 transition-colors"
          >
            <span>All tools</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="quick-grid">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.title}
                href={tool.href}
                className="quick-action"
              >
                <Icon size={19} strokeWidth={1.75}/>
                <span>{tool.title}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 4. Recent Files Section matching Reference Screenshot */}
      <div id="recent-files" className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-4 pb-1 border-b border-border/60">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight shrink-0">Recent files</h2>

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
          <div className="view-switch">
            <button aria-label="List view" aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')}><List size={16}/></button>
            <button aria-label="Grid view" aria-pressed={viewMode === 'grid'} onClick={() => setViewMode('grid')}><LayoutGrid size={16}/></button>
          </div>
        </div>

        {/* List View Table */}
        {viewMode === 'list' ? (
          <div className="rounded-lg border border-border bg-card overflow-hidden shadow-2xs">
            {filteredFiles.length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground space-y-2">
                <FileText className="w-8 h-8 mx-auto text-muted-foreground stroke-[1.5]" />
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
                                <Square className="w-4 h-4 text-muted-foreground" />
                              )}
                            </button>
                          </td>

                          {/* File Icon & Name */}
                          <td className="py-3 px-4 min-w-0">
                            <div className="flex items-center gap-3 min-w-0">
                              {fileType === 'PDF' && (
                                <div className="w-6 h-6 rounded-md bg-secondary flex items-center justify-center text-primary shrink-0">
                                  <FileText className="w-3.5 h-3.5 stroke-2" />
                                </div>
                              )}
                              {fileType === 'Word' && (
                                <div className="w-6 h-6 rounded-md bg-secondary text-foreground font-bold text-[10px] flex items-center justify-center shrink-0">
                                  W
                                </div>
                              )}
                              {fileType === 'Excel' && (
                                <div className="w-6 h-6 rounded-md bg-secondary text-foreground font-bold text-[10px] flex items-center justify-center shrink-0">
                                  X
                                </div>
                              )}
                              {fileType === 'PowerPoint' && (
                                <div className="w-6 h-6 rounded-md bg-secondary text-foreground font-bold text-[10px] flex items-center justify-center shrink-0">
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
                                className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                title="Quick Look Preview (Space)"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => toggleStar(item.id)}
                                className={`p-1 rounded hover:bg-secondary transition-colors ${item.isStarred ? 'text-primary' : 'text-muted-foreground hover:text-muted-foreground'
                                  }`}
                                title={item.isStarred ? 'Unstar' : 'Star'}
                              >
                                <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-primary' : ''}`} />
                              </button>

                              <button
                                onClick={() => removeFile(item.id)}
                                className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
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
                      <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
                        <FileText className="w-4 h-4 stroke-2" />
                      </div>
                    )}
                    {fileType === 'Word' && (
                      <div className="w-7 h-7 rounded-md bg-secondary text-foreground font-bold text-xs flex items-center justify-center">
                        W
                      </div>
                    )}
                    {fileType === 'Excel' && (
                      <div className="w-7 h-7 rounded-md bg-secondary text-foreground font-bold text-xs flex items-center justify-center">
                        X
                      </div>
                    )}
                    {fileType === 'PowerPoint' && (
                      <div className="w-7 h-7 rounded-md bg-secondary text-foreground font-bold text-xs flex items-center justify-center">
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
                        className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                        title="Quick Look (Space)"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStar(item.id);
                        }}
                        className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-primary transition-colors"
                      >
                        <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-primary text-primary' : ''}`} />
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
