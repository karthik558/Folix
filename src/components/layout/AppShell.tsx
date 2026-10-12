'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AppHeader } from '@/components/layout/AppHeader';
import { Footer } from '@/components/layout/Footer';
import { MobileNav } from '@/components/layout/MobileNav';

import { usePdfStore } from '@/store/pdfStore';
import { WorkspaceTabBar } from '@/components/workspace/WorkspaceTabBar';
import { useWorkspaceStore, WorkspaceDocType } from '@/store/workspaceStore';
import {
  X,
  ArrowLeftRight,
  ChevronDown,
  FileText,
  Table,
  Presentation,
  PenLine,
  GitCompare,
  CheckSquare,
  FolderArchive,
  GripVertical,
} from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isEmbedded, setIsEmbedded] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.search.includes('embedded=true') || window.self !== window.top;
  });
  const [isSplitSwitcherOpen, setIsSplitSwitcherOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const pdfBytes = usePdfStore((s) => s.pdfBytes);
  const {
    splitMode,
    splitTabId,
    splitRatio,
    setSplitRatio,
    tabs,
    setSplitMode,
    openSplitWithDoc,
    setSplitTabId,
    swapSplitTabs,
  } = useWorkspaceStore();

  // Detect if running inside split iframe or embedded view
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const hasEmbeddedQuery = urlParams.get('embedded') === 'true';
    const inIframe = window.self !== window.top;
    setIsEmbedded(hasEmbeddedQuery || inIframe);
  }, []);

  // Handle draggable resize divider
  const handleDividerMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const newRatio = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(newRatio);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, setSplitRatio]);

  const splitTab = splitMode !== 'none' && splitTabId ? tabs.find((t) => t.id === splitTabId) : null;

  // Active full-height workspace when editing a loaded document or in split screen
  const isEditorWithDoc = (pathname.startsWith('/editor') && !!pdfBytes) || splitMode !== 'none';

  // Auto close mobile drawer on route change
  useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [pathname]);

  // If rendered in iframe or embedded mode, omit outer app shell chrome
  if (isEmbedded) {
    return (
      <div className="w-full h-screen overflow-hidden flex flex-col bg-background">
        {children}
      </div>
    );
  }

  const handleSwapPanes = () => {
    if (!splitTab) return;
    const targetPath = splitTab.path;
    swapSplitTabs();
    router.push(targetPath);
  };

  const getDocIcon = (type: WorkspaceDocType) => {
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

  const iframeSrc = splitTab
    ? splitTab.path.includes('?')
      ? `${splitTab.path}&embedded=true`
      : `${splitTab.path}?embedded=true`
    : '';

  return (
    <div className="flex min-h-screen bg-background">
      {/* Persistent Left Sidebar on Desktop */}
      <div className="hidden md:block">
        <AppSidebar />
      </div>

      {/* Mobile Drawer Overlay */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs md:hidden flex animate-in fade-in duration-200"
          onClick={() => setIsMobileSidebarOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-sidebar border-r border-border shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <AppSidebar isMobile onCloseMobile={() => setIsMobileSidebarOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 ${
          isEditorWithDoc ? 'h-screen overflow-hidden' : 'pb-16 md:pb-0'
        }`}
      >
        <AppHeader onToggleMobileNav={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)} />
        <WorkspaceTabBar />

        {splitTab && splitMode === 'vertical' ? (
          <div
            ref={containerRef}
            className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0 divide-y md:divide-y-0 divide-border relative select-text"
          >
            {/* Primary Left Pane */}
            <div
              className="min-w-0 overflow-y-auto flex flex-col h-full"
              style={{ width: `${splitRatio}%` }}
            >
              {children}
            </div>

            {/* Draggable Divider Handle */}
            <div
              onMouseDown={handleDividerMouseDown}
              className={`hidden md:flex w-2.5 bg-border/60 hover:bg-primary/50 cursor-col-resize items-center justify-center transition-colors group relative shrink-0 z-30 select-none ${
                isDragging ? 'bg-primary/80 ring-2 ring-primary/40' : ''
              }`}
              title="Drag to resize split panes"
            >
              <GripVertical className="w-3 h-3 text-muted-foreground/60 group-hover:text-foreground transition-colors" />
            </div>

            {/* Secondary Split Right Pane */}
            <div
              className="min-w-0 overflow-hidden flex flex-col bg-background h-full"
              style={{ width: `${100 - splitRatio}%` }}
            >
              {/* Secondary Split Pane Control Bar */}
              <div className="px-3 py-1.5 bg-sidebar/95 border-b border-border flex items-center justify-between text-xs select-none backdrop-blur-xs">
                <div className="flex items-center gap-2 relative">
                  <div className="flex items-center gap-1.5">
                    {getDocIcon(splitTab.type)}
                    <span className="font-semibold text-foreground text-xs truncate max-w-40">
                      {splitTab.title}
                    </span>
                    <span className="text-[10px] uppercase font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20 hidden sm:inline">
                      Right Pane
                    </span>
                  </div>

                  {/* Switch Split Tool Dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setIsSplitSwitcherOpen(!isSplitSwitcherOpen)}
                      className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer flex items-center gap-0.5 text-[11px]"
                      title="Switch document in right pane"
                    >
                      <span>Switch</span>
                      <ChevronDown className="w-3 h-3" />
                    </button>

                    {isSplitSwitcherOpen && (
                      <div className="absolute top-7 left-0 z-50 w-52 p-1.5 bg-card border border-border rounded-xl shadow-xl space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
                        <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          Open In Split Pane
                        </div>
                        <button
                          onClick={() => {
                            setIsSplitSwitcherOpen(false);
                            openSplitWithDoc({ id: `tab_word_${Date.now()}`, title: 'Word Document', type: 'word', path: '/word' });
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs hover:bg-secondary text-left cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-blue-500" />
                          <span>Word Document</span>
                        </button>
                        <button
                          onClick={() => {
                            setIsSplitSwitcherOpen(false);
                            openSplitWithDoc({ id: `tab_excel_${Date.now()}`, title: 'Spreadsheet', type: 'excel', path: '/excel' });
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs hover:bg-secondary text-left cursor-pointer"
                        >
                          <Table className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Excel Spreadsheet</span>
                        </button>
                        <button
                          onClick={() => {
                            setIsSplitSwitcherOpen(false);
                            openSplitWithDoc({ id: `tab_powerpoint_${Date.now()}`, title: 'Presentation', type: 'powerpoint', path: '/powerpoint' });
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs hover:bg-secondary text-left cursor-pointer"
                        >
                          <Presentation className="w-3.5 h-3.5 text-amber-500" />
                          <span>PowerPoint Slides</span>
                        </button>
                        <button
                          onClick={() => {
                            setIsSplitSwitcherOpen(false);
                            openSplitWithDoc({ id: `tab_pdf_${Date.now()}`, title: 'PDF Editor', type: 'pdf', path: '/editor' });
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs hover:bg-secondary text-left cursor-pointer"
                        >
                          <PenLine className="w-3.5 h-3.5 text-violet-500" />
                          <span>PDF Document Studio</span>
                        </button>
                        <button
                          onClick={() => {
                            setIsSplitSwitcherOpen(false);
                            openSplitWithDoc({ id: `tab_compare_${Date.now()}`, title: 'PDF Compare', type: 'compare', path: '/compare' });
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs hover:bg-secondary text-left cursor-pointer"
                        >
                          <GitCompare className="w-3.5 h-3.5 text-rose-500" />
                          <span>Visual Diff Compare</span>
                        </button>
                        <button
                          onClick={() => {
                            setIsSplitSwitcherOpen(false);
                            openSplitWithDoc({ id: `tab_forms_${Date.now()}`, title: 'Form Builder', type: 'forms', path: '/forms' });
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs hover:bg-secondary text-left cursor-pointer"
                        >
                          <CheckSquare className="w-3.5 h-3.5 text-teal-500" />
                          <span>AcroForms Builder</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Preset Ratio Controls */}
                  <div className="hidden lg:flex items-center border border-border/80 rounded bg-secondary/50 p-0.5 text-[10px]">
                    <button
                      onClick={() => setSplitRatio(50)}
                      className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                        splitRatio === 50 ? 'bg-card font-bold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
                      }`}
                      title="50% / 50% split"
                    >
                      50:50
                    </button>
                    <button
                      onClick={() => setSplitRatio(60)}
                      className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                        splitRatio === 60 ? 'bg-card font-bold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
                      }`}
                      title="60% left / 40% right split"
                    >
                      60:40
                    </button>
                    <button
                      onClick={() => setSplitRatio(40)}
                      className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                        splitRatio === 40 ? 'bg-card font-bold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
                      }`}
                      title="40% left / 60% right split"
                    >
                      40:60
                    </button>
                  </div>

                  <button
                    onClick={handleSwapPanes}
                    className="p-1 hover:bg-secondary rounded text-muted-foreground hover:text-foreground cursor-pointer transition-colors flex items-center gap-1 text-[11px]"
                    title="Swap Left and Right Panes"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Swap</span>
                  </button>

                  <button
                    onClick={() => setSplitMode('none')}
                    className="p-1 hover:bg-destructive/10 hover:text-destructive rounded text-muted-foreground cursor-pointer transition-colors"
                    title="Close Split View"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Clean Document Iframe in Embedded Mode */}
              <iframe
                key={iframeSrc}
                src={iframeSrc}
                className="w-full flex-1 border-0 bg-background"
                title={splitTab.title}
              />
            </div>
          </div>
        ) : (
          <main className={`flex-1 ${isEditorWithDoc ? 'overflow-hidden flex flex-col min-h-0' : ''}`}>
            {children}
          </main>
        )}

        {!isEditorWithDoc && <Footer />}
      </div>

      {/* Mobile Bottom Navigation */}
      {!isEditorWithDoc && <MobileNav />}
    </div>
  );
}
