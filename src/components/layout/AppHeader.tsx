'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  Sun,
  Moon,
  Menu,
  LayoutGrid,
} from 'lucide-react';
import { FolixLogo } from './FolixLogo';
import { InstallButton } from '@/components/common/InstallButton';
import { CloseStudio } from '@/components/workspace/CloseStudio';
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
  if (pathname === '/image') {
    if (typeof window !== 'undefined') {
      const tool = new URLSearchParams(window.location.search).get('tool');
      if (tool === 'compress') return 'Compress Image';
      if (tool === 'resize') return 'Resize Image';
      if (tool === 'crop') return 'Crop Image';
      if (tool === 'convert') return 'Convert Image';
      if (tool === 'rotate') return 'Rotate Image';
      if (tool === 'watermark') return 'Watermark Image';
    }
    return 'Image Studio';
  }
  if (pathname === '/compare') return 'Visual Diff Compare';
  if (pathname === '/batch') return 'Batch Processing';
  if (pathname === '/forms') return 'AcroForms Builder';
  if (pathname === '/settings') return 'Settings';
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
  const router = useRouter();
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [paletteTab, setPaletteTab] = useState<'all' | 'shortcuts'>('all');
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

  // Global Keyboard Shortcuts (⌘K, ⌘⇧D, ?, ⌘1-⌘6)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;

      // ⌘K or Ctrl+K: Toggle Command Palette
      if (isCmdOrCtrl && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPaletteTab('all');
        setIsPaletteOpen((prev) => !prev);
        return;
      }

      // ⌘⇧D or Ctrl+Shift+D: Toggle Theme
      if (isCmdOrCtrl && (e.key === 'd' || e.key === 'D') && e.shiftKey) {
        e.preventDefault();
        toggleTheme();
        return;
      }

      // ? (Shift+/): Open Shortcuts Guide when outside input/textarea
      if (e.key === '?' && !isPaletteOpen) {
        const tag = document.activeElement?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !document.activeElement?.hasAttribute('contenteditable')) {
          e.preventDefault();
          setPaletteTab('shortcuts');
          setIsPaletteOpen(true);
          return;
        }
      }

      // ⌘1 - ⌘6: Direct Suite Navigation
      if (isCmdOrCtrl && !e.shiftKey && !e.altKey) {
        if (e.key === '1') { e.preventDefault(); router.push('/'); }
        else if (e.key === '2') { e.preventDefault(); router.push('/editor'); }
        else if (e.key === '3') { e.preventDefault(); router.push('/excel'); }
        else if (e.key === '4') { e.preventDefault(); router.push('/powerpoint'); }
        else if (e.key === '5') { e.preventDefault(); router.push('/word'); }
        else if (e.key === '6') { e.preventDefault(); router.push('/tools'); }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isPaletteOpen, router]);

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
      <header className="app-topbar h-16 shrink-0 border-b border-border bg-card flex items-center justify-between px-4 sm:px-6 lg:px-8 sticky top-0 z-30 transition-colors shadow-2xs gap-3">
        {/* Left Side: Mobile Menu + Search Input */}
        <div className="flex items-center gap-3 flex-1 min-w-0 max-w-2xl">
          {onToggleMobileNav && (
            <button
              onClick={onToggleMobileNav}
              className="md:hidden p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer shrink-0"
              aria-label="Toggle navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <Link href="/" className="shrink-0 md:hidden" aria-label="Folix home">
            <FolixLogo width={73} />
          </Link>
          <button type="button" aria-label="Find a tool or file"
            onClick={() => {
              setPaletteTab('all');
              setIsPaletteOpen(true);
            }}
            className="w-full max-w-md text-left flex items-center gap-2.5 px-3 py-2 rounded-xl bg-secondary/60 border border-transparent text-sm text-muted-foreground cursor-pointer hover:bg-secondary hover:text-foreground transition-colors min-w-0"
          >
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="flex-1 truncate">Find a tool or file</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] bg-card border border-border rounded font-mono font-medium text-muted-foreground shrink-0">
              ⌘ K
            </kbd>
          </button>
        </div>

        {/* Right Side Actions: Theme Toggle + App Menu Grid */}
        <div className="flex items-center gap-2 shrink-0">
          <InstallButton />
          <CloseStudio />
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
            title="Toggle theme (⌘⇧D)"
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
      <CommandPalette
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
        initialTab={paletteTab}
      />
    </>
  );
}

