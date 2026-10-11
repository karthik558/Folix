'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Search,
  Sun,
  Moon,
  Menu,
  LayoutGrid,
} from 'lucide-react';
import { CommandPalette } from '@/components/common/CommandPalette';

interface AppHeaderProps {
  onToggleMobileNav?: () => void;
}

function formatToolTitle(slug: string): string {
  const acronyms: Record<string, string> = {
    pdf: 'PDF',
    ocr: 'OCR',
    docx: 'DOCX',
    xlsx: 'XLSX',
    pptx: 'PPTX',
  };
  return slug
    .split('-')
    .map((word) => acronyms[word.toLowerCase()] || word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function getHeaderTitle(pathname: string): string | null {
  if (!pathname || pathname === '/') return null;
  if (pathname === '/editor') return 'PDF Editor';
  if (pathname === '/word') return 'Word Processor';
  if (pathname === '/powerpoint') return 'PowerPoint Slides';
  if (pathname === '/excel') return 'Excel Sheets';
  if (pathname === '/organize') return 'Organize Pages';
  if (pathname === '/convert') return 'Convert PDF';
  if (pathname === '/ocr') return 'Scan & OCR';
  if (pathname === '/sign') return 'Sign & Fill';
  if (pathname === '/tools') return 'All Tools';
  if (pathname.startsWith('/tools/')) {
    const slug = pathname.replace('/tools/', '');
    return formatToolTitle(slug);
  }
  if (pathname === '/about') return 'About';
  if (pathname === '/privacy') return 'Privacy Policy';
  if (pathname === '/terms') return 'Terms';
  if (pathname === '/cookies') return 'Cookies';
  return null;
}

export function AppHeader({ onToggleMobileNav }: AppHeaderProps) {
  const pathname = usePathname();
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const currentTitle = getHeaderTitle(pathname);

  useEffect(() => {
    // Dynamically update document title on route change
    if (currentTitle) {
      document.title = `Folix | ${currentTitle}`;
    } else {
      document.title = 'Folix';
    }
  }, [currentTitle, pathname]);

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

  return (
    <>
      <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30 transition-colors shadow-2xs gap-3">
        {/* Left Side: Brand Title Bar + Mobile Menu + Search Input */}
        <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
          {onToggleMobileNav && (
            <button
              onClick={onToggleMobileNav}
              className="md:hidden p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer shrink-0"
              aria-label="Toggle navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          {/* Title Bar Display: "Folix" on home, "Folix | PDF Editor" on /editor */}
          <div className="flex items-center gap-2 shrink-0 select-none">
            <Link
              href="/"
              className="text-sm font-bold tracking-tight text-foreground hover:text-primary transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Folix Home"
            >
              <span>Folix</span>
            </Link>

            {currentTitle && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground/60 font-light select-none">|</span>
                <span className="text-muted-foreground font-medium truncate max-w-32 sm:max-w-none">
                  {currentTitle}
                </span>
              </div>
            )}
          </div>

          <div
            onClick={() => setIsPaletteOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md bg-secondary/70 border border-border text-xs text-muted-foreground cursor-pointer hover:bg-secondary hover:text-foreground transition-colors min-w-0"
          >
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="flex-1 truncate">Search documents, tools or anything...</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] bg-card border border-border rounded font-mono font-medium text-muted-foreground shrink-0">
              ⌘ K
            </kbd>
          </div>
        </div>

        {/* Right Side Actions: Theme Toggle + App Menu Grid */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <Link
            href="/tools"
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
            title="All Tools & Apps"
            aria-label="All Tools & Apps"
          >
            <LayoutGrid className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Global Command Palette */}
      <CommandPalette isOpen={isPaletteOpen} onClose={() => setIsPaletteOpen(false)} />
    </>
  );
}

