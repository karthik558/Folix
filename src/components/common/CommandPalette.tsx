'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  ArrowRight,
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
  Sparkles,
  Clock,
  Check,
  ChevronRight,
  CornerDownLeft,
  File,
  Layers,
} from 'lucide-react';
import { TOOLS } from '@/lib/toolsData';
import { ToolDefinition } from '@/types/pdf';
import { useRecentFilesStore, RecentFileItem } from '@/store/recentFilesStore';
import { saveFileBytes, getFileBytes } from '@/lib/cache/fileCache';
import { fileToUint8Array } from '@/lib/utils';
import { createSampleDocumentPdf } from '@/lib/pdf/sampleDocs';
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
};

type PaletteTab =
  | 'all'
  | 'actions'
  | 'recents'
  | 'edit'
  | 'organize'
  | 'convert'
  | 'security'
  | 'office'
  | 'shortcuts';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: PaletteTab;
}

interface PaletteActionItem {
  id: string;
  title: string;
  description: string;
  category: string;
  icon: React.ElementType;
  iconColor: string;
  badge?: string;
  shortcut?: string;
  action: () => void;
}

export function CommandPalette({ isOpen, onClose, initialTab = 'all' }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<PaletteTab>(initialTab);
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

  // Update activeTab when initialTab changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);

  // Listen for custom open event to allow triggering from any component
  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail?.tab) {
        setActiveTab(e.detail.tab);
      }
    };
    window.addEventListener('folix-open-palette', handleCustomOpen);
    return () => window.removeEventListener('folix-open-palette', handleCustomOpen);
  }, []);

  // Handle focus and reset state when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Universal File Selection & Auto-router
  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const name = file.name.toLowerCase();
    onClose();

    if (name.endsWith('.docx') || name.endsWith('.doc') || name.endsWith('.txt') || name.endsWith('.md')) {
      addFile({ name: file.name, type: 'Word', size: file.size, modified: 'Just now' });
      router.push('/word');
      return;
    }
    if (name.endsWith('.pptx') || name.endsWith('.ppt')) {
      addFile({ name: file.name, type: 'PowerPoint', size: file.size, modified: 'Just now' });
      router.push('/powerpoint');
      return;
    }
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      addFile({ name: file.name, type: 'Excel', size: file.size, modified: 'Just now' });
      router.push('/excel');
      return;
    }
    if (name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.webp')) {
      router.push('/ocr');
      return;
    }

    const bytes = await fileToUint8Array(file);
    const fileId = `rf-${Date.now()}`;
    await saveFileBytes(fileId, bytes);
    await saveFileBytes(file.name, bytes);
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

  // Define Quick Actions
  const quickActions: PaletteActionItem[] = useMemo(
    () => [
      {
        id: 'action-open-file',
        title: 'Open File from Device...',
        description: 'Load PDF, Office (Word/Excel/PowerPoint) or scanned document into editor',
        category: 'Action',
        icon: Upload,
        iconColor: 'text-primary bg-primary/10 border-primary/20',
        shortcut: '⌘O',
        action: () => fileInputRef.current?.click(),
      },
      {
        id: 'action-new-doc',
        title: 'New Blank Document',
        description: 'Initialize a clean document directly in the Folix PDF Editor',
        category: 'Action',
        icon: Plus,
        iconColor: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
        shortcut: '⌘N',
        action: handleCreateNew,
      },
      {
        id: 'action-toggle-theme',
        title: isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        description: `Currently in ${isDark ? 'Dark' : 'Light'} Mode — Toggle interface visual style`,
        category: 'Action',
        icon: isDark ? Sun : Moon,
        iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        shortcut: '⌘⇧D',
        action: handleToggleTheme,
      },
      {
        id: 'action-open-editor',
        title: 'PDF Editor Studio',
        description: 'Annotate, draw, modify objects and edit text directly on PDF pages',
        category: 'Office',
        icon: PenLine,
        iconColor: 'text-red-500 bg-red-500/10 border-red-500/20',
        shortcut: '⌘2',
        action: () => {
          onClose();
          router.push('/editor');
        },
      },
      {
        id: 'action-open-excel',
        title: 'Excel Sheets Studio',
        description: 'Full spreadsheet calculation engine, formulas, tables, and XLSX export',
        category: 'Office',
        icon: Table,
        iconColor: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
        shortcut: '⌘3',
        action: () => {
          onClose();
          router.push('/excel');
        },
      },
      {
        id: 'action-open-ppt',
        title: 'PowerPoint Presentation Studio',
        description: 'Design slides, arrange layouts, present in fullscreen, and export PPTX',
        category: 'Office',
        icon: Presentation,
        iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        shortcut: '⌘4',
        action: () => {
          onClose();
          router.push('/powerpoint');
        },
      },
      {
        id: 'action-open-word',
        title: 'Word Processor Studio',
        description: 'Rich document formatting, typography, paragraph styles, and DOCX generation',
        category: 'Office',
        icon: FileText,
        iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        shortcut: '⌘5',
        action: () => {
          onClose();
          router.push('/word');
        },
      },
      {
        id: 'action-shortcuts-guide',
        title: 'Keyboard Shortcuts Guide',
        description: 'Browse complete list of hotkeys across Folix tools and canvas editor',
        category: 'Help',
        icon: Keyboard,
        iconColor: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
        shortcut: '?',
        action: () => setActiveTab('shortcuts'),
      },
    ],
    [isDark, router, onClose]
  );

  // Convert TOOLS registry into action items
  const toolActionItems: PaletteActionItem[] = useMemo(() => {
    return TOOLS.map((tool) => {
      const IconComp = ICON_MAP[tool.icon] || FileText;
      return {
        id: `tool-${tool.id}`,
        title: tool.title,
        description: tool.description,
        category: tool.category,
        icon: IconComp,
        iconColor: tool.iconColor || 'text-primary bg-primary/10 border-primary/20',
        action: () => {
          onClose();
          router.push(tool.path);
        },
      };
    });
  }, [router, onClose]);

  // Convert Recent Files into action items
  const recentActionItems: PaletteActionItem[] = useMemo(() => {
    return recentFiles.slice(0, 8).map((rf) => {
      const type = rf.type || 'PDF';
      let IconComp = FileText;
      let colorClass = 'text-red-500 bg-red-500/10 border-red-500/20';

      if (type === 'Word') {
        IconComp = FileText;
        colorClass = 'text-blue-500 bg-blue-500/10 border-blue-500/20';
      } else if (type === 'Excel') {
        IconComp = Table;
        colorClass = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      } else if (type === 'PowerPoint') {
        IconComp = Presentation;
        colorClass = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      }

      const sizeStr =
        rf.size > 1024 * 1024
          ? `${(rf.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.round(rf.size / 1024)} KB`;

      return {
        id: `recent-${rf.id}`,
        title: rf.name,
        description: `${type} Document • ${sizeStr} • Modified ${rf.modified}`,
        category: 'Recents',
        icon: IconComp,
        iconColor: colorClass,
        badge: type,
        action: () => handleOpenRecent(rf),
      };
    });
  }, [recentFiles]);

  // Filter items based on activeTab and query
  const filteredItems = useMemo(() => {
    if (activeTab === 'shortcuts') return [];

    let pool: PaletteActionItem[] = [];

    if (activeTab === 'all') {
      pool = [...quickActions, ...recentActionItems, ...toolActionItems];
    } else if (activeTab === 'actions') {
      pool = quickActions;
    } else if (activeTab === 'recents') {
      pool = recentActionItems;
    } else if (activeTab === 'office') {
      pool = [
        ...quickActions.filter((a) => a.category === 'Office'),
        ...toolActionItems.filter((t) => t.category === 'office' || t.title.toLowerCase().includes('word') || t.title.toLowerCase().includes('excel') || t.title.toLowerCase().includes('ppt')),
      ];
    } else {
      pool = toolActionItems.filter((t) => t.category.toLowerCase() === activeTab.toLowerCase());
    }

    const q = query.toLowerCase().trim();
    if (!q) return pool;

    return pool.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.shortcut && item.shortcut.toLowerCase().includes(q))
    );
  }, [activeTab, query, quickActions, recentActionItems, toolActionItems]);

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

  // Filter tabs definitions
  const tabs: { id: PaletteTab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'actions', label: '⚡ Actions' },
    { id: 'recents', label: '🕒 Recents' },
    { id: 'edit', label: '✏️ Edit & Annotate' },
    { id: 'organize', label: '📑 Organize' },
    { id: 'convert', label: '🔄 Convert' },
    { id: 'security', label: '🔒 Security & Sign' },
    { id: 'office', label: '📊 Office Suite' },
    { id: 'shortcuts', label: '⌨️ Shortcuts Guide' },
  ];

  // Keyboard navigation & Shortcuts Handler
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const isCmdOrCtrl = e.metaKey || e.ctrlKey;

    // Direct Hotkeys while in search box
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
      setActiveTab('shortcuts');
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const currentTabIdx = tabs.findIndex((t) => t.id === activeTab);
      const nextTabIdx = e.shiftKey
        ? (currentTabIdx - 1 + tabs.length) % tabs.length
        : (currentTabIdx + 1) % tabs.length;
      setActiveTab(tabs[nextTabIdx].id);
      setSelectedIndex(0);
      return;
    }

    if (activeTab === 'shortcuts') {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      return;
    }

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
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4 bg-background/80 dark:bg-black/75 backdrop-blur-md transition-all animate-in fade-in duration-150"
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
        className="relative w-full max-w-3xl bg-card border border-border/80 rounded-2xl shadow-2xl overflow-hidden text-card-foreground flex flex-col max-h-[85vh] ring-1 ring-border/60 transition-all"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Brand Accent Line */}
        <div className="h-1 w-full bg-gradient-to-r from-primary via-primary-hover to-primary/40 shrink-0" />

        {/* Top Header Eyebrow */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-2 bg-secondary/40 border-b border-border/60 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-[11px] font-bold tracking-[0.2em] text-primary uppercase select-none">
              Folix Quick Launcher
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-[11px] text-muted-foreground">
            <span className="hidden sm:inline">Press</span>
            <kbd className="px-1.5 py-0.5 rounded bg-card border border-border font-mono font-medium text-[10px] text-foreground shadow-2xs">
              ESC
            </kbd>
            <span className="hidden sm:inline">to close</span>
            <button
              onClick={onClose}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer transition-colors"
              aria-label="Close command palette"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Input Bar */}
        <div className="flex items-center px-4 sm:px-5 py-3.5 border-b border-border/70 gap-3 bg-card shrink-0">
          <Search className="w-5 h-5 text-primary shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search tools, actions, recent docs (e.g. merge, excel, protect, compress, dark mode)..."
            className="w-full text-sm sm:text-base bg-transparent border-none outline-none placeholder:text-muted-foreground/70 text-foreground font-medium"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {activeTab !== 'shortcuts' && (
            <span className="hidden sm:inline-flex text-[11px] text-muted-foreground px-2 py-0.5 bg-secondary rounded-md border border-border/60 font-medium shrink-0">
              {filteredItems.length} matches
            </span>
          )}
        </div>

        {/* Filter Pills Category Bar */}
        <div className="flex items-center gap-1.5 px-4 sm:px-5 py-2 border-b border-border/60 bg-muted/20 overflow-x-auto no-scrollbar shrink-0">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedIndex(0);
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-secondary/70 text-muted-foreground hover:bg-secondary hover:text-foreground border border-border/40'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Main Body: Results List OR Shortcuts Cheatsheet */}
        {activeTab === 'shortcuts' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-primary" />
                Keyboard Shortcuts Cheatsheet
              </h3>
              <p className="text-xs text-muted-foreground">
                Speed up your document workflow with complete keyboard control across the Folix platform.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Global Shortcuts */}
              <div className="p-4 rounded-xl bg-secondary/30 border border-border/70 space-y-3">
                <div className="text-xs font-bold text-primary uppercase tracking-wider">
                  Global & Navigation
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Open Quick Launcher</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ K</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Open File from Device</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ O</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">New Blank Document</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ N</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Toggle Light / Dark Mode</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ ⇧ D</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Keyboard Shortcuts Guide</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">?</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Switch Category Tabs</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">Tab</kbd>
                  </div>
                </div>
              </div>

              {/* Office Studios Jump */}
              <div className="p-4 rounded-xl bg-secondary/30 border border-border/70 space-y-3">
                <div className="text-xs font-bold text-primary uppercase tracking-wider">
                  Suite Switchers
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Home Dashboard</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ 1</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">PDF Editor Studio</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ 2</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Excel Sheets Studio</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ 3</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">PowerPoint Studio</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ 4</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Word Processor Studio</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ 5</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">All Tools Directory</span>
                    <kbd className="px-2 py-0.5 rounded bg-card border border-border font-mono font-medium text-[11px]">⌘ 6</kbd>
                  </div>
                </div>
              </div>

              {/* PDF Editor Canvas Shortcuts */}
              <div className="p-4 rounded-xl bg-secondary/30 border border-border/70 space-y-3 md:col-span-2">
                <div className="text-xs font-bold text-primary uppercase tracking-wider">
                  PDF Editor Canvas Tools & Editing
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Select Tool</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">V</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Text Annotation</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">T</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Freehand Draw</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">D</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Highlight Tool</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">A</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Rectangle Shape</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">R</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Digital Signature</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">S</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Redact Sensitive Info</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">X</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Undo Change</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">⌘ Z</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Redo Change</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">⌘ ⇧ Z</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Zoom In / Out</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">⌘ + / -</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Duplicate Object</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">⌘ D</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Delete Selected</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">Del / ⌫</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Nudge Object</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">Arrow Keys</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Prev / Next Page</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">[ / ]</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-card/60 border border-border/40">
                    <span className="text-foreground">Print Document</span>
                    <kbd className="px-2 py-0.5 rounded bg-secondary border border-border font-mono font-semibold text-[11px]">⌘ P</kbd>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div ref={listRef} className="flex-1 overflow-y-auto p-2 sm:p-3 space-y-1">
            {filteredItems.length === 0 ? (
              <div className="py-14 text-center space-y-2">
                <Search className="w-8 h-8 mx-auto text-muted-foreground/40" />
                <div className="text-sm font-semibold text-foreground">
                  No tools matching &quot;{query}&quot;
                </div>
                <div className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try searching for action terms like merge, compress, protect, excel, word, or switch category tabs.
                </div>
              </div>
            ) : (
              filteredItems.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                const IconComp = item.icon;

                return (
                  <div
                    key={item.id}
                    data-index={idx}
                    onClick={() => item.action()}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`group flex items-center justify-between p-2.5 sm:p-3 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-accent/80 border-primary/40 shadow-xs'
                        : 'border-transparent hover:bg-secondary/60'
                    }`}
                  >
                    {/* Item Left: Distinctive Icon + Titles */}
                    <div className="flex items-center gap-3.5 min-w-0 pr-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-transform ${
                          isSelected ? 'scale-105 shadow-xs' : ''
                        } ${item.iconColor}`}
                      >
                        <IconComp className="w-4.5 h-4.5 stroke-2" />
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-semibold text-xs sm:text-sm truncate transition-colors ${
                              isSelected ? 'text-primary' : 'text-foreground'
                            }`}
                          >
                            {item.title}
                          </span>
                          {item.badge && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-primary/10 text-primary uppercase">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] sm:text-xs text-muted-foreground line-clamp-1 leading-snug">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {/* Item Right: Shortcut badge or Enter indicator */}
                    <div className="flex items-center gap-2 shrink-0">
                      {item.shortcut ? (
                        <kbd className="px-2 py-0.5 rounded-md bg-secondary/80 border border-border/80 font-mono font-medium text-[10px] text-muted-foreground group-hover:text-foreground">
                          {item.shortcut}
                        </kbd>
                      ) : (
                        <span
                          className={`flex items-center gap-1 text-[11px] font-medium transition-opacity ${
                            isSelected ? 'text-primary opacity-100' : 'opacity-0'
                          }`}
                        >
                          <CornerDownLeft className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Footer shortcuts info */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-border/70 bg-secondary/30 flex flex-wrap items-center justify-between text-[11px] text-muted-foreground gap-2 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-card border border-border font-mono text-[10px]">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-card border border-border font-mono text-[10px]">↓</kbd>
              <span className="hidden sm:inline">navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-card border border-border font-mono text-[10px]">↵</kbd>
              <span className="hidden sm:inline">select</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-card border border-border font-mono text-[10px]">Tab</kbd>
              <span className="hidden sm:inline">switch tabs</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline">
              <kbd className="px-1.5 py-0.5 rounded bg-card border border-border font-mono text-[10px]">?</kbd> shortcuts guide
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-card border border-border font-mono text-[10px]">esc</kbd> close
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
