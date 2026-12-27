'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight, ShieldCheck,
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
  FolderArchive,
  CheckSquare,
  Stamp,
  Maximize2,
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
          id: 'watermark-pdf',
          title: 'Watermark PDF',
          description: 'Add a text watermark to every page',
          href: '/tools/watermark-pdf',
          icon: Stamp,
          iconColor: 'text-primary bg-primary/10 border-primary/20',
        },
        {
          id: 'annotate-pdf',
          title: 'Annotate PDF',
          description: 'Highlight, comment and draw',
          href: '/editor?tool=highlight',
          icon: Highlighter,
          iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
        },
        {
          id: 'add-text',
          title: 'Add Text',
          description: 'Insert and edit text anywhere',
          href: '/editor?tool=text',
          icon: Type,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        },
        {
          id: 'add-images',
          title: 'Add Images',
          description: 'Insert and edit images in your PDF',
          href: '/editor?tool=stamp',
          icon: ImageIcon,
          iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
        },
        {
          id: 'add-links',
          title: 'Add Links',
          description: 'Place clickable web links',
          href: '/editor?tool=link',
          icon: Link2,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        },
        {
          id: 'compare-pdfs',
          title: 'Compare PDFs',
          description: 'Find differences between files',
          href: '/compare',
          icon: GitCompare,
          iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
        },
        {
          id: 'add-comments',
          title: 'Add Comments',
          description: 'Place visible notes on a page',
          href: '/editor?tool=comment',
          icon: MessageSquare,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        },
        {
          id: 'add-shapes',
          title: 'Add Shapes',
          description: 'Draw rectangles around content',
          href: '/editor?tool=rectangle',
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
          href: '/tools/extract-pages',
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
          href: '/tools/delete-pages',
          icon: Trash2,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
        },
        {
          id: 'crop-pages',
          title: 'Crop Pages',
          description: 'Adjust page boundaries and margins',
          href: '/tools/crop-pages',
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
          description: 'Create one image slide per PDF page',
          href: '/convert?mode=pdf-to-pptx',
          icon: Presentation,
          iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
        },
        {
          id: 'pdf-to-images',
          title: 'PDF to Images',
          description: 'Export each page as a PNG in a ZIP archive',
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
          id: 'pdf-to-text',
          title: 'PDF to Text',
          description: 'Extract selectable text',
          href: '/convert?mode=pdf-to-text',
          icon: FileText,
          iconColor: 'text-primary bg-primary/10 border-primary/20',
        },
        {
          id: 'text-to-pdf',
          title: 'Text to PDF',
          description: 'Create a PDF from text',
          href: '/convert?mode=text-to-pdf',
          icon: Type,
          iconColor: 'text-primary bg-primary/10 border-primary/20',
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
          href: '/convert?mode=slides-to-pdf',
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
          id: 'redact-pdf',
          title: 'Redact PDF',
          description: 'Mark and remove sensitive page regions',
          href: '/editor?tool=redact',
          icon: ShieldCheck,
          iconColor: 'text-primary bg-primary/10 border-primary/20',
        },
        {
          id: 'sanitize-pdf',
          title: 'Remove Metadata',
          description: 'Clear document properties',
          href: '/tools/sanitize-pdf',
          icon: FileMinus,
          iconColor: 'text-primary bg-primary/10 border-primary/20',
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
          description: 'Open with the current password and save a copy',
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
    {
      title: 'Batch Hub & Advanced Tools',
      tools: [
        {
          id: 'inspect-pdf',
          title: 'Inspect PDF',
          description: 'Review PDF structure and accessibility indicators',
          href: '/tools/inspect-pdf',
          icon: FileText,
          iconColor: 'text-primary bg-primary/10 border-primary/20',
        },
        {
          id: 'batch-processing',
          title: 'Batch Processing Hub',
          description: 'Mass compress, watermark, rotate, protect & merge files into a ZIP archive',
          href: '/batch',
          icon: FolderArchive,
          iconColor: 'text-primary bg-primary/10 border-primary/20',
        },
        {
          id: 'visual-diff-compare',
          title: 'Visual Diff & Compare',
          description: 'Side-by-side synchronized document revision comparison with word-level diff',
          href: '/compare',
          icon: GitCompare,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
        },
        {
          id: 'acroforms-builder',
          title: 'AcroForms & Form Builder',
          description: 'Build and fill interactive PDF forms, export/import JSON and CSV',
          href: '/forms',
          icon: CheckSquare,
          iconColor: 'text-teal-500 bg-teal-500/10 border-teal-500/20',
        },
      ],
    },
    {
      title: 'Image Studio & Optimization',
      viewAllHref: '/image',
      tools: [
        {
          id: 'compress-image',
          title: 'Compress Image',
          description: 'Reduce image file size while maintaining high visual quality',
          href: '/image?tool=compress',
          icon: Minimize2,
          iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
        },
        {
          id: 'resize-image',
          title: 'Resize Image',
          description: 'Scale width and height by exact pixels or percentage with aspect lock',
          href: '/image?tool=resize',
          icon: Maximize2,
          iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
        },
        {
          id: 'crop-image',
          title: 'Crop Image',
          description: 'Crop images with 1:1, 16:9, and custom aspect ratio presets',
          href: '/image?tool=crop',
          icon: Crop,
          iconColor: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
        },
        {
          id: 'convert-image',
          title: 'Convert Image Format',
          description: 'Convert images to WebP, PNG, or JPEG format in bulk',
          href: '/image?tool=convert',
          icon: ImageIcon,
          iconColor: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
        },
        {
          id: 'rotate-image',
          title: 'Rotate & Flip Image',
          description: 'Turn images 90°, mirror horizontally/vertically, or fine-rotate',
          href: '/image?tool=rotate',
          icon: RotateCw,
          iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        },
        {
          id: 'watermark-image',
          title: 'Watermark Image',
          description: 'Apply copyright text, stamps, and logos across your images',
          href: '/image?tool=watermark',
          icon: Stamp,
          iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
        },
      ],
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 sm:space-y-7 text-foreground">
      {/* 1. Hero Banner: Matching website card theme in both light and dark mode */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-card min-h-62.5 sm:min-h-70 lg:min-h-75 w-full flex items-center shadow-2xs transition-colors">
        {/* Ambient Glow Backdrop */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none z-0" />

        {/* 3D Glass Artwork with smooth mask feathering */}
        <div className="absolute inset-y-0 right-0 w-full md:w-3/5 lg:w-[54%] h-full pointer-events-none select-none">
          <img
            src="/hero-tools-light.webp"
            alt="Folix Document Tools"
            className="w-full h-full object-cover object-center md:object-right dark:hidden mask-[linear-gradient(to_right,transparent_0%,black_30%)] opacity-95"
          />
          <img
            src="/hero-tools.webp"
            alt="Folix Document Tools"
            className="w-full h-full object-cover object-center md:object-right hidden dark:block mask-[linear-gradient(to_right,transparent_0%,black_30%)] opacity-95"
          />
        </div>

        {/* Seamless Linear Gradient Overlays */}
        <div className="absolute inset-0 bg-linear-to-r from-card via-card/95 sm:via-card/85 via-40% to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-linear-to-t from-card/90 via-transparent to-transparent pointer-events-none md:hidden" />

        {/* Banner Content Container */}
        <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 flex items-center justify-between">
          {/* Left Text */}
          <div className="max-w-xl space-y-3.5 sm:space-y-4">
            <div className="text-[11px] font-bold tracking-[0.2em] text-primary uppercase select-none">
              ALL TOOLS & UTILITIES
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[42px] font-extrabold tracking-tight text-foreground leading-[1.12]">
                Everything you need.<br />
                In one private <span className="text-primary">toolkit.</span>
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md leading-relaxed font-normal">
                High-performance document utilities to convert, merge, split, sign, organize, compare and edit PDFs and Office documents without uploading files to any server.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Categorized Tool Sections matching Home Page design */}
      <div className="space-y-6 sm:space-y-7">
        {toolCategories.map((cat) => {
          const sectionId = cat.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          return (
            <div key={cat.title} id={sectionId} className="space-y-3 scroll-mt-20">
              {/* Category Header with Title & View All */}
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">
                  {cat.title}
                </h2>
                {cat.viewAllHref && (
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
                      className="p-3.5 sm:p-4 rounded-lg bg-card border border-border hover:border-border-strong hover:shadow-xs transition-all flex items-center justify-between gap-3 group cursor-pointer"
                    >
                      {/* Left Icon Container & Texts */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-md flex items-center justify-center border shrink-0 transition-transform group-hover:scale-105 ${tool.iconColor}`}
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
