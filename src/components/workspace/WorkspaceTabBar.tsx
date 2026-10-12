'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  FileText,
  Table,
  Presentation,
  PenLine,
  FolderArchive,
  GitCompare,
  CheckSquare,
  Plus,
  X,
  Columns,
  Maximize2,
  ChevronDown,
} from 'lucide-react';
import { useWorkspaceStore, WorkspaceTab, WorkspaceDocType } from '@/store/workspaceStore';
import { cn } from '@/lib/utils';

export function WorkspaceTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    tabs,
    activeTabId,
    splitMode,
    splitTabId,
    openTab,
    closeTab,
    setActiveTab,
    setSplitMode,
    openSplitWithDoc,
    swapSplitTabs,
  } = useWorkspaceStore();

  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [isSplitMenuOpen, setIsSplitMenuOpen] = useState(false);

  // Sync route changes to workspace tabs
  useEffect(() => {
    const routeTypeMap: Record<string, { type: WorkspaceDocType; title: string }> = {
      '/word': { type: 'word', title: 'Word Document' },
      '/excel': { type: 'excel', title: 'Spreadsheet' },
      '/powerpoint': { type: 'powerpoint', title: 'Presentation' },
      '/editor': { type: 'pdf', title: 'PDF Editor' },
      '/batch': { type: 'batch', title: 'Batch Processing' },
      '/compare': { type: 'compare', title: 'PDF Compare' },
      '/forms': { type: 'forms', title: 'AcroForms Builder' },
    };

    const matched = Object.entries(routeTypeMap).find(([route]) => pathname.startsWith(route));
    if (matched) {
      const [path, info] = matched;
      const currentTabs = useWorkspaceStore.getState().tabs;
      const currentSplitId = useWorkspaceStore.getState().splitTabId;
      const existing = currentTabs.find((t) => t.path === pathname || (t.type === info.type && t.id !== currentSplitId));
      openTab({
        id: existing ? existing.id : `tab_${info.type}`,
        title: existing ? existing.title : info.title,
        type: info.type,
        path: pathname,
      });
    }
  }, [pathname, openTab]);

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
      case 'batch':
        return <FolderArchive className="w-3.5 h-3.5 text-primary" />;
      case 'compare':
        return <GitCompare className="w-3.5 h-3.5 text-rose-500" />;
      case 'forms':
        return <CheckSquare className="w-3.5 h-3.5 text-teal-500" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  const handleTabClick = (tab: WorkspaceTab) => {
    if (splitMode !== 'none' && tab.id === splitTabId) {
      // Clicking the secondary right pane tab cleanly swaps it to the primary left pane
      swapSplitTabs();
      router.push(tab.path);
      return;
    }
    setActiveTab(tab.id);
    router.push(tab.path);
  };

  const handleCloseTab = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    const isCurrentActive = tabId === activeTabId;
    const remainingTabs = tabs.filter((t) => t.id !== tabId);
    closeTab(tabId);
    if (isCurrentActive && remainingTabs.length > 0) {
      const nextTab = remainingTabs[0];
      router.push(nextTab.path);
    }
  };

  const handleNewDoc = (type: WorkspaceDocType, path: string, title: string) => {
    setIsAddMenuOpen(false);
    openTab({
      id: `tab_${type}_${Date.now()}`,
      title,
      type,
      path,
    });
    router.push(path);
  };

  const handleToggleSplit = (mode: 'none' | 'vertical') => {
    setIsSplitMenuOpen(false);
    setSplitMode(mode);
  };

  const handleSplitWithNewDoc = (type: WorkspaceDocType, path: string, title: string) => {
    setIsSplitMenuOpen(false);
    openSplitWithDoc({
      id: `tab_${type}_${Date.now()}`,
      title,
      type,
      path,
    });
  };

  // Only show workspace tab bar if there are 2 or more tabs or on editor/office routes
  const isWorkspaceRoute =
    pathname.startsWith('/editor') ||
    pathname.startsWith('/word') ||
    pathname.startsWith('/excel') ||
    pathname.startsWith('/powerpoint') ||
    pathname.startsWith('/batch') ||
    pathname.startsWith('/compare') ||
    pathname.startsWith('/forms');

  if (tabs.length === 0 || (tabs.length <= 1 && !isWorkspaceRoute)) {
    return null;
  }

  return (
    <div className="w-full bg-sidebar/80 border-b border-border/80 px-2 flex items-center justify-between text-xs select-none backdrop-blur-xs h-9 overflow-x-auto">
      {/* Tabs list */}
      <div className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none flex-1 min-w-0">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const isSplitTarget = tab.id === splitTabId && splitMode !== 'none';

          return (
            <div
              key={tab.id}
              onClick={() => handleTabClick(tab)}
              className={cn(
                'group flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-all shrink-0 max-w-52 border',
                isActive
                  ? 'bg-card text-foreground border-border shadow-xs'
                  : isSplitTarget
                  ? 'bg-primary/10 text-primary border-primary/30'
                  : 'bg-transparent text-muted-foreground border-transparent hover:bg-secondary/60 hover:text-foreground'
              )}
            >
              {getTabIcon(tab.type)}
              <span className="truncate">{tab.title}</span>

              {/* Pane Position Indicator Badges */}
              {splitMode !== 'none' && isActive && (
                <span className="text-[9px] font-bold text-muted-foreground bg-secondary/80 px-1 py-0.2 rounded uppercase tracking-wider">
                  Left
                </span>
              )}
              {isSplitTarget && (
                <span className="text-[9px] font-bold text-primary bg-primary/10 px-1 py-0.2 rounded border border-primary/20 uppercase tracking-wider">
                  Right
                </span>
              )}

              {tab.isModified && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
              )}

              {tabs.length > 1 && (
                <button
                  onClick={(e) => handleCloseTab(e, tab.id)}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-opacity"
                  title="Close tab"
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
            title="Open Document Tab"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {isAddMenuOpen && (
            <div className="absolute top-8 left-0 z-50 w-52 p-1.5 bg-card border border-border rounded-xl shadow-xl space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => handleNewDoc('word', '/word', 'Word Document')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <FileText className="w-4 h-4 text-blue-500" />
                <span>Word Document (.docx)</span>
              </button>
              <button
                onClick={() => handleNewDoc('excel', '/excel', 'Spreadsheet')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <Table className="w-4 h-4 text-emerald-500" />
                <span>Excel Spreadsheet (.xlsx)</span>
              </button>
              <button
                onClick={() => handleNewDoc('powerpoint', '/powerpoint', 'Presentation')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <Presentation className="w-4 h-4 text-amber-500" />
                <span>PowerPoint Slides (.pptx)</span>
              </button>
              <button
                onClick={() => handleNewDoc('pdf', '/editor', 'PDF Editor')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <PenLine className="w-4 h-4 text-violet-500" />
                <span>PDF Document Studio</span>
              </button>
              <div className="my-1 border-t border-border" />
              <button
                onClick={() => handleNewDoc('batch', '/batch', 'Batch Hub')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <FolderArchive className="w-4 h-4 text-primary" />
                <span>Batch Processing Hub</span>
              </button>
              <button
                onClick={() => handleNewDoc('compare', '/compare', 'PDF Compare')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <GitCompare className="w-4 h-4 text-rose-500" />
                <span>Visual Diff Compare</span>
              </button>
              <button
                onClick={() => handleNewDoc('forms', '/forms', 'Form Builder')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <CheckSquare className="w-4 h-4 text-teal-500" />
                <span>AcroForms Builder</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Split-Screen Actions */}
      <div className="flex items-center gap-1 shrink-0 pl-2">
        <div className="relative">
          <button
            onClick={() => setIsSplitMenuOpen(!isSplitMenuOpen)}
            className={cn(
              'flex items-center gap-1 px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors',
              splitMode !== 'none'
                ? 'bg-primary/10 text-primary border border-primary/30'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            )}
            title="Split-screen dual-view"
          >
            <Columns className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {splitMode === 'none' ? 'Split View' : 'Dual Pane'}
            </span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          {isSplitMenuOpen && (
            <div className="absolute top-8 right-0 z-50 w-52 p-1.5 bg-card border border-border rounded-xl shadow-xl space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => handleToggleSplit('none')}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs hover:bg-secondary text-foreground text-left cursor-pointer"
              >
                <span>Single Pane</span>
                {splitMode === 'none' && <span className="text-primary font-bold">✓</span>}
              </button>
              <button
                onClick={() => handleToggleSplit('vertical')}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs hover:bg-secondary text-foreground text-left cursor-pointer"
              >
                <span>Side by Side (Vertical)</span>
                {splitMode === 'vertical' && <span className="text-primary font-bold">✓</span>}
              </button>

              <div className="my-1 border-t border-border" />
              <div className="px-2 py-0.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Split With New Tool
              </div>

              <button
                onClick={() => handleSplitWithNewDoc('word', '/word', 'Word Document')}
                className="w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <FileText className="w-3.5 h-3.5 text-blue-500" />
                <span>Word Document</span>
              </button>
              <button
                onClick={() => handleSplitWithNewDoc('excel', '/excel', 'Spreadsheet')}
                className="w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <Table className="w-3.5 h-3.5 text-emerald-500" />
                <span>Excel Spreadsheet</span>
              </button>
              <button
                onClick={() => handleSplitWithNewDoc('powerpoint', '/powerpoint', 'Presentation')}
                className="w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <Presentation className="w-3.5 h-3.5 text-amber-500" />
                <span>PowerPoint Slides</span>
              </button>
              <button
                onClick={() => handleSplitWithNewDoc('pdf', '/editor', 'PDF Editor')}
                className="w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <PenLine className="w-3.5 h-3.5 text-violet-500" />
                <span>PDF Document Studio</span>
              </button>
              <button
                onClick={() => handleSplitWithNewDoc('compare', '/compare', 'PDF Compare')}
                className="w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <GitCompare className="w-3.5 h-3.5 text-rose-500" />
                <span>Visual Diff Compare</span>
              </button>
              <button
                onClick={() => handleSplitWithNewDoc('forms', '/forms', 'Form Builder')}
                className="w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <CheckSquare className="w-3.5 h-3.5 text-teal-500" />
                <span>AcroForms Builder</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
