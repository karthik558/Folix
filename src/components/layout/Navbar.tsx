'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FileText,
  Search,
  ShieldCheck,
  Menu,
  X,
  Sun,
  Moon,
  Layers,
  FileEdit,
  PenTool,
  ScanText,
  FolderArchive,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CommandPalette } from '@/components/common/CommandPalette';

export function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    // Check initial dark mode
    const isDarkMode = document.documentElement.classList.contains('dark') ||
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

  const navLinks = [
    { name: 'Tools', href: '/tools', icon: Layers },
    { name: 'Editor', href: '/editor', icon: FileEdit },
    { name: 'Organize', href: '/organize', icon: Layers },
    { name: 'Convert', href: '/convert', icon: FileText },
    { name: 'Sign', href: '/sign', icon: PenTool },
    { name: 'OCR', href: '/ocr', icon: ScanText },
    { name: 'Batch', href: '/batch', icon: FolderArchive },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full glass border-b border-border transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
                <FileText className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-lg leading-tight tracking-tight text-foreground flex items-center gap-1.5">
                  OpenPDF <span className="text-blue-500 font-semibold text-xs px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/20">Studio</span>
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
                const Icon = link.icon;
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5',
                      isActive
                        ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-accent/60'
                    )}
                  >
                    <Icon className="w-4 h-4 opacity-70" />
                    {link.name}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center gap-2.5">
            {/* Quick Command Palette Button */}
            <button
              onClick={() => setIsPaletteOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-muted-foreground bg-secondary/80 border border-border hover:bg-secondary hover:text-foreground transition-all"
              title="Search tools (⌘K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search tools</span>
              <kbd className="px-1.5 py-0.5 text-[10px] bg-background/80 rounded border border-border font-mono">
                ⌘K
              </kbd>
            </button>

            {/* Privacy Badge */}
            <Link
              href="/privacy"
              className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>100% Local & Private</span>
            </Link>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              aria-label="Toggle Theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
              aria-label="Open Menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-border bg-card/95 backdrop-blur-md px-4 py-4 space-y-1">
            <button
              onClick={() => {
                setIsPaletteOpen(true);
                setIsMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm bg-secondary/80 border border-border mb-3 text-muted-foreground"
            >
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4" />
                <span>Search all tools...</span>
              </div>
              <kbd className="px-1.5 py-0.5 text-xs bg-background rounded border">⌘K</kbd>
            </button>

            {navLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-secondary text-foreground"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-blue-500" />
                    <span>{link.name}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </Link>
              );
            })}

            <div className="pt-3 border-t border-border mt-3 flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5 text-emerald-500 font-medium">
                <ShieldCheck className="w-4 h-4" /> Client-Side Processing
              </span>
              <Link href="/privacy" className="hover:underline">
                Privacy Details
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Global Command Palette */}
      <CommandPalette isOpen={isPaletteOpen} onClose={() => setIsPaletteOpen(false)} />
    </>
  );
}
