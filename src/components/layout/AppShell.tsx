'use client';

import { AppDialog } from '@/components/common/AppDialog';
import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AppHeader } from '@/components/layout/AppHeader';
import { Footer } from '@/components/layout/Footer';
import { MobileNav } from '@/components/layout/MobileNav';
import { usePdfStore } from '@/store/pdfStore';
import { UniversalDropOverlay } from '@/components/common/UniversalDropOverlay';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const pdfBytes = usePdfStore((s) => s.pdfBytes);

  // Active full-height workspace when editing a loaded document
  const isEditorWithDoc = pathname.startsWith('/editor') && !!pdfBytes;

  // Auto close mobile drawer on route change
  useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [pathname]);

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
          isEditorWithDoc ? 'h-dvh overflow-hidden' : 'pb-20 md:pb-0'
        }`}
      >
        <AppHeader onToggleMobileNav={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)} />

        <main data-route={pathname} className={`flex-1 ${isEditorWithDoc ? 'overflow-hidden flex flex-col min-h-0' : ''}`}>
          {children}
        </main>

        {!isEditorWithDoc && !['/word', '/excel', '/powerpoint', '/forms'].includes(pathname) && <Footer />}
      </div>

      {/* Mobile Bottom Navigation */}
      {!isEditorWithDoc && <MobileNav />}

      {/* Global Universal Action Drag & Drop Overlay */}
      <UniversalDropOverlay />
      <AppDialog />
    </div>
  );
}
