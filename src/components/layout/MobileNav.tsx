'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, LayoutGrid, FileEdit, Clock, Settings } from 'lucide-react';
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
    <div className="md:hidden fixed bottom-3 left-3 right-3 z-40 max-w-md mx-auto pointer-events-none">
      <nav
        aria-label="Mobile Navigation"
        className="pointer-events-auto w-full h-14 bg-card/90 dark:bg-card/85 backdrop-blur-xl border border-border/80 rounded-2xl shadow-xl flex items-center justify-around px-2 transition-all"
      >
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
              aria-label={item.name}
              title={item.name}
              className={cn(
                'relative flex flex-col items-center justify-center w-11 h-11 rounded-xl transition-all duration-200 active:scale-90',
                isActive
                  ? 'bg-primary/12 text-primary shadow-2xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              )}
            >
              <Icon
                className={cn(
                  'w-5 h-5 transition-transform duration-200',
                  isActive ? 'scale-105 text-primary stroke-[2.2]' : 'stroke-[1.75]'
                )}
              />
              {/* Native mobile app active indicator dot */}
              {isActive && (
                <span className="w-1 h-1 rounded-full bg-primary mt-0.5 animate-in fade-in zoom-in-75 duration-200" />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
