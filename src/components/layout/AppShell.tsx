'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AppHeader } from '@/components/layout/AppHeader';
import { Footer } from '@/components/layout/Footer';
import { MobileNav } from '@/components/layout/MobileNav';

import { usePdfStore } from '@/store/pdfStore';
import { WorkspaceTabBar } from '@/components/workspace/WorkspaceTabBar';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { X } from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const pdfBytes = usePdfStore((s) => s.pdfBytes);
  const { splitMode, splitTabId, tabs, setSplitMode } = useWorkspaceStore();

  const splitTab = splitMode !== 'none' && splitTabId ? tabs.find((t) => t.id === splitTabId) : null;

  // Active full-height workspace when editing a loaded document or in split screen
  const isEditorWithDoc = (pathname.startsWith('/editor') && !!pdfBytes) || splitMode !== 'none';

  // Auto close mobile drawer on route change
  React.useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [pathname]);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Persistent Left Sidebar on Desktop - Uniform across all pages */}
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
          <div className="flex-1 flex flex-col sm:flex-row overflow-hidden min-h-0">
            {/* Primary Pane */}
            <div className="flex-1 min-w-0 border-r border-border overflow-y-auto flex flex-col">
              {children}
            </div>

            {/* Secondary Split Pane */}
            <div className="flex-1 min-w-0 overflow-hidden flex flex-col bg-background">
              <div className="px-3 py-1.5 bg-sidebar border-b border-border flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground text-[11px] truncate">
                  Split Screen: {splitTab.title}
                </span>
                <button
                  onClick={() => setSplitMode('none')}
                  className="p-1 hover:bg-secondary rounded text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                  title="Close Split View"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <iframe
                src={splitTab.path}
                className="w-full flex-1 border-0"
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
