'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  House,
  LayoutGrid,
  Clock,
  Star,
  PenLine,
  Repeat,
  Layers,
  Files,
  Scissors,
  Minimize2,
  ScanText,
  PenTool,
  Settings,
  FileText,
  Lock,
  Presentation,
  Table,
  PanelLeftClose,
  X,
  FolderArchive,
  GitCompare,
  CheckSquare,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AppSidebarProps {
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

export function AppSidebar({ isMobile = false, onCloseMobile }: AppSidebarProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedCollapsed = localStorage.getItem('folix_sidebar_collapsed');
      if (savedCollapsed === 'true' && !isMobile) {
        setIsCollapsed(true);
      }
    } catch (e) {}

    const syncTheme = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'));
    };
    syncTheme();

    window.addEventListener('folix-theme-change', syncTheme);
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      window.removeEventListener('folix-theme-change', syncTheme);
      observer.disconnect();
    };
  }, [isMobile]);

  const toggleCollapse = () => {
    if (isMobile) return;
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('folix_sidebar_collapsed', String(next));
      } catch (e) {}
      return next;
    });
  };

  const handleLinkClick = () => {
    if (isMobile && onCloseMobile) {
      onCloseMobile();
    }
  };

  const mainNav = [
    { name: 'Home', href: '/', icon: House },
    { name: 'All Tools', href: '/tools', icon: LayoutGrid },
    { name: 'Recent Files', href: '/#recent-files', icon: Clock },
    { name: 'Starred', href: '/#starred', icon: Star },
  ];

  const toolsNav = [
    { name: 'Edit PDF', href: '/editor', icon: PenLine },
    { name: 'Batch Processing', href: '/batch', icon: FolderArchive },
    { name: 'Compare PDF', href: '/compare', icon: GitCompare },
    { name: 'AcroForms', href: '/forms', icon: CheckSquare },
    { name: 'Organize Pages', href: '/organize', icon: Layers },
    { name: 'Merge & Combine', href: '/tools/merge-pdf', icon: Files },
    { name: 'Split PDF', href: '/tools/split-pdf', icon: Scissors },
    { name: 'Convert PDF', href: '/convert', icon: Repeat },
    { name: 'Compress PDF', href: '/tools/compress-pdf', icon: Minimize2 },
    { name: 'OCR (Scan & OCR)', href: '/ocr', icon: ScanText },
    { name: 'Sign & Fill', href: '/sign', icon: PenTool },
    { name: 'Protect PDF', href: '/tools/protect-pdf', icon: Lock },
  ];

  const officeApps = [
    { name: 'Word / Docs', href: '/word', icon: FileText, badge: 'DOCX' },
    { name: 'PowerPoint / Slides', href: '/powerpoint', icon: Presentation, badge: 'PPTX' },
    { name: 'Excel / Sheets', href: '/excel', icon: Table, badge: 'XLSX' },
  ];

  const effectiveCollapsed = isMobile ? false : isCollapsed;

  return (
    <aside
      className={cn(
        'shrink-0 flex flex-col select-none z-30 transition-all duration-300 ease-in-out',
        isMobile
          ? 'w-full h-full bg-sidebar border-none'
          : cn(
              'border-r border-border bg-sidebar h-screen sticky top-0',
              effectiveCollapsed ? 'w-16' : 'w-56'
            )
      )}
    >
      {/* Brand Header */}
      <div className="h-14 px-3 flex items-center justify-between border-b border-border">
        {isMobile ? (
          <>
            <Link
              href="/"
              onClick={handleLinkClick}
              className="flex items-center group transition-opacity hover:opacity-90 pl-1"
            >
              {mounted ? (
                <Image
                  src={isDarkMode ? '/folix-logo-dark.png' : '/folix-logo-light.png'}
                  alt="Folix"
                  width={105}
                  height={32}
                  className="h-7 w-auto object-contain"
                  priority
                />
              ) : (
                <Image
                  src="/folix-logo-light.png"
                  alt="Folix"
                  width={105}
                  height={32}
                  className="folix-logo-light h-7 w-auto object-contain"
                  priority
                />
              )}
            </Link>

            <button
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </>
        ) : !effectiveCollapsed ? (
          <>
            <Link href="/" className="flex items-center group transition-opacity hover:opacity-90 pl-1">
              {mounted ? (
                <Image
                  src={isDarkMode ? '/folix-logo-dark.png' : '/folix-logo-light.png'}
                  alt="Folix"
                  width={105}
                  height={32}
                  className="h-7 w-auto object-contain"
                  priority
                />
              ) : (
                <>
                  <Image
                    src="/folix-logo-light.png"
                    alt="Folix"
                    width={105}
                    height={32}
                    className="folix-logo-light h-7 w-auto object-contain"
                    priority
                  />
                  <Image
                    src="/folix-logo-dark.png"
                    alt="Folix"
                    width={105}
                    height={32}
                    className="folix-logo-dark h-7 w-auto object-contain"
                    priority
                  />
                </>
              )}
            </Link>

            {/* Hide sidebar text / Collapse button */}
            <button
              onClick={toggleCollapse}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors cursor-pointer"
              title="Hide sidebar text (Collapse)"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </>
        ) : (
          /* Collapsed State: Only show Folix icon without any hover icon overlay, clicking expands */
          <div className="w-full flex items-center justify-center">
            <button
              onClick={toggleCollapse}
              className="p-1.5 rounded-lg hover:bg-secondary/80 active:scale-95 transition-all cursor-pointer flex items-center justify-center"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <Image
                src="/safari-icon.png"
                alt="Folix"
                width={28}
                height={28}
                className="w-7 h-7 rounded-md object-contain transition-transform hover:scale-105"
                priority
              />
            </button>
          </div>
        )}
      </div>

      {/* Navigation Scrollable Body */}
      <div className={cn('flex-1 overflow-y-auto py-3 space-y-4', effectiveCollapsed ? 'px-2' : 'px-2.5')}>
        {/* Main Nav Section */}
        <div className="space-y-1">
          {mainNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href;

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => {
                  handleLinkClick();
                  if (item.name === 'Starred') {
                    window.location.hash = '#starred';
                  } else if (item.name === 'Recent Files') {
                    window.location.hash = '#recent-files';
                  }
                }}
                title={effectiveCollapsed ? item.name : undefined}
                className={cn(
                  'rounded-lg text-[13px] font-medium transition-all flex items-center',
                  effectiveCollapsed ? 'justify-center w-10 h-9 mx-auto' : 'gap-2.5 px-2.5 py-1.5',
                  isActive
                    ? 'bg-primary hover:bg-primary-hover text-primary-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                )}
              >
                <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-primary-foreground' : 'text-muted-foreground')} />
                {!effectiveCollapsed && <span className="truncate">{item.name}</span>}
              </Link>
            );
          })}
        </div>

        {/* Tools Section */}
        <div className="space-y-1">
          {!effectiveCollapsed ? (
            <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70 mb-1.5">
              PDF TOOLS
            </div>
          ) : (
            <div className="w-6 h-px bg-border/60 mx-auto my-2" />
          )}

          {toolsNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href === '/convert' && pathname.startsWith('/convert'));

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={handleLinkClick}
                title={effectiveCollapsed ? item.name : undefined}
                className={cn(
                  'rounded-lg text-[13px] font-medium transition-all flex items-center',
                  effectiveCollapsed ? 'justify-center w-10 h-9 mx-auto' : 'gap-2.5 px-2.5 py-1.5',
                  isActive
                    ? 'bg-primary hover:bg-primary-hover text-primary-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                )}
              >
                <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-primary-foreground' : 'text-muted-foreground')} />
                {!effectiveCollapsed && <span className="truncate">{item.name}</span>}
              </Link>
            );
          })}
        </div>

        {/* Office Suite Section */}
        <div className="space-y-1">
          {!effectiveCollapsed ? (
            <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70 mb-1.5">
              OFFICE SUITE
            </div>
          ) : (
            <div className="w-6 h-px bg-border/60 mx-auto my-2" />
          )}

          {officeApps.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(item.href);

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={handleLinkClick}
                title={effectiveCollapsed ? item.name : undefined}
                className={cn(
                  'rounded-lg text-[13px] font-medium transition-all flex items-center',
                  effectiveCollapsed
                    ? 'justify-center w-10 h-9 mx-auto'
                    : 'justify-between px-2.5 py-1.5',
                  isActive
                    ? 'bg-primary hover:bg-primary-hover text-primary-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                )}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-primary-foreground' : 'text-muted-foreground')} />
                  {!effectiveCollapsed && <span className="truncate">{item.name}</span>}
                </div>
                {!effectiveCollapsed && (
                  <span
                    className={cn(
                      'text-[10px] px-1.5 py-0.5 rounded font-mono font-medium',
                      isActive
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-secondary/80 text-muted-foreground border border-border/50'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bottom Footer Section: Settings */}
      <div className={cn('border-t border-border bg-sidebar/80', effectiveCollapsed ? 'p-2 flex justify-center' : 'p-2.5')}>
        <Link
          href="/settings"
          onClick={handleLinkClick}
          title={effectiveCollapsed ? 'Settings' : undefined}
          className={cn(
            'flex items-center rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors',
            effectiveCollapsed ? 'w-10 h-9 justify-center' : 'gap-2 px-2.5 py-1.5'
          )}
        >
          <Settings className="w-3.5 h-3.5 shrink-0" />
          {!effectiveCollapsed && <span>Settings</span>}
        </Link>
      </div>
    </aside>
  );
}
