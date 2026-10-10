'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Sun,
  Moon,
  Menu,
  FilePlus,
  ShieldCheck,
  Command,
} from 'lucide-react';
import { CommandPalette } from '@/components/common/CommandPalette';
import { usePdfStore } from '@/store/pdfStore';
import { createBlankPdf } from '@/lib/pdf/core';

interface AppHeaderProps {
  onToggleMobileNav?: () => void;
}

export function AppHeader({ onToggleMobileNav }: AppHeaderProps) {
  const router = useRouter();
  const { loadDocument } = usePdfStore();
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const isDarkMode =
      document.documentElement.classList.contains('dark') ||
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    }
  }, []);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    }
  };

  const handleOpenBlank = async () => {
    const blank = await createBlankPdf({ pageCount: 1, title: 'Untitled Document' });
    await loadDocument(blank, 'Untitled.pdf');
    router.push('/editor');
  };

  return (
    <>
      <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30 transition-colors shadow-xs">
        {/* Left Side: Mobile Menu Button + Search Input */}
        <div className="flex items-center gap-3 flex-1 max-w-md">
          {onToggleMobileNav && (
            <button
              onClick={onToggleMobileNav}
              className="md:hidden p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
              aria-label="Toggle navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <div
            onClick={() => setIsPaletteOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md bg-secondary/80 border border-border text-xs text-muted-foreground cursor-pointer hover:bg-secondary hover:text-foreground transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="flex-1 truncate">Search tools, files or actions...</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] bg-card border border-border rounded font-mono font-medium text-muted-foreground">
              ⌘K
            </kbd>
          </div>
        </div>

        {/* Right Side Actions */}
        <div className="flex items-center gap-2.5">
          {/* Privacy Indicator */}
          <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-muted-foreground px-2 py-1 rounded border border-border/60 bg-secondary/40">
            <ShieldCheck className="w-3.5 h-3.5 text-[#34765A]" />
            <span>Local Processing</span>
          </div>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Quick Create / Open PDF */}
          <button
            onClick={handleOpenBlank}
            className="px-3 py-1.5 rounded-md bg-[#C56848] hover:bg-[#AD563A] text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New PDF</span>
          </button>
        </div>
      </header>

      {/* Global Command Palette */}
      <CommandPalette isOpen={isPaletteOpen} onClose={() => setIsPaletteOpen(false)} />
    </>
  );
}
