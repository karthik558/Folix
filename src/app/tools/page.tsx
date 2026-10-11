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
          iconColor: 'text-red-500 bg-red-500/10 border-red-500/25',
        },
        {
          id: 'annotate-pdf',
          title: 'Annotate PDF',
          description: 'Highlight, comment and draw',
          href: '/editor',
          icon: Highlighter,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/25',
        },
        {
          id: 'add-text',
          title: 'Add Text',
          description: 'Insert and edit text anywhere',
          href: '/editor',
          icon: Type,
          iconColor: 'text-amber-400 bg-yellow-500/10 border-yellow-500/25',
        },
        {
          id: 'add-images',
          title: 'Add Images',
          description: 'Insert and edit images in your PDF',
          href: '/editor',
          icon: ImageIcon,
          iconColor: 'text-purple-400 bg-purple-500/10 border-purple-500/25',
        },
        {
          id: 'add-links',
          title: 'Add Links',
          description: 'Create and edit links',
          href: '/editor',
          icon: Link2,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/25',
        },
        {
          id: 'compare-pdfs',
          title: 'Compare PDFs',
          description: 'Find differences between files',
          href: '/tools/merge-pdf',
          icon: GitCompare,
          iconColor: 'text-fuchsia-400 bg-fuchsia-500/10 border-fuchsia-500/25',
        },
        {
          id: 'add-comments',
          title: 'Add Comments',
          description: 'Add sticky notes and comments',
          href: '/editor',
          icon: MessageSquare,
          iconColor: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
        },
        {
          id: 'add-shapes',
          title: 'Add Shapes',
          description: 'Lines, arrows and geometric boxes',
          href: '/editor',
          icon: Shapes,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/25',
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
          iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/25',
        },
        {
          id: 'split-pdf',
          title: 'Split PDF',
          description: 'Split into multiple files',
          href: '/tools/split-pdf',
          icon: Scissors,
          iconColor: 'text-red-500 bg-red-500/10 border-red-500/25',
        },
        {
          id: 'reorder-pages',
          title: 'Reorder Pages',
          description: 'Drag and drop page sorting',
          href: '/organize',
          icon: Layers,
          iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/25',
        },
        {
          id: 'extract-pages',
          title: 'Extract Pages',
          description: 'Extract selected pages to new document',
          href: '/organize',
          icon: FileMinus,
          iconColor: 'text-blue-400 bg-blue-500/10 border-blue-500/25',
        },
        {
          id: 'rotate-pages',
          title: 'Rotate Pages',
          description: 'Rotate 90, 180 or 270 degrees',
          href: '/tools/rotate-pdf',
          icon: RotateCw,
          iconColor: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
        },
        {
          id: 'delete-pages',
          title: 'Delete Pages',
          description: 'Remove pages permanently',
          href: '/organize',
          icon: Trash2,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/25',
        },
        {
          id: 'crop-pages',
          title: 'Crop Pages',
          description: 'Adjust page boundaries and margins',
          href: '/organize',
          icon: Crop,
          iconColor: 'text-teal-400 bg-teal-500/10 border-teal-500/25',
        },
        {
          id: 'add-page-numbers',
          title: 'Add Page Numbers',
          description: 'Page numbers, stamps and headers',
          href: '/tools/page-numbers',
          icon: Hash,
          iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/25',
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
          iconColor: 'text-blue-400 bg-blue-500/10 border-blue-500/25',
        },
        {
          id: 'pdf-to-excel',
          title: 'PDF to Excel',
          description: 'Extract tables & structured data to Excel (xlsx)',
          href: '/convert?mode=pdf-to-excel',
          icon: Table,
          iconColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
        },
        {
          id: 'pdf-to-pptx',
          title: 'PDF to PowerPoint',
          description: 'Convert to PPTX presentations and slides',
          href: '/powerpoint',
          icon: Presentation,
          iconColor: 'text-orange-400 bg-orange-500/10 border-orange-500/25',
        },
        {
          id: 'pdf-to-images',
          title: 'PDF to Images',
          description: 'Export all pages as PNG, JPG or other image formats',
          href: '/convert?mode=pdf-to-images',
          icon: FileImage,
          iconColor: 'text-purple-400 bg-purple-500/10 border-purple-500/25',
        },
        {
          id: 'images-to-pdf',
          title: 'Images to PDF',
          description: 'Combine JPG, PNG, WebP images into a PDF',
          href: '/tools/images-to-pdf',
          icon: ImageIcon,
          iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/25',
        },
        {
          id: 'word-to-pdf',
          title: 'Word to PDF',
          description: 'Create high-quality PDF from Word documents',
          href: '/convert?mode=word-to-pdf',
          icon: FileText,
          iconColor: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
        },
        {
          id: 'excel-to-pdf',
          title: 'Excel to PDF',
          description: 'Convert spreadsheets and CSV to PDF reports',
          href: '/convert?mode=excel-to-pdf',
          icon: Table,
          iconColor: 'text-teal-400 bg-teal-500/10 border-teal-500/25',
        },
        {
          id: 'pptx-to-pdf',
          title: 'PowerPoint to PDF',
          description: 'Export slides to PDF with high quality',
          href: '/powerpoint',
          icon: Presentation,
          iconColor: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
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
          iconColor: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/25',
        },
        {
          id: 'protect-pdf',
          title: 'Protect PDF',
          description: 'Encrypt with AES-256 and restrict permissions',
          href: '/tools/protect-pdf',
          icon: Lock,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/25',
        },
        {
          id: 'unlock-pdf',
          title: 'Unlock PDF',
          description: 'Remove PDF security and password restrictions',
          href: '/tools/unlock-pdf',
          icon: Unlock,
          iconColor: 'text-green-500 bg-green-500/10 border-green-500/25',
        },
        {
          id: 'compress-pdf',
          title: 'Compress PDF',
          description: 'Reduce file size while preserving document quality',
          href: '/tools/compress-pdf',
          icon: Minimize2,
          iconColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25',
        },
        {
          id: 'ocr-pdf',
          title: 'OCR (Scan & OCR)',
          description: 'Recognize text from scanned PDFs & images',
          href: '/ocr',
          icon: ScanText,
          iconColor: 'text-violet-400 bg-violet-500/10 border-violet-500/25',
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
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 sm:space-y-10 text-foreground select-none">
      {/* 1. Hero Banner Matching Screenshot */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border/80 dark:border-[#27272a] bg-[#121214] min-h-[220px] sm:min-h-[250px] flex items-center p-6 sm:p-8 lg:p-10 shadow-xl transition-all">
        {/* Banner Background Artwork */}
        <img
          src="/banner.png"
          alt="Folix Banner Artwork"
          className="absolute inset-0 w-full h-full object-cover object-right pointer-events-none select-none opacity-85"
        />

        {/* Gradient Overlay for Crisp Text Readability on Left */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#121214] via-[#121214]/90 sm:via-[#121214]/80 to-transparent w-full sm:w-4/5 md:w-3/5 lg:w-1/2 pointer-events-none" />

        {/* Banner Content Container */}
        <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          {/* Left Text */}
          <div className="max-w-xl space-y-2.5 sm:space-y-3">
            <div className="text-[11px] font-bold tracking-[0.22em] text-[#f97316] uppercase select-none">
              ALL TOOLS
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[40px] font-extrabold tracking-tight text-white leading-[1.14]">
              Everything you need <br />
              in <span className="text-[#f97316]">one place.</span>
            </h1>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-md leading-relaxed font-normal">
              Work with PDFs and Office documents using powerful, simple and secure tools.
            </p>
          </div>

          {/* Right Search Input Box inside Hero matching Screenshot */}
          <div className="w-full sm:w-80 lg:w-72 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tools..."
                className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-white/10 bg-[#161618]/80 backdrop-blur-md text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-[#f97316]/60 focus:ring-1 focus:ring-[#f97316]/60 shadow-inner transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-white cursor-pointer px-1.5 py-0.5 rounded"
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
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1 pb-1">
          <span>
            Showing <strong className="text-foreground">{totalResults}</strong> result{totalResults !== 1 ? 's' : ''} for &ldquo;{searchQuery}&rdquo;
          </span>
          <button
            onClick={() => setSearchQuery('')}
            className="text-xs text-[#f97316] hover:underline cursor-pointer"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* 3. Empty State if no tools match query */}
      {filteredCategories.length === 0 && (
        <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-border bg-card/40">
          <Sparkles className="w-8 h-8 text-muted-foreground/60 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-foreground">No tools found</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            We couldn&apos;t find any tool matching &ldquo;{searchQuery}&rdquo;. Try another keyword or clear the search.
          </p>
          <button
            onClick={() => setSearchQuery('')}
            className="mt-4 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
          >
            View all tools
          </button>
        </div>
      )}

      {/* 4. Categorized Tool Sections matching Screenshot */}
      <div className="space-y-9 sm:space-y-10">
        {filteredCategories.map((cat) => {
          return (
            <div key={cat.title} className="space-y-3.5">
              {/* Category Header with Title & View All */}
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold text-foreground dark:text-zinc-100 tracking-tight">
                  {cat.title}
                </h2>
                {cat.viewAllHref && !q && (
                  <Link
                    href={cat.viewAllHref}
                    className="text-xs font-semibold text-[#f97316] hover:text-orange-400 flex items-center gap-1 transition-colors group cursor-pointer"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                )}
              </div>

              {/* 4 Columns Tool Grid matching Screenshot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {cat.tools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <Link
                      key={tool.id}
                      href={tool.href}
                      className="group relative flex items-center gap-3.5 p-3.5 rounded-xl border border-border/80 dark:border-[#27272a]/70 bg-card/60 dark:bg-[#151518]/90 hover:bg-card dark:hover:bg-[#1c1c20] hover:border-border-strong dark:hover:border-[#3f3f46] hover:shadow-md transition-all duration-200 cursor-pointer min-h-[76px]"
                    >
                      {/* Left Icon Container */}
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border transition-all duration-200 group-hover:scale-105 ${tool.iconColor}`}
                      >
                        <Icon className="w-5 h-5 stroke-[1.8]" />
                      </div>

                      {/* Tool Title & Description */}
                      <div className="flex-1 min-w-0 pr-1">
                        <h3 className="text-[13px] font-bold text-foreground dark:text-zinc-100 group-hover:text-[#f97316] transition-colors truncate">
                          {tool.title}
                        </h3>
                        <p className="text-[11px] text-muted-foreground dark:text-zinc-400 line-clamp-2 leading-relaxed mt-0.5">
                          {tool.description}
                        </p>
                      </div>

                      {/* Right Chevron */}
                      <ChevronRight className="w-4 h-4 text-muted-foreground/40 dark:text-zinc-600 group-hover:text-foreground dark:group-hover:text-zinc-300 group-hover:translate-x-0.5 transition-all shrink-0" />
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
