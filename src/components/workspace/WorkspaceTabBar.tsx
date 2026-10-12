'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  FileText,
  Table,
  Presentation,
  PenLine,
  FolderArchive,
  GitCompare,
  CheckSquare,
  RefreshCw,
  Layers,
  ScanText,
  PenTool,
  LayoutGrid,
  Settings,
  Plus,
  X,
  Copy,
  Edit3,
  Link as LinkIcon,
  MinusCircle,
  ArrowRight,
  Trash2,
  Check,
  Eye,
  Image as ImageIcon,
} from 'lucide-react';
import { useWorkspaceStore, WorkspaceTab, WorkspaceDocType } from '@/store/workspaceStore';
import { useOfficeStore } from '@/store/officeStore';
import { usePdfStore } from '@/store/pdfStore';
import { QuickLookModal } from '@/components/common/QuickLookModal';
import { RecentFileItem } from '@/store/recentFilesStore';
import { cn } from '@/lib/utils';

function formatSlugTitle(slug: string): string {
  const acronyms: Record<string, string> = {
    pdf: 'PDF',
    ocr: 'OCR',
    docx: 'DOCX',
    xlsx: 'XLSX',
    pptx: 'PPTX',
  };
  return slug
    .split('-')
    .map((word) => acronyms[word.toLowerCase()] || word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

interface ContextMenuPosition {
  isOpen: boolean;
  x: number;
  y: number;
  tabId?: string;
}

export function WorkspaceTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    tabs,
    activeTabId,
    openTab,
    closeTab,
    closeAllTabs,
    closeOtherTabs,
    closeTabsToTheRight,
    duplicateTab,
    renameTab,
    setActiveTab,
  } = useWorkspaceStore();

  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuPosition>({
    isOpen: false,
    x: 0,
    y: 0,
  });

  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Spacebar Quick Look modal state
  const [quickLookFile, setQuickLookFile] = useState<RecentFileItem | null>(null);
  const [isQuickLookOpen, setIsQuickLookOpen] = useState(false);
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);

  const contextMenuRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const mapTabToRecentFile = (tab: WorkspaceTab): RecentFileItem => {
    let type: 'PDF' | 'Word' | 'Excel' | 'PowerPoint' = 'PDF';
    if (tab.type === 'word') type = 'Word';
    else if (tab.type === 'excel') type = 'Excel';
    else if (tab.type === 'powerpoint') type = 'PowerPoint';

    return {
      id: tab.id,
      name: tab.title,
      type,
      size: 1024 * 140,
      modified: 'Current Session',
    };
  };

  const handleQuickLookTab = (tab: WorkspaceTab) => {
    setContextMenu({ isOpen: false, x: 0, y: 0 });
    const fileItem = mapTabToRecentFile(tab);
    setQuickLookFile(fileItem);
    setIsQuickLookOpen(true);
  };

  // Spacebar shortcut to Quick Look hovered tab
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable)
        ) {
          return;
        }

        if (hoveredTabId && !isQuickLookOpen) {
          const tab = tabs.find((t) => t.id === hoveredTabId);
          if (tab && ['pdf', 'word', 'excel', 'powerpoint'].includes(tab.type)) {
            e.preventDefault();
            handleQuickLookTab(tab);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hoveredTabId, isQuickLookOpen, tabs]);

  // Focus rename input on start
  useEffect(() => {
    if (renamingTabId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingTabId]);

  // Close context menu on outside click or escape
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      if (
        contextMenu.isOpen &&
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target as Node)
      ) {
        setContextMenu({ isOpen: false, x: 0, y: 0 });
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu({ isOpen: false, x: 0, y: 0 });
        setRenamingTabId(null);
      }
    };

    window.addEventListener('mousedown', handleGlobalClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleGlobalClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu.isOpen]);

  // Sync route changes to workspace tabs
  useEffect(() => {
    if (!pathname || pathname === '/' || pathname === '/tools') return;

    // Static route mapping
    const routeTypeMap: Record<string, { type: WorkspaceDocType; title: string }> = {
      '/word': { type: 'word', title: 'Word Document' },
      '/excel': { type: 'excel', title: 'Spreadsheet' },
      '/powerpoint': { type: 'powerpoint', title: 'Presentation' },
      '/editor': { type: 'pdf', title: 'PDF Editor' },
      '/convert': { type: 'convert', title: 'Convert PDF' },
      '/organize': { type: 'organize', title: 'Organize Pages' },
      '/ocr': { type: 'ocr', title: 'Scan & OCR' },
      '/sign': { type: 'sign', title: 'Sign & Fill' },
      '/batch': { type: 'batch', title: 'Batch Processing' },
      '/compare': { type: 'compare', title: 'PDF Compare' },
      '/forms': { type: 'forms', title: 'AcroForms Builder' },
      '/image': { type: 'image', title: 'Image Studio' },
      '/settings': { type: 'settings', title: 'Settings' },
    };

    let tabType: WorkspaceDocType = 'tool';
    let tabTitle = 'Tool';

    if (pathname.startsWith('/tools/')) {
      const slug = pathname.replace('/tools/', '');
      tabType = 'tool';
      tabTitle = formatSlugTitle(slug);
    } else {
      const matched = Object.entries(routeTypeMap).find(([route]) =>
        pathname === route || pathname.startsWith(route + '/')
      );
      if (matched) {
        tabType = matched[1].type;
        tabTitle = matched[1].title;
      } else {
        return;
      }
    }

    // Check if the document already has a custom title in memory
    const officeState = useOfficeStore.getState();
    const pdfState = usePdfStore.getState();

    if (tabType === 'word' && officeState.word.docTitle && officeState.word.docTitle !== 'Untitled_Document') {
      tabTitle = `${officeState.word.docTitle}.docx`;
    } else if (tabType === 'excel' && officeState.excel.sheetTitle && officeState.excel.sheetTitle !== 'Untitled_Spreadsheet') {
      tabTitle = `${officeState.excel.sheetTitle}.xlsx`;
    } else if (tabType === 'powerpoint' && officeState.powerpoint.deckTitle && officeState.powerpoint.deckTitle !== 'Untitled_Presentation') {
      tabTitle = `${officeState.powerpoint.deckTitle}.pptx`;
    } else if (tabType === 'forms' && officeState.forms.fileName) {
      tabTitle = officeState.forms.fileName;
    } else if (tabType === 'pdf' && pdfState.fileName) {
      tabTitle = pdfState.fileName;
    } else if (tabType === 'image') {
      if (typeof window !== 'undefined') {
        const toolParam = new URLSearchParams(window.location.search).get('tool');
        if (toolParam === 'compress') tabTitle = 'Compress Image';
        else if (toolParam === 'resize') tabTitle = 'Resize Image';
        else if (toolParam === 'crop') tabTitle = 'Crop Image';
        else if (toolParam === 'convert') tabTitle = 'Convert Image';
        else if (toolParam === 'rotate') tabTitle = 'Rotate Image';
        else if (toolParam === 'watermark') tabTitle = 'Watermark Image';
      }
    }

    const currentTabs = useWorkspaceStore.getState().tabs;
    const existing = currentTabs.find((t) => t.path === pathname || (t.type === tabType && tabType !== 'tool'));

    openTab({
      id: existing ? existing.id : `tab_${tabType}_${pathname.replace(/[^a-zA-Z0-9]/g, '_')}`,
      title: existing && existing.isModified ? existing.title : tabTitle,
      type: tabType,
      path: pathname,
    });
  }, [pathname, openTab]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const getTabIcon = (type: WorkspaceDocType) => {
    switch (type) {
      case 'word':
        return <FileText className="w-3.5 h-3.5 text-blue-500" />;
      case 'excel':
        return <Table className="w-3.5 h-3.5 text-emerald-500" />;
      case 'powerpoint':
        return <Presentation className="w-3.5 h-3.5 text-amber-500" />;
      case 'pdf':
        return <PenLine className="w-3.5 h-3.5 text-violet-500" />;
      case 'convert':
        return <RefreshCw className="w-3.5 h-3.5 text-cyan-500" />;
      case 'organize':
        return <Layers className="w-3.5 h-3.5 text-indigo-500" />;
      case 'ocr':
        return <ScanText className="w-3.5 h-3.5 text-fuchsia-500" />;
      case 'sign':
        return <PenTool className="w-3.5 h-3.5 text-purple-500" />;
      case 'batch':
        return <FolderArchive className="w-3.5 h-3.5 text-primary" />;
      case 'compare':
        return <GitCompare className="w-3.5 h-3.5 text-rose-500" />;
      case 'forms':
        return <CheckSquare className="w-3.5 h-3.5 text-teal-500" />;
      case 'image':
        return <ImageIcon className="w-3.5 h-3.5 text-purple-500" />;
      case 'tools':
        return <LayoutGrid className="w-3.5 h-3.5 text-primary" />;
      case 'settings':
        return <Settings className="w-3.5 h-3.5 text-muted-foreground" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-primary" />;
    }
  };

  const handleTabClick = (tab: WorkspaceTab) => {
    setActiveTab(tab.id);
    router.push(tab.path);
  };

  const handleCloseTab = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    const isCurrentActive = tabId === activeTabId;
    const remainingTabs = tabs.filter((t) => t.id !== tabId);
    closeTab(tabId);
    if (isCurrentActive) {
      if (remainingTabs.length > 0) {
        const nextTab = remainingTabs[0];
        router.push(nextTab.path);
      } else {
        router.push('/');
      }
    }
  };

  // Context Menu Handlers
  const handleTabContextMenu = (e: React.MouseEvent, tabId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const x = Math.min(e.clientX, window.innerWidth - 220);
    const y = Math.min(e.clientY, window.innerHeight - 300);
    setContextMenu({ isOpen: true, x, y, tabId });
  };

  const handleTabBarContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const x = Math.min(e.clientX, window.innerWidth - 220);
    const y = Math.min(e.clientY, window.innerHeight - 200);
    setContextMenu({ isOpen: true, x, y, tabId: undefined });
  };

  const handleCloseAllTabs = () => {
    setContextMenu({ isOpen: false, x: 0, y: 0 });
    closeAllTabs();
    router.push('/');
    showToast('Closed all tabs');
  };

  const handleCloseOtherTabs = (targetId: string) => {
    setContextMenu({ isOpen: false, x: 0, y: 0 });
    closeOtherTabs(targetId);
    const targetTab = tabs.find((t) => t.id === targetId);
    if (targetTab) {
      router.push(targetTab.path);
    }
    showToast('Closed other tabs');
  };

  const handleCloseTabsToRight = (targetId: string) => {
    setContextMenu({ isOpen: false, x: 0, y: 0 });
    closeTabsToTheRight(targetId);
    showToast('Closed tabs to the right');
  };

  const handleDuplicateTab = (targetId: string) => {
    setContextMenu({ isOpen: false, x: 0, y: 0 });
    duplicateTab(targetId);
    showToast('Duplicated tab');
  };

  const handleStartRename = (targetTab: WorkspaceTab) => {
    setContextMenu({ isOpen: false, x: 0, y: 0 });
    setRenamingTabId(targetTab.id);
    setRenameValue(targetTab.title);
  };

  const handleFinishRename = () => {
    if (!renamingTabId) return;
    const trimmed = renameValue.trim();
    if (trimmed) {
      renameTab(renamingTabId, trimmed);
      // Sync document store if active
      const active = tabs.find((t) => t.id === renamingTabId);
      if (active) {
        const cleanName = trimmed.replace(/\.[^/.]+$/, '');
        if (active.type === 'word') useOfficeStore.getState().setWordDocTitle(cleanName);
        if (active.type === 'excel') useOfficeStore.getState().setExcelSheetTitle(cleanName);
        if (active.type === 'powerpoint') useOfficeStore.getState().setPptDeckTitle(cleanName);
        if (active.type === 'forms') useOfficeStore.getState().setFormsFileName(trimmed);
      }
      showToast(`Renamed to "${trimmed}"`);
    }
    setRenamingTabId(null);
  };

  const handleCopyTabLink = (targetTab: WorkspaceTab) => {
    setContextMenu({ isOpen: false, x: 0, y: 0 });
    try {
      const fullUrl = `${window.location.origin}${targetTab.path}`;
      navigator.clipboard.writeText(fullUrl);
      showToast('Copied direct link to tab');
    } catch {
      showToast('Could not copy link');
    }
  };

  const handleNewDoc = (type: WorkspaceDocType, path: string, title: string) => {
    setIsAddMenuOpen(false);
    setContextMenu({ isOpen: false, x: 0, y: 0 });
    openTab({
      id: `tab_${type}_${Date.now()}`,
      title,
      type,
      path,
    });
    router.push(path);
  };

  // Show workspace tab bar when there are open tabs and not on home, tools hub or static legal pages
  const isStaticInfoRoute =
    pathname === '/' ||
    pathname === '/tools' ||
    pathname.startsWith('/about') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/cookies');

  if (tabs.length === 0 || isStaticInfoRoute) {
    return null;
  }

  const contextTab = contextMenu.tabId ? tabs.find((t) => t.id === contextMenu.tabId) : null;
  const contextTabIndex = contextTab ? tabs.findIndex((t) => t.id === contextTab.id) : -1;
  const hasTabsToRight = contextTabIndex !== -1 && contextTabIndex < tabs.length - 1;

  return (
    <>
      <div
        onContextMenu={handleTabBarContextMenu}
        className="w-full bg-sidebar/80 border-b border-border/80 px-2 flex items-center justify-between text-xs select-none backdrop-blur-xs h-9 overflow-x-auto relative"
      >
        {/* Tabs list */}
        <div className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none flex-1 min-w-0">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const isRenaming = renamingTabId === tab.id;

            return (
              <div
                key={tab.id}
                onClick={() => handleTabClick(tab)}
                onContextMenu={(e) => handleTabContextMenu(e, tab.id)}
                onMouseEnter={() => setHoveredTabId(tab.id)}
                onMouseLeave={() => setHoveredTabId(null)}
                className={cn(
                  'group flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-all shrink-0 max-w-56 border select-none',
                  isActive
                    ? 'bg-card text-foreground border-border shadow-xs'
                    : 'bg-transparent text-muted-foreground border-transparent hover:bg-secondary/60 hover:text-foreground'
                )}
                title="Space: Quick Look preview | Right-click: options"
              >
                {getTabIcon(tab.type)}

                {isRenaming ? (
                  <input
                    ref={renameInputRef}
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={handleFinishRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleFinishRename();
                      if (e.key === 'Escape') setRenamingTabId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-28 bg-background border border-primary px-1.5 py-0.2 rounded text-xs text-foreground outline-none font-medium"
                  />
                ) : (
                  <span className="truncate">{tab.title}</span>
                )}

                {tab.isModified && !isRenaming && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                    title="Unsaved changes in document"
                  />
                )}

                {/* Quick Look Preview Button */}
                {['pdf', 'word', 'excel', 'powerpoint'].includes(tab.type) && !isRenaming && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleQuickLookTab(tab);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-opacity"
                    title="Quick Look preview (Space)"
                  >
                    <Eye className="w-3 h-3" />
                  </button>
                )}

                {tabs.length > 1 && !isRenaming && (
                  <button
                    onClick={(e) => handleCloseTab(e, tab.id)}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-opacity"
                    title="Close tab (⌘W)"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Add New Tab Button */}
          <div className="relative shrink-0">
            <button
              onClick={() => setIsAddMenuOpen(!isAddMenuOpen)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Open New Tab"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            {isAddMenuOpen && (
              <div className="absolute top-8 left-0 z-50 w-56 p-1.5 bg-card border border-border rounded-lg shadow-xl space-y-0.5 animate-in fade-in zoom-in-95 duration-150 max-h-96 overflow-y-auto">
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Document Suites
                </div>
                <button
                  onClick={() => handleNewDoc('word', '/word', 'Word Document')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <FileText className="w-4 h-4 text-blue-500" />
                  <span>Word Document (.docx)</span>
                </button>
                <button
                  onClick={() => handleNewDoc('excel', '/excel', 'Spreadsheet')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <Table className="w-4 h-4 text-emerald-500" />
                  <span>Excel Spreadsheet (.xlsx)</span>
                </button>
                <button
                  onClick={() => handleNewDoc('powerpoint', '/powerpoint', 'Presentation')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <Presentation className="w-4 h-4 text-amber-500" />
                  <span>PowerPoint Slides (.pptx)</span>
                </button>
                <button
                  onClick={() => handleNewDoc('pdf', '/editor', 'PDF Editor')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <PenLine className="w-4 h-4 text-violet-500" />
                  <span>PDF Document Studio</span>
                </button>

                <div className="my-1 border-t border-border" />
                <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  PDF Tools & Hubs
                </div>
                <button
                  onClick={() => handleNewDoc('convert', '/convert', 'Convert PDF')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <RefreshCw className="w-4 h-4 text-cyan-500" />
                  <span>Convert PDF</span>
                </button>
                <button
                  onClick={() => handleNewDoc('organize', '/organize', 'Organize Pages')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <Layers className="w-4 h-4 text-indigo-500" />
                  <span>Organize Pages</span>
                </button>
                <button
                  onClick={() => handleNewDoc('ocr', '/ocr', 'Scan & OCR')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <ScanText className="w-4 h-4 text-fuchsia-500" />
                  <span>Scan & OCR</span>
                </button>
                <button
                  onClick={() => handleNewDoc('sign', '/sign', 'Sign & Fill')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <PenTool className="w-4 h-4 text-purple-500" />
                  <span>Sign & Fill</span>
                </button>
                <button
                  onClick={() => handleNewDoc('compare', '/compare', 'PDF Compare')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <GitCompare className="w-4 h-4 text-rose-500" />
                  <span>Visual Diff Compare</span>
                </button>
                <button
                  onClick={() => handleNewDoc('batch', '/batch', 'Batch Hub')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <FolderArchive className="w-4 h-4 text-primary" />
                  <span>Batch Processing Hub</span>
                </button>
                <button
                  onClick={() => handleNewDoc('forms', '/forms', 'Form Builder')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <CheckSquare className="w-4 h-4 text-teal-500" />
                  <span>AcroForms Builder</span>
                </button>
                <button
                  onClick={() => handleNewDoc('image', '/image', 'Image Studio')}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
                >
                  <ImageIcon className="w-4 h-4 text-purple-500" />
                  <span>Image Studio</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Custom Desktop Context Menu */}
      {contextMenu.isOpen && (
        <div
          ref={contextMenuRef}
          style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
          className="fixed z-50 w-52 p-1.5 bg-card/95 backdrop-blur-md border border-border rounded-lg shadow-2xl text-xs space-y-0.5 animate-in fade-in zoom-in-95 duration-100 select-none text-foreground"
        >
          {contextTab ? (
            <>
              {/* Tab Title Header */}
              <div className="px-2.5 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider truncate border-b border-border/60 mb-1 flex items-center gap-1.5">
                {getTabIcon(contextTab.type)}
                <span className="truncate">{contextTab.title}</span>
              </div>

              {/* Quick Look Preview (Space) */}
              {['pdf', 'word', 'excel', 'powerpoint'].includes(contextTab.type) && (
                <button
                  onClick={() => handleQuickLookTab(contextTab)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Eye className="w-3.5 h-3.5 text-primary" />
                    <span>Quick Look Preview</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground bg-secondary/80 px-1 py-0.5 rounded font-mono">Space</span>
                </button>
              )}

              {/* Close Tab */}
              <button
                onClick={(e) => handleCloseTab(e, contextTab.id)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <X className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Close Tab</span>
                </div>
                <span className="text-[10px] text-muted-foreground">⌘W</span>
              </button>

              {/* Close Others */}
              {tabs.length > 1 && (
                <button
                  onClick={() => handleCloseOtherTabs(contextTab.id)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
                >
                  <MinusCircle className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Close Other Tabs</span>
                </button>
              )}

              {/* Close Tabs to the Right */}
              {hasTabsToRight && (
                <button
                  onClick={() => handleCloseTabsToRight(contextTab.id)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Close Tabs to the Right</span>
                </button>
              )}

              {/* Close All Tabs (Requested by user) */}
              <button
                onClick={handleCloseAllTabs}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-destructive/10 text-destructive text-left cursor-pointer transition-colors font-medium"
              >
                <Trash2 className="w-3.5 h-3.5 text-destructive" />
                <span>Close All Tabs</span>
              </button>

              <div className="my-1 border-t border-border" />

              {/* Duplicate Tab */}
              <button
                onClick={() => handleDuplicateTab(contextTab.id)}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Duplicate Tab</span>
              </button>

              {/* Rename Tab */}
              <button
                onClick={() => handleStartRename(contextTab)}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Rename Tab</span>
              </button>

              {/* Copy Direct Link */}
              <button
                onClick={() => handleCopyTabLink(contextTab)}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
              >
                <LinkIcon className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Copy Tab Link</span>
              </button>
            </>
          ) : (
            <>
              {/* Context menu for tab bar empty area */}
              <button
                onClick={() => {
                  setContextMenu({ isOpen: false, x: 0, y: 0 });
                  setIsAddMenuOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-muted-foreground" />
                <span>New Document Tab</span>
              </button>

              <button
                onClick={handleCloseAllTabs}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-destructive/10 text-destructive text-left cursor-pointer transition-colors font-medium"
              >
                <Trash2 className="w-3.5 h-3.5 text-destructive" />
                <span>Close All Tabs</span>
              </button>

              <div className="my-1 border-t border-border" />

              <button
                onClick={() => {
                  setContextMenu({ isOpen: false, x: 0, y: 0 });
                  router.push('/tools');
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-secondary text-left cursor-pointer transition-colors"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Browse All Tools</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Toast Feedback Notification */}
      {toastMessage && (
        <div className="fixed top-16 right-4 z-50 bg-card/95 border border-border shadow-lg rounded-lg px-3 py-1.5 text-xs text-foreground flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-150 backdrop-blur-md">
          <Check className="w-3.5 h-3.5 text-primary" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Spacebar Quick Look Modal for Workspace Tabs */}
      <QuickLookModal
        isOpen={isQuickLookOpen}
        onClose={() => setIsQuickLookOpen(false)}
        file={quickLookFile}
        allFiles={tabs
          .filter((t) => ['pdf', 'word', 'excel', 'powerpoint'].includes(t.type))
          .map(mapTabToRecentFile)}
        onSelectFile={(f) => {
          setQuickLookFile(f);
        }}
      />
    </>
  );
}
