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
  MoreHorizontal,
  Settings,
  HelpCircle,
  FileText,
  HardDrive,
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
    { name: 'Convert PDF', href: '/convert', icon: Repeat },
    { name: 'Organize Pages', href: '/organize', icon: Layers },
    { name: 'Merge PDF', href: '/tools/merge-pdf', icon: Files },
    { name: 'Split PDF', href: '/tools/split-pdf', icon: Scissors },
    { name: 'Compress PDF', href: '/tools/compress-pdf', icon: Minimize2 },
    { name: 'OCR (Scan & OCR)', href: '/ocr', icon: ScanText },
    { name: 'Sign & Fill', href: '/sign', icon: PenTool },
    { name: 'Protect PDF', href: '/tools/protect-pdf', icon: ShieldCheck },
    { name: 'Annotate', href: '/editor', icon: Highlighter },
    { name: 'More Tools', href: '/tools', icon: MoreHorizontal },
  ];

  return (
    <aside className="w-60 flex-shrink-0 border-r border-border bg-[var(--sidebar)] flex flex-col h-screen sticky top-0 select-none z-30 transition-colors">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-border/80">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-[#7C6CFF] flex items-center justify-center text-white shadow-sm transition-transform group-hover:scale-105">
            <FileText className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-base tracking-tight text-foreground">
              OpenPDF Studio
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#7C6CFF]/15 text-[#7C6CFF] border border-[#7C6CFF]/30">
              PRO
            </span>
          </div>
        </Link>
      </div>

      {/* Navigation Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Main Nav Section */}
        <div className="space-y-1">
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
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors',
                  isActive
                    ? 'bg-[#7C6CFF] text-white font-semibold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
                )}
              >
                <Icon className={cn('w-4 h-4', isActive ? 'text-white' : 'text-muted-foreground')} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        {/* Tools Section */}
        <div className="space-y-1">
          <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-1.5">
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
                  'flex items-center gap-3 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors',
                  isActive
                    ? 'bg-[#7C6CFF]/15 text-[#7C6CFF] dark:text-[#8D7EFF] font-semibold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
                )}
              >
                <Icon className={cn('w-4 h-4', isActive ? 'text-[#7C6CFF] dark:text-[#8D7EFF]' : 'text-muted-foreground')} />
                <span className="truncate">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bottom Storage & Settings Section */}
      <div className="p-3 border-t border-border/80 space-y-2">
        <div className="p-3 rounded-lg bg-muted/60 border border-border/60 text-xs space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground font-medium">
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-[#7C6CFF]" />
              <span>Local Privacy Mode</span>
            </span>
            <span className="text-emerald-500 font-semibold">100%</span>
          </div>
          <div className="w-full h-1 bg-border rounded-full overflow-hidden">
            <div className="h-full bg-[#7C6CFF] rounded-full w-full" />
          </div>
          <div className="text-[10px] text-muted-foreground leading-tight">
            In-memory browser execution
          </div>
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
