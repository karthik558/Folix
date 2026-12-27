'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import type { IconType } from 'react-icons';
import {
  FaCodeCompare,
  FaComment,
  FaCompress,
  FaCopy,
  FaCropSimple,
  FaEraser,
  FaExpand,
  FaFileExcel,
  FaFileExport,
  FaFileImage,
  FaFileLines,
  FaFilePowerpoint,
  FaFileWord,
  FaFileZipper,
  FaFont,
  FaHashtag,
  FaHighlighter,
  FaImage,
  FaLayerGroup,
  FaLink,
  FaLock,
  FaMagnifyingGlass,
  FaPenToSquare,
  FaRotateRight,
  FaScissors,
  FaShapes,
  FaShieldHalved,
  FaSignature,
  FaSquareCheck,
  FaStamp,
  FaTextHeight,
  FaTrashCan,
  FaUnlock,
} from 'react-icons/fa6';

interface ToolItem {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: IconType;
}

interface CategorySection {
  title: string;
  viewAllHref?: string;
  tools: ToolItem[];
}

export default function AllToolsPage() {
  const [query, setQuery] = React.useState('');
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
          icon: FaPenToSquare,
        },
        {
          id: 'watermark-pdf',
          title: 'Watermark PDF',
          description: 'Add a text watermark to every page',
          href: '/tools/watermark-pdf',
          icon: FaStamp,
        },
        {
          id: 'annotate-pdf',
          title: 'Annotate PDF',
          description: 'Highlight, comment and draw',
          href: '/editor?tool=highlight',
          icon: FaHighlighter,
        },
        {
          id: 'add-text',
          title: 'Add Text',
          description: 'Insert and edit text anywhere',
          href: '/editor?tool=text',
          icon: FaFont,
        },
        {
          id: 'add-images',
          title: 'Add Images',
          description: 'Insert and edit images in your PDF',
          href: '/editor?tool=stamp',
          icon: FaImage,
        },
        {
          id: 'add-links',
          title: 'Add Links',
          description: 'Place clickable web links',
          href: '/editor?tool=link',
          icon: FaLink,
        },
        {
          id: 'compare-pdfs',
          title: 'Compare PDFs',
          description: 'Find differences between files',
          href: '/compare',
          icon: FaCodeCompare,
        },
        {
          id: 'add-comments',
          title: 'Add Comments',
          description: 'Place visible notes on a page',
          href: '/editor?tool=comment',
          icon: FaComment,
        },
        {
          id: 'add-shapes',
          title: 'Add Shapes',
          description: 'Draw rectangles around content',
          href: '/editor?tool=rectangle',
          icon: FaShapes,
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
          icon: FaCopy,
        },
        {
          id: 'split-pdf',
          title: 'Split PDF',
          description: 'Split into multiple files',
          href: '/tools/split-pdf',
          icon: FaScissors,
        },
        {
          id: 'reorder-pages',
          title: 'Reorder Pages',
          description: 'Drag and drop page sorting',
          href: '/organize',
          icon: FaLayerGroup,
        },
        {
          id: 'extract-pages',
          title: 'Extract Pages',
          description: 'Extract selected pages to new document',
          href: '/tools/extract-pages',
          icon: FaFileExport,
        },
        {
          id: 'rotate-pages',
          title: 'Rotate Pages',
          description: 'Rotate 90, 180 or 270 degrees',
          href: '/tools/rotate-pdf',
          icon: FaRotateRight,
        },
        {
          id: 'delete-pages',
          title: 'Delete Pages',
          description: 'Remove pages permanently',
          href: '/tools/delete-pages',
          icon: FaTrashCan,
        },
        {
          id: 'crop-pages',
          title: 'Crop Pages',
          description: 'Adjust page boundaries and margins',
          href: '/tools/crop-pages',
          icon: FaCropSimple,
        },
        {
          id: 'add-page-numbers',
          title: 'Add Page Numbers',
          description: 'Page numbers, stamps and headers',
          href: '/tools/page-numbers',
          icon: FaHashtag,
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
          icon: FaFileWord,
        },
        {
          id: 'pdf-to-excel',
          title: 'PDF to Excel',
          description: 'Extract tables & structured data to Excel (xlsx)',
          href: '/convert?mode=pdf-to-excel',
          icon: FaFileExcel,
        },
        {
          id: 'pdf-to-pptx',
          title: 'PDF to PowerPoint',
          description: 'Create one image slide per PDF page',
          href: '/convert?mode=pdf-to-pptx',
          icon: FaFilePowerpoint,
        },
        {
          id: 'pdf-to-images',
          title: 'PDF to Images',
          description: 'Export each page as a PNG in a ZIP archive',
          href: '/convert?mode=pdf-to-images',
          icon: FaFileImage,
        },
        {
          id: 'images-to-pdf',
          title: 'Images to PDF',
          description: 'Combine JPG, PNG, WebP images into a PDF',
          href: '/tools/images-to-pdf',
          icon: FaImage,
        },
        {
          id: 'pdf-to-text',
          title: 'PDF to Text',
          description: 'Extract selectable text',
          href: '/convert?mode=pdf-to-text',
          icon: FaFileLines,
        },
        {
          id: 'text-to-pdf',
          title: 'Text to PDF',
          description: 'Create a PDF from text',
          href: '/convert?mode=text-to-pdf',
          icon: FaFont,
        },
        {
          id: 'word-to-pdf',
          title: 'Word to PDF',
          description: 'Create high-quality PDF from Word documents',
          href: '/convert?mode=word-to-pdf',
          icon: FaFileWord,
        },
        {
          id: 'excel-to-pdf',
          title: 'Excel to PDF',
          description: 'Convert spreadsheets and CSV to PDF reports',
          href: '/convert?mode=excel-to-pdf',
          icon: FaFileExcel,
        },
        {
          id: 'pptx-to-pdf',
          title: 'PowerPoint to PDF',
          description: 'Export slides to PDF with high quality',
          href: '/convert?mode=slides-to-pdf',
          icon: FaFilePowerpoint,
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
          icon: FaSignature,
        },
        {
          id: 'redact-pdf',
          title: 'Redact PDF',
          description: 'Mark and remove sensitive page regions',
          href: '/editor?tool=redact',
          icon: FaShieldHalved,
        },
        {
          id: 'sanitize-pdf',
          title: 'Remove Metadata',
          description: 'Clear document properties',
          href: '/tools/sanitize-pdf',
          icon: FaEraser,
        },
        {
          id: 'protect-pdf',
          title: 'Protect PDF',
          description: 'Encrypt with AES-256 and restrict permissions',
          href: '/tools/protect-pdf',
          icon: FaLock,
        },
        {
          id: 'unlock-pdf',
          title: 'Unlock PDF',
          description: 'Open with the current password and save a copy',
          href: '/tools/unlock-pdf',
          icon: FaUnlock,
        },
        {
          id: 'compress-pdf',
          title: 'Compress PDF',
          description: 'Reduce file size while preserving document quality',
          href: '/tools/compress-pdf',
          icon: FaCompress,
        },
        {
          id: 'ocr-pdf',
          title: 'OCR (Scan & OCR)',
          description: 'Recognize text from scanned PDFs & images',
          href: '/ocr',
          icon: FaTextHeight,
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
          icon: FaMagnifyingGlass,
        },
        {
          id: 'batch-processing',
          title: 'Batch Processing Hub',
          description: 'Mass compress, watermark, rotate, protect & merge files into a ZIP archive',
          href: '/batch',
          icon: FaFileZipper,
        },
        {
          id: 'visual-diff-compare',
          title: 'Visual Diff & Compare',
          description: 'Side-by-side synchronized document revision comparison with word-level diff',
          href: '/compare',
          icon: FaCodeCompare,
        },
        {
          id: 'acroforms-builder',
          title: 'AcroForms & Form Builder',
          description: 'Build and fill interactive PDF forms, export/import JSON and CSV',
          href: '/forms',
          icon: FaSquareCheck,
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
          icon: FaCompress,
        },
        {
          id: 'resize-image',
          title: 'Resize Image',
          description: 'Scale width and height by exact pixels or percentage with aspect lock',
          href: '/image?tool=resize',
          icon: FaExpand,
        },
        {
          id: 'crop-image',
          title: 'Crop Image',
          description: 'Crop images with 1:1, 16:9, and custom aspect ratio presets',
          href: '/image?tool=crop',
          icon: FaCropSimple,
        },
        {
          id: 'convert-image',
          title: 'Convert Image Format',
          description: 'Convert images to WebP, PNG, or JPEG format in bulk',
          href: '/image?tool=convert',
          icon: FaImage,
        },
        {
          id: 'rotate-image',
          title: 'Rotate & Flip Image',
          description: 'Turn images 90°, mirror horizontally/vertically, or fine-rotate',
          href: '/image?tool=rotate',
          icon: FaRotateRight,
        },
        {
          id: 'watermark-image',
          title: 'Watermark Image',
          description: 'Apply copyright text, stamps, and logos across your images',
          href: '/image?tool=watermark',
          icon: FaStamp,
        },
      ],
    },
  ];
  const categories = toolCategories.map(category => ({
    ...category,
    tools: category.tools.filter(tool => (tool.title + ' ' + tool.description).toLowerCase().includes(query.trim().toLowerCase())),
  })).filter(category => category.tools.length);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 sm:space-y-7 text-foreground">
      <div className="catalog-title">
        <h1>All tools</h1>
        <input type="search" aria-label="Filter tools" value={query} onChange={event => setQuery(event.target.value)} placeholder="Filter tools by name or task" />
      </div>
      {!categories.length && <p role="status">No matching tools. <button className="text-primary" onClick={() => setQuery('')}>Clear search</button></p>}

      {/* 2. Categorized Tool Sections matching Home Page design */}
      <div className="space-y-6 sm:space-y-7">
        {categories.map((cat) => {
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
              <div className="catalog-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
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
                          className={`w-9 h-9 rounded-md flex items-center justify-center border shrink-0 text-primary bg-secondary`}
                        >
                          <Icon aria-hidden="true" className="size-[18px]" />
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
