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
  PanelLeftOpen,
  Users,
  Cloud,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function AppSidebar() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedCollapsed = localStorage.getItem('folix_sidebar_collapsed');
      if (savedCollapsed === 'true') {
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
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('folix_sidebar_collapsed', String(next));
      } catch (e) {}
      return next;
    });
  };

  const mainNav = [
    { name: 'Home', href: '/', icon: House },
    { name: 'All Tools', href: '/tools', icon: LayoutGrid },
    { name: 'Recent Files', href: '/#recent-files', icon: Clock },
    { name: 'Starred', href: '/#starred', icon: Star },
    { name: 'Shared', href: '/#shared', icon: Users },
    { name: 'Cloud Drive', href: '/#cloud', icon: Cloud },
  ];

  const toolsNav = [
    { name: 'Edit PDF', href: '/editor', icon: PenLine },
    { name: 'Organize Pages', href: '/organize', icon: Layers },
    { name: 'Merge PDF', href: '/tools/merge-pdf', icon: Files },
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

  return (
    <aside
      className={cn(
        'shrink-0 border-r border-border bg-sidebar flex flex-col h-screen sticky top-0 select-none z-30 transition-all duration-300 ease-in-out',
        isCollapsed ? 'w-16' : 'w-56'
      )}
    >
      {/* Brand Header */}
      <div className="h-14 px-3 flex items-center justify-between border-b border-border">
        {!isCollapsed ? (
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
          /* Collapsed State: Only show Folix icon, clicking expands */
          <div className="w-full flex items-center justify-center">
            <button
              onClick={toggleCollapse}
              className="relative group p-1.5 rounded-lg hover:bg-secondary transition-all cursor-pointer flex items-center justify-center"
              title="Expand sidebar (Show text)"
              aria-label="Expand sidebar"
            >
              <Image
                src="/safari-icon.png"
                alt="Folix"
                width={28}
                height={28}
                className="w-7 h-7 rounded-md object-contain transition-transform group-hover:scale-95"
                priority
              />
              <div className="absolute inset-0 bg-primary/10 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <PanelLeftOpen className="w-4 h-4 text-primary" />
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Navigation Scrollable Body */}
      <div className={cn('flex-1 overflow-y-auto py-3 space-y-4', isCollapsed ? 'px-2' : 'px-2.5')}>
        {/* Main Nav Section */}
        <div className="space-y-1">
          {mainNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href ||
                  (item.href !== '/#recent-files' && item.href !== '/#starred' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                href={item.href}
                title={isCollapsed ? item.name : undefined}
                className={cn(
                  'rounded-lg text-[13px] font-medium transition-all flex items-center',
                  isCollapsed ? 'justify-center w-10 h-9 mx-auto' : 'gap-2.5 px-2.5 py-1.5',
                  isActive
                    ? 'bg-[#FFF0EB] dark:bg-[#2B1612] text-foreground dark:text-white border border-[#FF5A36]/30 font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                )}
              >
                <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#FF5A36]' : 'text-muted-foreground')} />
                {!isCollapsed && <span className="truncate">{item.name}</span>}
              </Link>
            );
          })}
        </div>

        {/* Tools Section */}
        <div className="space-y-1">
          {!isCollapsed ? (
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
              (item.href !== '/tools' && item.href !== '/editor' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                href={item.href}
                title={isCollapsed ? item.name : undefined}
                className={cn(
                  'rounded-lg text-[13px] font-medium transition-all flex items-center',
                  isCollapsed ? 'justify-center w-10 h-9 mx-auto' : 'gap-2.5 px-2.5 py-1.5',
                  isActive
                    ? 'bg-[#FFF0EB] dark:bg-[#2B1612] text-foreground dark:text-white border border-[#FF5A36]/30 font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                )}
              >
                <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#FF5A36]' : 'text-muted-foreground')} />
                {!isCollapsed && <span className="truncate">{item.name}</span>}
              </Link>
            );
          })}
        </div>

        {/* Office Suite Section */}
        <div className="space-y-1">
          {!isCollapsed ? (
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
                title={isCollapsed ? item.name : undefined}
                className={cn(
                  'rounded-lg text-[13px] font-medium transition-all flex items-center',
                  isCollapsed
                    ? 'justify-center w-10 h-9 mx-auto'
                    : 'justify-between px-2.5 py-1.5',
                  isActive
                    ? 'bg-[#FFF0EB] dark:bg-[#2B1612] text-foreground dark:text-white border border-[#FF5A36]/30 font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                )}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')} />
                  {!isCollapsed && <span className="truncate">{item.name}</span>}
                </div>
                {!isCollapsed && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary/80 text-muted-foreground font-mono font-medium border border-border/50">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bottom Footer Section: Settings */}
      <div className={cn('border-t border-border bg-sidebar/80', isCollapsed ? 'p-2 flex justify-center' : 'p-2.5')}>
        <Link
          href="/settings"
          title={isCollapsed ? 'Settings' : undefined}
          className={cn(
            'flex items-center rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors',
            isCollapsed ? 'w-10 h-9 justify-center' : 'gap-2 px-2.5 py-1.5'
          )}
        >
          <Settings className="w-3.5 h-3.5 shrink-0" />
          {!isCollapsed && <span>Settings</span>}
        </Link>
      </div>
    </aside>
  );
}
