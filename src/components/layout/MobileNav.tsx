'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, LayoutGrid, Clock, Settings, FileEdit } from 'lucide-react';
import { cn } from '@/lib/utils';

export function MobileNav() {
  const pathname = usePathname();

  const navItems = [
    { name: 'Home', href: '/', icon: House },
    { name: 'Tools', href: '/tools', icon: LayoutGrid },
    { name: 'Editor', href: '/editor', icon: FileEdit },
    { name: 'Files', href: '/#recent-files', icon: Clock },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 h-14 border-t border-border bg-card flex items-center justify-around px-2 z-40 shadow-md">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === '/'
            ? pathname === '/'
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.name}
            href={item.href}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 py-1 px-3 rounded-md text-[11px] transition-colors',
              isActive
                ? 'text-[#C56848] font-semibold'
                : 'text-muted-foreground hover:text-foreground font-normal'
            )}
          >
            <Icon className={cn('w-4 h-4', isActive ? 'text-[#C56848]' : 'text-muted-foreground')} />
            <span>{item.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}
