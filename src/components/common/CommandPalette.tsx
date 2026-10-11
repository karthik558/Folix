'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  FileText,
  Upload,
  Plus,
  Sun,
  Moon,
  Keyboard,
  Table,
  Presentation,
  PenLine,
  Highlighter,
  Stamp,
  Hash,
  Files,
  Scissors,
  LayoutGrid,
  RotateCw,
  Trash2,
  FileOutput,
  Repeat,
  Image as ImageIcon,
  FileImage,
  Minimize2,
  ScanText,
  FolderArchive,
  PenTool,
  ShieldCheck,
  EyeOff,
  Lock,
  CheckSquare,
  SearchCode,
  ArrowRight,
  Sparkles,
  GitCompare,
} from 'lucide-react';
import { TOOLS } from '@/lib/toolsData';
import { useRecentFilesStore, RecentFileItem } from '@/store/recentFilesStore';
import { saveFileBytes, getFileBytes } from '@/lib/cache/fileCache';
import { fileToUint8Array } from '@/lib/utils';
import { createSampleDocumentPdf } from '@/lib/pdf/sampleDocs';
import {
  createSampleWordDoc,
  createSampleExcelDoc,
  createSamplePowerPointDoc,
} from '@/lib/office/sampleOfficeDocs';
import { usePdfStore } from '@/store/pdfStore';

// Map icon string names from toolsData.ts to Lucide components
const ICON_MAP: Record<string, React.ElementType> = {
  PenLine,
  Highlighter,
  Stamp,
  Hash,
  Files,
  Scissors,
  LayoutGrid,
  RotateCw,
  Trash2,
  FileOutput,
  FileText,
  Table,
  Repeat,
  Image: ImageIcon,
  FileImage,
  Minimize2,
  ScanText,
  FolderArchive,
  PenTool,
  ShieldCheck,
  EyeOff,
  Lock,
  CheckSquare,
  SearchCode,
  GitCompare,
};

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'all' | 'shortcuts';
}

interface PaletteItem {
  id: string;
  title: string;
  category: string;
  section: 'Actions' | 'Suites' | 'Recents' | 'Tools';
  icon: React.ElementType;
  iconColor: string;
  badge?: string;
  shortcut?: string;
  action: () => void;
}

export function CommandPalette({ isOpen, onClose, initialTab = 'all' }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isDark, setIsDark] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { files: recentFiles, addFile } = useRecentFilesStore();
  const { loadDocument } = usePdfStore();

  // Detect and track current theme
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    const syncTheme = () => setIsDark(document.documentElement.classList.contains('dark'));
    window.addEventListener('folix-theme-change', syncTheme);
    return () => window.removeEventListener('folix-theme-change', syncTheme);
  }, []);

  // Update view when initialTab changes
  useEffect(() => {
    if (initialTab === 'shortcuts') {
      setShowShortcuts(true);
    } else {
      setShowShortcuts(false);
    }
  }, [initialTab, isOpen]);

  // Handle focus and reset state when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      if (initialTab !== 'shortcuts') {
        setShowShortcuts(false);
      }
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen, initialTab]);

  // Universal File Selection & Auto-router
  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const name = file.name.toLowerCase();
    onClose();

    const bytes = await fileToUint8Array(file);
    const fileId = `rf-${Date.now()}`;
    await saveFileBytes(fileId, bytes);
    await saveFileBytes(file.name, bytes);
    try {
      sessionStorage.setItem('folix_open_file_id', fileId);
    } catch (e) {}

    if (name.endsWith('.docx') || name.endsWith('.doc') || name.endsWith('.txt') || name.endsWith('.md')) {
      addFile({ id: fileId, name: file.name, type: 'Word', size: file.size, modified: 'Just now' });
      router.push(`/word?file=${encodeURIComponent(fileId)}`);
      return;
    }
    if (name.endsWith('.pptx') || name.endsWith('.ppt')) {
      addFile({ id: fileId, name: file.name, type: 'PowerPoint', size: file.size, modified: 'Just now' });
      router.push(`/powerpoint?file=${encodeURIComponent(fileId)}`);
      return;
    }
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      addFile({ id: fileId, name: file.name, type: 'Excel', size: file.size, modified: 'Just now' });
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

  // Open Recent File
  const handleOpenRecent = async (item: RecentFileItem) => {
    onClose();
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

  // Create New Blank PDF
  const handleCreateNew = async () => {
    onClose();
    const docBytes = await createSampleDocumentPdf('Untitled.pdf');
    await loadDocument(docBytes, 'Untitled.pdf');
    router.push('/editor');
  };

  // Toggle Dark/Light Theme
  const handleToggleTheme = () => {
    const nextDark = !isDark;
    if (nextDark) {
      document.documentElement.classList.add('dark');
      try { localStorage.setItem('folix_theme', 'dark'); } catch (e) {}
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      try { localStorage.setItem('folix_theme', 'light'); } catch (e) {}
      setIsDark(false);
    }
    window.dispatchEvent(new Event('folix-theme-change'));
  };

  // Core Quick Actions
  const quickActions: PaletteItem[] = useMemo(
    () => [
      {
        id: 'action-open-file',
        title: 'Open File...',
        category: 'Action',
        section: 'Actions',
        icon: Upload,
        iconColor: 'text-primary bg-primary/10',
        shortcut: '⌘O',
        action: () => fileInputRef.current?.click(),
      },
      {
        id: 'action-new-doc',
        title: 'New Blank PDF',
        category: 'Action',
        section: 'Actions',
        icon: Plus,
        iconColor: 'text-emerald-500 bg-emerald-500/10',
        shortcut: '⌘N',
        action: handleCreateNew,
      },
      {
        id: 'action-toggle-theme',
        title: isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        category: 'Action',
        section: 'Actions',
        icon: isDark ? Sun : Moon,
        iconColor: 'text-amber-500 bg-amber-500/10',
        shortcut: '⌘⇧D',
        action: handleToggleTheme,
      },
      {
        id: 'action-shortcuts',
        title: 'Keyboard Shortcuts Reference',
        category: 'Help',
        section: 'Actions',
        icon: Keyboard,
        iconColor: 'text-indigo-500 bg-indigo-500/10',
        shortcut: '?',
        action: () => setShowShortcuts(true),
      },
    ],
    [isDark]
  );

  // Office Studios
  const suiteItems: PaletteItem[] = useMemo(
    () => [
      {
        id: 'suite-editor',
        title: 'PDF Editor Studio',
        category: 'App',
        section: 'Suites',
        icon: PenLine,
        iconColor: 'text-red-500 bg-red-500/10',
        shortcut: '⌘2',
        action: () => { onClose(); router.push('/editor'); },
      },
      {
        id: 'suite-excel',
        title: 'Excel Sheets Studio',
        category: 'App',
        section: 'Suites',
        icon: Table,
        iconColor: 'text-emerald-500 bg-emerald-500/10',
        shortcut: '⌘3',
        action: () => { onClose(); router.push('/excel'); },
      },
      {
        id: 'suite-ppt',
        title: 'PowerPoint Slides Studio',
        category: 'App',
        section: 'Suites',
        icon: Presentation,
        iconColor: 'text-amber-500 bg-amber-500/10',
        shortcut: '⌘4',
        action: () => { onClose(); router.push('/powerpoint'); },
      },
      {
        id: 'suite-word',
        title: 'Word Processor Studio',
        category: 'App',
        section: 'Suites',
        icon: FileText,
        iconColor: 'text-blue-500 bg-blue-500/10',
        shortcut: '⌘5',
        action: () => { onClose(); router.push('/word'); },
      },
    ],
    [router, onClose]
  );

  // Recent Files items
  const recentItems: PaletteItem[] = useMemo(() => {
    return recentFiles.slice(0, 4).map((rf) => {
      const type = rf.type || 'PDF';
      let IconComp = FileText;
      let colorClass = 'text-red-500 bg-red-500/10';

      if (type === 'Word') {
        IconComp = FileText;
        colorClass = 'text-blue-500 bg-blue-500/10';
      } else if (type === 'Excel') {
        IconComp = Table;
        colorClass = 'text-emerald-500 bg-emerald-500/10';
      } else if (type === 'PowerPoint') {
        IconComp = Presentation;
        colorClass = 'text-amber-500 bg-amber-500/10';
      }

      return {
        id: `recent-${rf.id}`,
        title: rf.name,
        category: type,
        section: 'Recents',
        icon: IconComp,
        iconColor: colorClass,
        badge: rf.modified,
        action: () => handleOpenRecent(rf),
      };
    });
  }, [recentFiles]);

  // All Tools items from TOOLS registry
  const toolItems: PaletteItem[] = useMemo(() => {
    return TOOLS.map((tool) => {
      const IconComp = ICON_MAP[tool.icon] || FileText;
      return {
        id: `tool-${tool.id}`,
        title: tool.title,
        category: tool.category,
        section: 'Tools',
        icon: IconComp,
        iconColor: tool.iconColor || 'text-primary bg-primary/10',
        action: () => {
          onClose();
          router.push(tool.path);
        },
      };
    });
  }, [router, onClose]);

  // Filter items cleanly based on search query
  const filteredItems = useMemo(() => {
    if (showShortcuts) return [];

    const q = query.toLowerCase().trim();

    // Default Uncluttered View (when search query is empty)
    if (!q) {
      // Show Curated Essentials: Actions + Suites + Top Recents + Popular Tools
      const popularToolIds = ['editor', 'merge-pdf', 'compress-pdf', 'protect-pdf', 'pdf-to-docx', 'ocr'];
      const popularTools = toolItems.filter((t) =>
        popularToolIds.includes(t.id.replace('tool-', ''))
      );

      return [...quickActions, ...suiteItems, ...recentItems, ...popularTools];
    }

    // When query exists: search across actions, suites, recents, and all tools
    const allPool: PaletteItem[] = [...quickActions, ...suiteItems, ...recentItems, ...toolItems];

    return allPool.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.shortcut && item.shortcut.toLowerCase().includes(q))
    );
  }, [query, showShortcuts, quickActions, suiteItems, recentItems, toolItems]);

  // Keep selected index within bounds
  useEffect(() => {
    if (selectedIndex >= filteredItems.length) {
      setSelectedIndex(Math.max(0, filteredItems.length - 1));
    }
  }, [filteredItems.length, selectedIndex]);

  // Scroll selected item into view
  useEffect(() => {
    if (!listRef.current) return;
    const selectedEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`) as HTMLElement;
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedIndex]);

  // Keyboard navigation & Hotkeys
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const isCmdOrCtrl = e.metaKey || e.ctrlKey;

    if (isCmdOrCtrl) {
      if (e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        handleCreateNew();
        return;
      }
      if ((e.key === 'd' || e.key === 'D') && e.shiftKey) {
        e.preventDefault();
        handleToggleTheme();
        return;
      }
    }

    if (e.key === '?' && !query) {
      e.preventDefault();
      setShowShortcuts((prev) => !prev);
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      if (showShortcuts) {
        setShowShortcuts(false);
      } else {
        onClose();
      }
      return;
    }

    if (showShortcuts) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredItems.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredItems.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] sm:pt-[14vh] px-3 sm:px-4 bg-black/40 backdrop-blur-xs transition-all animate-in fade-in duration-100"
      onClick={onClose}
    >
      {/* Hidden universal file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.doc,.txt,.md,.xlsx,.xls,.csv,.pptx,.ppt,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelected(Array.from(e.target.files));
          }
        }}
      />

      <div
        className="relative w-full max-w-xl bg-card border border-border/80 rounded-2xl shadow-2xl overflow-hidden text-card-foreground flex flex-col max-h-[75vh] ring-1 ring-black/5 dark:ring-white/10 transition-all"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Sleek Minimal Search Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-border/60 gap-3 bg-card shrink-0">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
              if (showShortcuts) setShowShortcuts(false);
            }}
            placeholder="Search tools, actions or recents..."
            className="w-full text-sm bg-transparent border-none outline-none placeholder:text-muted-foreground/60 text-foreground font-normal"
          />

          {query ? (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] bg-secondary border border-border/60 rounded font-mono text-muted-foreground">
              ESC
            </kbd>
          )}
        </div>

        {/* Content Body */}
        {showShortcuts ? (
          /* Clean Shortcuts Cheatsheet */
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border/40">
              <span className="text-xs font-semibold text-foreground flex items-center gap-2">
                <Keyboard className="w-3.5 h-3.5 text-primary" />
                Keyboard Shortcuts
              </span>
              <button
                onClick={() => setShowShortcuts(false)}
                className="text-[11px] text-primary hover:underline cursor-pointer"
              >
                Back to search
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-2 p-3 rounded-xl bg-secondary/30 border border-border/50">
                <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Global
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Quick Search</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">⌘K</kbd>
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Open File</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">⌘O</kbd>
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>New Blank PDF</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">⌘N</kbd>
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Toggle Theme</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">⌘⇧D</kbd>
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Close Window</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">ESC</kbd>
                </div>
              </div>

              <div className="space-y-2 p-3 rounded-xl bg-secondary/30 border border-border/50">
                <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Editor Tools
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Select / Pointer</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">V</kbd>
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Text / Draw</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">T / D</kbd>
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Highlight / Shape</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">A / R</kbd>
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Undo / Redo</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">⌘Z / ⌘⇧Z</kbd>
                </div>
                <div className="flex justify-between items-center text-foreground">
                  <span>Zoom In / Out</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-card border font-mono text-[10px]">⌘+ / ⌘-</kbd>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Clean Single-Line Items List */
          <div ref={listRef} className="flex-1 overflow-y-auto p-1.5 sm:p-2 space-y-0.5">
            {filteredItems.length === 0 ? (
              <div className="py-12 text-center space-y-1 text-muted-foreground">
                <Search className="w-5 h-5 mx-auto opacity-40 mb-1" />
                <p className="text-xs">No matching tools or documents</p>
                <p className="text-[11px] opacity-70">Try searching merge, protect, excel, or convert</p>
              </div>
            ) : (
              (() => {
                let currentSection = '';
                return filteredItems.map((item, idx) => {
                  const isSelected = idx === selectedIndex;
                  const IconComp = item.icon;
                  const showHeader = !query && item.section !== currentSection;
                  if (showHeader) currentSection = item.section;

                  return (
                    <React.Fragment key={item.id}>
                      {showHeader && (
                        <div className="px-2.5 pt-2 pb-1 text-[10px] font-bold text-muted-foreground/60 uppercase tracking-wider select-none">
                          {item.section}
                        </div>
                      )}

                      <div
                        data-index={idx}
                        onClick={() => item.action()}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={`group flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-secondary text-foreground'
                            : 'hover:bg-secondary/50 text-foreground'
                        }`}
                      >
                        {/* Left: Icon + Title */}
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <div
                            className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${item.iconColor}`}
                          >
                            <IconComp className="w-3.5 h-3.5 stroke-[2.2]" />
                          </div>

                          <span className="text-xs font-medium text-foreground truncate">
                            {item.title}
                          </span>

                          {item.category && item.category !== 'Action' && (
                            <span className="text-[10px] text-muted-foreground/60 hidden sm:inline capitalize">
                              • {item.category}
                            </span>
                          )}
                        </div>

                        {/* Right: Shortcut badge or Enter indicator */}
                        <div className="flex items-center gap-2 shrink-0">
                          {item.badge && (
                            <span className="text-[10px] text-muted-foreground/60 hidden sm:inline">
                              {item.badge}
                            </span>
                          )}

                          {item.shortcut ? (
                            <kbd className="px-1.5 py-0.5 rounded bg-card/80 border border-border/60 font-mono text-[10px] text-muted-foreground">
                              {item.shortcut}
                            </kbd>
                          ) : isSelected ? (
                            <ArrowRight className="w-3.5 h-3.5 text-primary opacity-80" />
                          ) : null}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                });
              })()
            )}
          </div>
        )}

        {/* Minimal Understated Footer */}
        <div className="px-3.5 py-2 border-t border-border/60 bg-muted/20 flex items-center justify-between text-[11px] text-muted-foreground shrink-0 select-none">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 rounded bg-card border border-border font-mono text-[9px]">↑↓</kbd>
              <span>navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 rounded bg-card border border-border font-mono text-[9px]">↵</kbd>
              <span>open</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowShortcuts((prev) => !prev)}
              className="hover:text-foreground cursor-pointer transition-colors"
            >
              <kbd className="px-1 py-0.5 rounded bg-card border border-border font-mono text-[9px] mr-1">?</kbd>
              shortcuts
            </button>
            <span className="opacity-40">•</span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-card border border-border font-mono text-[9px] mr-1">esc</kbd>
              close
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
