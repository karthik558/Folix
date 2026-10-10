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
  const [isDark, setIsDark] = useState(true);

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
      <header className="h-16 border-b border-border bg-card flex items-center justify-between px-4 sm:px-6 sticky top-0 z-20 transition-colors">
        {/* Left Side: Mobile Menu Button + Search Input */}
        <div className="flex items-center gap-3 flex-1 max-w-md">
          {onToggleMobileNav && (
            <button
              onClick={onToggleMobileNav}
              className="md:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
              aria-label="Toggle navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <div
            onClick={() => setIsPaletteOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg bg-muted/60 border border-border text-xs text-muted-foreground cursor-pointer hover:bg-muted transition-colors"
          >
            <Search className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 truncate">Search tools, files or anything...</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] bg-background border border-border rounded font-mono font-medium">
              ⌘K
            </kbd>
          </div>
        </div>

        {/* Right Side Actions */}
        <div className="flex items-center gap-3">
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Quick Create / Open PDF */}
          <button
            onClick={handleOpenBlank}
            className="px-3.5 py-1.5 rounded-lg bg-[#7C6CFF] hover:bg-[#6957F5] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition-colors"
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
