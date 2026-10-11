'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Search,
  PenLine,
  Highlighter,
  Type,
  Image as ImageIcon,
  Link as LinkIcon,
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
  ArrowRight,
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
  description?: string;
  tools: ToolItem[];
}

export default function AllToolsPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const toolCategories: CategorySection[] = [
    {
      title: 'Edit and Annotate',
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
          description: 'Insert and edit text',
          href: '/editor',
          icon: Type,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        },
        {
          id: 'add-images',
          title: 'Add Images',
          description: 'Insert and edit images',
          href: '/editor',
          icon: ImageIcon,
          iconColor: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
        },
        {
          id: 'add-links',
          title: 'Add Links',
          description: 'Create and edit links',
          href: '/editor',
          icon: LinkIcon,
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
          iconColor: 'text-yellow-600 dark:text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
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
          iconColor: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
        },
        {
          id: 'extract-pages',
          title: 'Extract Pages',
          description: 'Extract selected pages to new doc',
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
          description: 'Adjust page boundaries & margins',
          href: '/organize',
          icon: Crop,
          iconColor: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20',
        },
        {
          id: 'add-page-numbers',
          title: 'Add Page Numbers',
          description: 'Page numbers, stamps & headers',
          href: '/tools/page-numbers',
          icon: Hash,
          iconColor: 'text-orange-600 dark:text-orange-400 bg-orange-500/10 border-orange-500/20',
        },
      ],
    },
    {
      title: 'Convert and Create',
      tools: [
        {
          id: 'pdf-to-word',
          title: 'PDF to Word',
          description: 'Convert PDF documents into editable Word (.docx) files',
          href: '/convert?mode=pdf-to-word',
          icon: FileText,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        },
        {
          id: 'pdf-to-excel',
          title: 'PDF to Excel',
          description: 'Extract tables & structured data to Excel (.xlsx)',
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
          description: 'Export all pages as PNG images archive',
          href: '/convert?mode=pdf-to-images',
          icon: FileImage,
          iconColor: 'text-violet-500 bg-violet-500/10 border-violet-500/20',
        },
        {
          id: 'images-to-pdf',
          title: 'Images to PDF',
          description: 'Combine JPG, PNG, and WebP images into a PDF with visual rearrangement',
          href: '/tools/images-to-pdf',
          icon: ImageIcon,
          iconColor: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
        },
        {
          id: 'word-to-pdf',
          title: 'Word to PDF',
          description: 'Create high-resolution PDF from Word documents',
          href: '/convert?mode=word-to-pdf',
          icon: FileText,
          iconColor: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20',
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
          description: 'Export slides to high-res PDF',
          href: '/powerpoint',
          icon: Presentation,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
        },
      ],
    },
  ];

  const q = searchQuery.toLowerCase().trim();

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-7 space-y-8 text-foreground">
      {/* Top Header & Search Bar matching Screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            All PDF Tools
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Everything you need to work with PDFs, in one place.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tools..."
            className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary shadow-2xs transition-colors"
          />
        </div>
      </div>

      {/* Categorized Tool Sections matching Screenshot */}
      <div className="space-y-8">
        {toolCategories.map((cat) => {
          const visibleTools = cat.tools.filter(
            (t) =>
              !q ||
              t.title.toLowerCase().includes(q) ||
              t.description.toLowerCase().includes(q)
          );

          if (visibleTools.length === 0) return null;

          return (
            <div key={cat.title} className="space-y-3.5">
              <h2 className="text-sm font-bold text-foreground tracking-tight">
                {cat.title}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
                {visibleTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <Link
                      key={tool.id}
                      href={tool.href}
                      className="p-3.5 rounded-xl border border-border bg-card hover:border-border-strong hover:shadow-sm transition-all flex items-start gap-3 group cursor-pointer"
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border transition-transform group-hover:scale-105 ${tool.iconColor}`}
                      >
                        <Icon className="w-4 h-4 stroke-[2]" />
                      </div>
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <h3 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {tool.title}
                        </h3>
                        <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
                          {tool.description}
                        </p>
                      </div>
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
