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
} from 'lucide-react';
import { CommandPalette } from '@/components/common/CommandPalette';
import { usePdfStore } from '@/store/pdfStore';
import { createBlankPdf } from '@/lib/pdf/core';

interface AppHeaderProps {
  onToggleMobileNav?: () => void;
}

import { useRecentFilesStore } from '@/store/recentFilesStore';

export function AppHeader({ onToggleMobileNav }: AppHeaderProps) {
  const router = useRouter();
  const { loadDocument } = usePdfStore();
  const { addFile } = useRecentFilesStore();
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // Theme is initialized in layout.tsx head script
    setIsDark(document.documentElement.classList.contains('dark'));

    const syncTheme = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };

    window.addEventListener('folix-theme-change', syncTheme);
    window.addEventListener('storage', syncTheme);
    return () => {
      window.removeEventListener('folix-theme-change', syncTheme);
      window.removeEventListener('storage', syncTheme);
    };
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    if (nextDark) {
      document.documentElement.classList.add('dark');
      try {
        localStorage.setItem('folix_theme', 'dark');
      } catch (e) {}
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      try {
        localStorage.setItem('folix_theme', 'light');
      } catch (e) {}
      setIsDark(false);
    }
    window.dispatchEvent(new Event('folix-theme-change'));
  };

  const handleOpenBlank = async () => {
    const blank = await createBlankPdf({ pageCount: 1, title: 'Untitled Document' });
    await loadDocument(blank, 'Untitled.pdf');
    addFile({
      name: 'Untitled.pdf',
      size: blank.byteLength,
      modified: 'Just now',
      pageCount: 1,
      isStarred: false,
    });
    router.push('/editor');
  };

  return (
    <>
      <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30 transition-colors shadow-2xs">
        {/* Left Side: Mobile Menu Button + Search Input */}
        <div className="flex items-center gap-3 flex-1 max-w-md">
          {onToggleMobileNav && (
            <button
              onClick={onToggleMobileNav}
              className="md:hidden p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary"
              aria-label="Toggle navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <div
            onClick={() => setIsPaletteOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md bg-secondary/70 border border-border text-xs text-muted-foreground cursor-pointer hover:bg-secondary hover:text-foreground transition-colors"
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
            className="px-3 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New PDF</span>
          </button>

          {/* User Profile Avatar with warm coral ring matching Screenshot */}
          <div
            className="w-7 h-7 rounded-full bg-primary/10 border-2 border-primary/80 flex items-center justify-center text-primary text-[11px] font-bold cursor-pointer hover:opacity-90 ml-0.5"
            title="User Profile"
          >
            A
          </div>
        </div>
      </header>

      {/* Global Command Palette */}
      <CommandPalette isOpen={isPaletteOpen} onClose={() => setIsPaletteOpen(false)} />
    </>
  );
}
