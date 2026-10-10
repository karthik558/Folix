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
  HelpCircle,
  FileText,
  Lock,
  Presentation,
  Table,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function AppSidebar() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    setMounted(true);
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

  const mainNav = [
    { name: 'Home', href: '/', icon: House },
    { name: 'All Tools', href: '/tools', icon: LayoutGrid },
    { name: 'Recent Files', href: '/#recent-files', icon: Clock },
  ];

  const officeApps = [
    { name: 'Word / Docs', href: '/word', icon: FileText, badge: 'DOCX' },
    { name: 'PowerPoint / Slides', href: '/powerpoint', icon: Presentation, badge: 'PPTX' },
    { name: 'Excel / Sheets', href: '/excel', icon: Table, badge: 'XLSX' },
    { name: 'PDF Studio', href: '/editor', icon: PenLine, badge: 'PDF' },
  ];

  const toolShortcuts = [
    { name: 'Convert All Formats', href: '/convert', icon: Repeat },
    { name: 'OCR & Image Scanner', href: '/ocr', icon: ScanText },
    { name: 'Combine Files', href: '/tools/merge-pdf', icon: Files },
    { name: 'Organize Pages', href: '/organize', icon: Layers },
    { name: 'Sign & Fill', href: '/sign', icon: PenTool },
    { name: 'Compress PDF', href: '/tools/compress-pdf', icon: Minimize2 },
    { name: 'Protect & Lock', href: '/tools/protect-pdf', icon: Lock },
  ];

  return (
    <aside className="w-56 shrink-0 border-r border-border bg-sidebar flex flex-col h-screen sticky top-0 select-none z-30 transition-colors">
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-border">
        <Link href="/" className="flex items-center group transition-opacity hover:opacity-90">
          {mounted ? (
            <Image
              src={isDarkMode ? '/folix-logo-dark.png' : '/folix-logo-light.png'}
              alt="Folix"
              width={120}
              height={36}
              className="h-8 w-auto object-contain"
              priority
            />
          ) : (
            <>
              <Image
                src="/folix-logo-light.png"
                alt="Folix"
                width={120}
                height={36}
                className="folix-logo-light h-8 w-auto object-contain"
                priority
              />
              <Image
                src="/folix-logo-dark.png"
                alt="Folix"
                width={120}
                height={36}
                className="folix-logo-dark h-8 w-auto object-contain"
                priority
              />
            </>
          )}
        </Link>
      </div>

      {/* Navigation Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {/* Main Nav Section */}
        <div className="space-y-0.5">
          {mainNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || (item.href !== '/#recent-files' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] transition-colors',
                  isActive
                    ? 'bg-accent text-primary font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70 font-normal'
                )}
              >
                <Icon className={cn('w-4 h-4', isActive ? 'text-primary' : 'text-muted-foreground')} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        {/* Office Suite Apps Section */}
        <div className="space-y-0.5">
          <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-1">
            Office Suite
          </div>
          {officeApps.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center justify-between px-2.5 py-1.5 rounded-md text-[13px] transition-colors',
                  isActive
                    ? 'bg-accent text-primary font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70 font-normal'
                )}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')} />
                  <span className="truncate">{item.name}</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary/80 text-muted-foreground font-mono font-medium border border-border/50">
                  {item.badge}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Tools Section */}
        <div className="space-y-0.5">
          <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-1">
            Tools & Conversion
          </div>
          {toolShortcuts.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== '/tools' && item.href !== '/editor' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] transition-colors',
                  isActive
                    ? 'bg-accent text-primary font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70 font-normal'
                )}
              >
                <Icon className={cn('w-4 h-4', isActive ? 'text-primary' : 'text-muted-foreground')} />
                <span className="truncate">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bottom Footer Section: Settings and Help */}
      <div className="p-3 border-t border-border">
        <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
          <Link
            href="/settings"
            className="flex items-center gap-1.5 hover:text-foreground p-1 rounded transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </Link>
          <Link
            href="/about"
            className="flex items-center gap-1.5 hover:text-foreground p-1 rounded transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Help</span>
          </Link>
        </div>
      </div>
    </aside>
  );
}
