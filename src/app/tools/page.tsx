'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  ArrowRight,
  ChevronRight,
  PenLine,
  Highlighter,
  Type,
  Image as ImageIcon,
  Link2,
  GitCompare,
  MessageSquare,
  Shapes,
  Files,
  Scissors,
  Layers,
  FileMinus,
  RotateCw,
  Trash2,
  Crop,
  Hash,
  FileText,
  Table,
  Presentation,
  FileImage,
  PenTool,
  Lock,
  Unlock,
  Minimize2,
  ScanText,
  Sparkles,
} from 'lucide-react';

interface ToolItem {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  iconColor: string;
}

interface CategorySection {
  title: string;
  viewAllHref?: string;
  tools: ToolItem[];
}

export default function AllToolsPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const toolCategories: CategorySection[] = [
    {
      title: 'Edit and Annotate',
      viewAllHref: '/editor',
      tools: [
        {
          id: 'edit-pdf',
          title: 'Edit PDF',
          description: 'Edit text, images and pages',
          href: '/editor',
          icon: PenLine,
          iconColor: 'text-red-500 bg-red-500/10 border-red-500/20',
        },
        {
          id: 'annotate-pdf',
          title: 'Annotate PDF',
          description: 'Highlight, comment and draw',
          href: '/editor',
          icon: Highlighter,
          iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
        },
        {
          id: 'add-text',
          title: 'Add Text',
          description: 'Insert and edit text anywhere',
          href: '/editor',
          icon: Type,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        },
        {
          id: 'add-images',
          title: 'Add Images',
          description: 'Insert and edit images in your PDF',
          href: '/editor',
          icon: ImageIcon,
          iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
        },
        {
          id: 'add-links',
          title: 'Add Links',
          description: 'Create and edit links',
          href: '/editor',
          icon: Link2,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        },
        {
          id: 'compare-pdfs',
          title: 'Compare PDFs',
          description: 'Find differences between files',
          href: '/tools/merge-pdf',
          icon: GitCompare,
          iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
        },
        {
          id: 'add-comments',
          title: 'Add Comments',
          description: 'Add sticky notes and comments',
          href: '/editor',
          icon: MessageSquare,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        },
        {
          id: 'add-shapes',
          title: 'Add Shapes',
          description: 'Lines, arrows and geometric boxes',
          href: '/editor',
          icon: Shapes,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
        },
      ],
    },
    {
      title: 'Organize Pages',
      viewAllHref: '/organize',
      tools: [
        {
          id: 'merge-pdf',
          title: 'Merge PDF & Images',
          description: 'Combine multiple PDF files and images in custom order',
          href: '/tools/merge-pdf',
          icon: Files,
          iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
        },
        {
          id: 'split-pdf',
          title: 'Split PDF',
          description: 'Split into multiple files',
          href: '/tools/split-pdf',
          icon: Scissors,
          iconColor: 'text-red-500 bg-red-500/10 border-red-500/20',
        },
        {
          id: 'reorder-pages',
          title: 'Reorder Pages',
          description: 'Drag and drop page sorting',
          href: '/organize',
          icon: Layers,
          iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
        },
        {
          id: 'extract-pages',
          title: 'Extract Pages',
          description: 'Extract selected pages to new document',
          href: '/organize',
          icon: FileMinus,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        },
        {
          id: 'rotate-pages',
          title: 'Rotate Pages',
          description: 'Rotate 90, 180 or 270 degrees',
          href: '/tools/rotate-pdf',
          icon: RotateCw,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        },
        {
          id: 'delete-pages',
          title: 'Delete Pages',
          description: 'Remove pages permanently',
          href: '/organize',
          icon: Trash2,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
        },
        {
          id: 'crop-pages',
          title: 'Crop Pages',
          description: 'Adjust page boundaries and margins',
          href: '/organize',
          icon: Crop,
          iconColor: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20',
        },
        {
          id: 'add-page-numbers',
          title: 'Add Page Numbers',
          description: 'Page numbers, stamps and headers',
          href: '/tools/page-numbers',
          icon: Hash,
          iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
        },
      ],
    },
    {
      title: 'Convert and Create',
      viewAllHref: '/convert',
      tools: [
        {
          id: 'pdf-to-word',
          title: 'PDF to Word',
          description: 'Convert PDF to editable Word (docx) files',
          href: '/convert?mode=pdf-to-word',
          icon: FileText,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        },
        {
          id: 'pdf-to-excel',
          title: 'PDF to Excel',
          description: 'Extract tables & structured data to Excel (xlsx)',
          href: '/convert?mode=pdf-to-excel',
          icon: Table,
          iconColor: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
        },
        {
          id: 'pdf-to-pptx',
          title: 'PDF to PowerPoint',
          description: 'Convert to PPTX presentations and slides',
          href: '/powerpoint',
          icon: Presentation,
          iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
        },
        {
          id: 'pdf-to-images',
          title: 'PDF to Images',
          description: 'Export all pages as PNG, JPG or other image formats',
          href: '/convert?mode=pdf-to-images',
          icon: FileImage,
          iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
        },
        {
          id: 'images-to-pdf',
          title: 'Images to PDF',
          description: 'Combine JPG, PNG, WebP images into a PDF',
          href: '/tools/images-to-pdf',
          icon: ImageIcon,
          iconColor: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
        },
        {
          id: 'word-to-pdf',
          title: 'Word to PDF',
          description: 'Create high-quality PDF from Word documents',
          href: '/convert?mode=word-to-pdf',
          icon: FileText,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        },
        {
          id: 'excel-to-pdf',
          title: 'Excel to PDF',
          description: 'Convert spreadsheets and CSV to PDF reports',
          href: '/convert?mode=excel-to-pdf',
          icon: Table,
          iconColor: 'text-teal-500 bg-teal-500/10 border-teal-500/20',
        },
        {
          id: 'pptx-to-pdf',
          title: 'PowerPoint to PDF',
          description: 'Export slides to PDF with high quality',
          href: '/powerpoint',
          icon: Presentation,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
        },
      ],
    },
    {
      title: 'Sign and Security',
      viewAllHref: '/sign',
      tools: [
        {
          id: 'sign-fill',
          title: 'Sign & Fill',
          description: 'Sign digitally, add drawn signatures & fill forms',
          href: '/sign',
          icon: PenTool,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        },
        {
          id: 'protect-pdf',
          title: 'Protect PDF',
          description: 'Encrypt with AES-256 and restrict permissions',
          href: '/tools/protect-pdf',
          icon: Lock,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        },
        {
          id: 'unlock-pdf',
          title: 'Unlock PDF',
          description: 'Remove PDF security and password restrictions',
          href: '/tools/unlock-pdf',
          icon: Unlock,
          iconColor: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
        },
        {
          id: 'compress-pdf',
          title: 'Compress PDF',
          description: 'Reduce file size while preserving document quality',
          href: '/tools/compress-pdf',
          icon: Minimize2,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
        },
        {
          id: 'ocr-pdf',
          title: 'OCR (Scan & OCR)',
          description: 'Recognize text from scanned PDFs & images',
          href: '/ocr',
          icon: ScanText,
          iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
        },
      ],
    },
  ];

  const q = searchQuery.toLowerCase().trim();

  const filteredCategories = useMemo(() => {
    if (!q) return toolCategories;
    return toolCategories
      .map((cat) => ({
        ...cat,
        tools: cat.tools.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q)
        ),
      }))
      .filter((cat) => cat.tools.length > 0);
  }, [q, toolCategories]);

  const totalResults = useMemo(() => {
    return filteredCategories.reduce((acc, cat) => acc + cat.tools.length, 0);
  }, [filteredCategories]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 sm:space-y-7 text-foreground">
      {/* 1. Hero Banner: Exactly matching home page card theme, sizing, and colors */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card dark:bg-card min-h-62.5 sm:min-h-70 lg:min-h-75 w-full flex items-center shadow-2xs transition-colors">
        {/* Full-width Hero Banner Artwork: Anchored to the right on mobile so 3D artwork is visible, scaling across desktop */}
        <img
          src="/banner.png"
          alt="Folix Document Suite"
          className="absolute inset-0 w-full h-full object-cover object-right pointer-events-none select-none opacity-75 sm:opacity-70 transition-opacity"
        />

        {/* Website theme gradient from left to right (~half width) for crisp text readability while preserving 3D artwork visibility on the right */}
        <div className="absolute inset-0 bg-gradient-to-r from-card via-card/90 to-transparent w-4/5 sm:w-3/4 md:w-3/5 lg:w-1/2 pointer-events-none" />

        {/* Banner Content Container */}
        <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          {/* Left Text */}
          <div className="max-w-xl space-y-3.5 sm:space-y-4">
            <div className="text-[11px] font-bold tracking-[0.22em] text-primary uppercase select-none">
              ALL TOOLS
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[42px] font-extrabold tracking-tight text-foreground leading-[1.12]">
                Everything you need.<br />
                in <span className="text-primary">one place.</span>
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md leading-relaxed font-normal">
                Work with PDFs and Office documents using powerful, simple and secure tools.
              </p>
            </div>
          </div>

          {/* Right Search Input Box: matches website input styling */}
          <div className="w-full sm:w-80 lg:w-72 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tools..."
                className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-border bg-card/85 hover:bg-card focus:bg-card text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary shadow-2xs transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground cursor-pointer px-1.5 py-0.5 rounded"
                  title="Clear search"
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Live Search Results Indicator if query is active */}
      {q && (
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <span>
            Showing <strong className="text-foreground">{totalResults}</strong> result{totalResults !== 1 ? 's' : ''} for &ldquo;{searchQuery}&rdquo;
          </span>
          <button
            onClick={() => setSearchQuery('')}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* 3. Empty State if no tools match query */}
      {filteredCategories.length === 0 && (
        <div className="text-center py-12 px-4 rounded-xl border border-dashed border-border bg-card/40">
          <Sparkles className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2.5" />
          <h3 className="text-xs sm:text-sm font-semibold text-foreground">No tools found</h3>
          <p className="text-[11px] text-muted-foreground mt-1 max-w-sm mx-auto">
            We couldn&apos;t find any tool matching &ldquo;{searchQuery}&rdquo;. Try another keyword or clear the search.
          </p>
          <button
            onClick={() => setSearchQuery('')}
            className="mt-3.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground shadow-2xs transition-colors cursor-pointer"
          >
            View all tools
          </button>
        </div>
      )}

      {/* 4. Categorized Tool Sections matching Home Page design */}
      <div className="space-y-6 sm:space-y-7">
        {filteredCategories.map((cat) => {
          return (
            <div key={cat.title} className="space-y-3">
              {/* Category Header with Title & View All */}
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">
                  {cat.title}
                </h2>
                {cat.viewAllHref && !q && (
                  <Link
                    href={cat.viewAllHref}
                    className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 transition-colors group cursor-pointer"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                )}
              </div>

              {/* 4 Columns Tool Grid matching Home Page Card styling */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {cat.tools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <Link
                      key={tool.id}
                      href={tool.href}
                      className="p-3.5 sm:p-4 rounded-xl bg-card border border-border hover:border-border-strong hover:shadow-xs transition-all flex items-center justify-between gap-3 group cursor-pointer"
                    >
                      {/* Left Icon Container & Texts */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 transition-transform group-hover:scale-105 ${tool.iconColor}`}
                        >
                          <Icon className="w-4 h-4 stroke-2" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <h3 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">
                            {tool.title}
                          </h3>
                          <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
                            {tool.description}
                          </p>
                        </div>
                      </div>

                      {/* Right Chevron */}
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
