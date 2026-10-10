'use client';

import React from 'react';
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
    <aside className="w-56 shrink-0 border-r border-border bg-sidebar flex flex-col h-screen sticky top-0 select-none z-30 transition-colors">
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-border">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-7 h-7 rounded-lg overflow-hidden flex items-center justify-center transition-transform group-hover:scale-105 shadow-xs">
            <Image
              src="/icon.png"
              alt="Folix logo"
              width={28}
              height={28}
              className="w-full h-full object-contain"
              priority
            />
          </div>
          <span className="font-semibold text-sm tracking-tight text-foreground">
            Folix
          </span>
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
