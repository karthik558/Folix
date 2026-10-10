'use client';

import React from 'react';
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
  ShieldCheck,
  Highlighter,
  Settings,
  HelpCircle,
  FileText,
  Lock,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function AppSidebar() {
  const pathname = usePathname();

  const mainNav = [
    { name: 'Home', href: '/', icon: House },
    { name: 'All Tools', href: '/tools', icon: LayoutGrid },
    { name: 'Recent Files', href: '/#recent-files', icon: Clock },
    { name: 'Starred', href: '/#recent-files', icon: Star },
  ];

  const toolShortcuts = [
    { name: 'Edit PDF', href: '/editor', icon: PenLine },
    { name: 'Combine Files', href: '/tools/merge-pdf', icon: Files },
    { name: 'Organize Pages', href: '/organize', icon: Layers },
    { name: 'Split PDF', href: '/tools/split-pdf', icon: Scissors },
    { name: 'Convert PDF', href: '/convert', icon: Repeat },
    { name: 'Compress PDF', href: '/tools/compress-pdf', icon: Minimize2 },
    { name: 'OCR', href: '/ocr', icon: ScanText },
    { name: 'Sign & Fill', href: '/sign', icon: PenTool },
    { name: 'Protect PDF', href: '/tools/protect-pdf', icon: Lock },
  ];

  return (
    <aside className="w-56 flex-shrink-0 border-r border-border bg-sidebar flex flex-col h-screen sticky top-0 select-none z-30 transition-colors">
      {/* Brand Header: "Open PDF" - No Pro Badge */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-border">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-7 h-7 rounded-md bg-[#C56848] flex items-center justify-center text-white shadow-xs transition-transform group-hover:scale-105">
            <FileText className="w-4 h-4 stroke-[2]" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-foreground">
            Open PDF
          </span>
        </Link>
      </div>

      {/* Navigation Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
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
                    ? 'bg-[#F5E6DE] text-[#C56848] font-semibold dark:bg-[#3E2B25] dark:text-[#E88C6E]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70 font-normal'
                )}
              >
                <Icon className={cn('w-4 h-4', isActive ? 'text-[#C56848] dark:text-[#E88C6E]' : 'text-muted-foreground')} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        {/* Tools Section */}
        <div className="space-y-0.5">
          <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-1">
            Tools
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
                    ? 'bg-[#F5E6DE] text-[#C56848] font-semibold dark:bg-[#3E2B25] dark:text-[#E88C6E]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70 font-normal'
                )}
              >
                <Icon className={cn('w-4 h-4', isActive ? 'text-[#C56848] dark:text-[#E88C6E]' : 'text-muted-foreground')} />
                <span className="truncate">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bottom Footer Section: Privacy and Settings */}
      <div className="p-3 border-t border-border space-y-2">
        <div className="px-2 py-1.5 rounded-md bg-secondary/50 border border-border/60 text-xs text-muted-foreground flex items-center justify-between">
          <span className="text-[11px] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#34765A]" />
            <span>Local & Private</span>
          </span>
          <span className="text-[10px] font-mono text-muted-foreground/80">In-Browser</span>
        </div>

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
