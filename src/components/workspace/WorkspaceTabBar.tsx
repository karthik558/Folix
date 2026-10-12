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
  RefreshCw,
  Layers,
  ScanText,
  PenTool,
  LayoutGrid,
  Settings,
  Plus,
  X,
} from 'lucide-react';
import { useWorkspaceStore, WorkspaceTab, WorkspaceDocType } from '@/store/workspaceStore';
import { useOfficeStore } from '@/store/officeStore';
import { usePdfStore } from '@/store/pdfStore';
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

export function WorkspaceTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    tabs,
    activeTabId,
    openTab,
    closeTab,
    setActiveTab,
  } = useWorkspaceStore();

  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);

  // Sync route changes to workspace tabs
  useEffect(() => {
    if (!pathname || pathname === '/') return;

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
      '/tools': { type: 'tools', title: 'All Tools' },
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
        // Any other non-home route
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
    }

    const currentTabs = useWorkspaceStore.getState().tabs;
    const existing = currentTabs.find((t) => t.path === pathname || t.type === tabType);

    openTab({
      id: existing ? existing.id : `tab_${tabType}_${pathname.replace(/[^a-zA-Z0-9]/g, '_')}`,
      title: existing && existing.isModified ? existing.title : tabTitle,
      type: tabType,
      path: pathname,
    });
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

  // Show workspace tab bar when there are open tabs and not on home or static legal pages
  const isStaticInfoRoute =
    pathname === '/' ||
    pathname.startsWith('/about') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/cookies');

  if (tabs.length === 0 || isStaticInfoRoute) {
    return null;
  }

  return (
    <div className="w-full bg-sidebar/80 border-b border-border/80 px-2 flex items-center justify-between text-xs select-none backdrop-blur-xs h-9 overflow-x-auto">
      {/* Tabs list */}
      <div className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none flex-1 min-w-0">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;

          return (
            <div
              key={tab.id}
              onClick={() => handleTabClick(tab)}
              className={cn(
                'group flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-all shrink-0 max-w-56 border',
                isActive
                  ? 'bg-card text-foreground border-border shadow-xs'
                  : 'bg-transparent text-muted-foreground border-transparent hover:bg-secondary/60 hover:text-foreground'
              )}
            >
              {getTabIcon(tab.type)}
              <span className="truncate">{tab.title}</span>

              {tab.isModified && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                  title="Unsaved changes in document"
                />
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
            title="Open New Tab"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {isAddMenuOpen && (
            <div className="absolute top-8 left-0 z-50 w-56 p-1.5 bg-card border border-border rounded-xl shadow-xl space-y-0.5 animate-in fade-in zoom-in-95 duration-150 max-h-96 overflow-y-auto">
              <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Document Suites
              </div>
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
              <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                PDF Tools & Hubs
              </div>
              <button
                onClick={() => handleNewDoc('convert', '/convert', 'Convert PDF')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
              >
                <RefreshCw className="w-4 h-4 text-cyan-500" />
                <span>Convert PDF</span>
              </button>
              <button
                onClick={() => handleNewDoc('organize', '/organize', 'Organize Pages')}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-secondary transition-colors cursor-pointer text-foreground"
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
