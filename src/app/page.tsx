'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  PenLine,
  Repeat,
  Files,
  PenTool,
  Minimize2,
  Layers,
  FileText,
  Star,
  Trash2,
  Plus,
  Search,
  FolderOpen,
  Presentation,
  Table,
  ScanText,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { usePdfStore } from '@/store/pdfStore';
import { useRecentFilesStore, RecentFileItem } from '@/store/recentFilesStore';
import { fileToUint8Array, formatFileSize } from '@/lib/utils';
import { createBlankPdf } from '@/lib/pdf/core';

export default function HomePage() {
  const router = useRouter();
  const { loadDocument } = usePdfStore();
  const { files: recentFiles, addFile, toggleStar, removeFile } = useRecentFilesStore();
  const [filterQuery, setFilterQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'starred'>('all');
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const name = file.name.toLowerCase();

    // Universal file format router
    if (name.endsWith('.docx') || name.endsWith('.doc') || name.endsWith('.txt') || name.endsWith('.md')) {
      router.push('/word');
      return;
    }
    if (name.endsWith('.pptx') || name.endsWith('.ppt')) {
      router.push('/powerpoint');
      return;
    }
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      router.push('/excel');
      return;
    }
    if (name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.webp')) {
      router.push('/ocr');
      return;
    }

    const bytes = await fileToUint8Array(file);
    await loadDocument(bytes, file.name);

    addFile({
      name: file.name,
      size: file.size,
      modified: 'Just now',
      pageCount: 1,
      isStarred: false,
    });

    router.push('/editor');
  };

  const handleOpenRecentFile = async (item: RecentFileItem) => {
    const blank = await createBlankPdf({
      pageCount: item.pageCount || 4,
      title: item.name.replace(/\.pdf$/i, ''),
    });
    await loadDocument(blank, item.name);
    router.push('/editor');
  };

  const handleCreateNewDoc = async () => {
    const blank = await createBlankPdf({ pageCount: 1, title: 'Untitled Document' });
    await loadDocument(blank, 'Untitled.pdf');
    router.push('/editor');
  };

  // Flagship Office Applications
  const officeSuites = [
    {
      title: 'Word Processor',
      subtitle: 'Documents, letters, proposals & OpenXML .docx',
      href: '/word',
      icon: FileText,
      badge: 'Word (DOCX)',
      badgeColor: 'text-blue-500 bg-blue-500/10',
      accentColor: 'border-l-4 border-l-blue-500',
    },
    {
      title: 'PowerPoint Slides',
      subtitle: '16:9 widescreen keynote decks & presentation mode',
      href: '/powerpoint',
      icon: Presentation,
      badge: 'Slides (PPTX)',
      badgeColor: 'text-orange-500 bg-orange-500/10',
      accentColor: 'border-l-4 border-l-orange-500',
    },
    {
      title: 'Excel Spreadsheets',
      subtitle: 'Formulas, financial ledgers, grids & .xlsx reports',
      href: '/excel',
      icon: Table,
      badge: 'Excel (XLSX)',
      badgeColor: 'text-emerald-500 bg-emerald-500/10',
      accentColor: 'border-l-4 border-l-emerald-500',
    },
    {
      title: 'PDF Studio',
      subtitle: 'Desktop PDF editor, annotations, stamps & true redactions',
      href: '/editor',
      icon: PenLine,
      badge: 'PDF Editor',
      badgeColor: 'text-primary bg-accent',
      accentColor: 'border-l-4 border-l-primary',
    },
  ];

  // Quick Tools
  const quickTools = [
    {
      title: 'Universal Converter',
      description: 'Word, Excel, PPT, Images & PDF',
      href: '/convert',
      icon: Repeat,
    },
    {
      title: 'OCR Image Scanner',
      description: 'Extract text & make searchable PDFs',
      href: '/ocr',
      icon: ScanText,
    },
    {
      title: 'Combine Files',
      description: 'Merge multiple documents into one',
      href: '/tools/merge-pdf',
      icon: Files,
    },
    {
      title: 'Organize Pages',
      description: 'Reorder, rotate & extract pages',
      href: '/organize',
      icon: Layers,
    },
    {
      title: 'Sign & Fill',
      description: 'Digital certificates & signatures',
      href: '/sign',
      icon: PenTool,
    },
    {
      title: 'Protect & Lock',
      description: 'Password locks & integrity seals',
      href: '/tools/protect-pdf',
      icon: Lock,
    },
  ];

  const filteredRecentFiles = isMounted
    ? recentFiles
        .filter((f) => (activeTab === 'starred' ? f.isStarred : true))
        .filter((f) => f.name.toLowerCase().includes(filterQuery.toLowerCase()))
    : [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-foreground">
      {/* Top Workspace Hero Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-accent text-primary border border-border">
              All-in-One Office Suite
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Folix Office & Document Studio
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-2xl">
            Create, edit, calculate, present, and convert Microsoft Word, PowerPoint, Excel, and PDF files directly in your browser with zero data retention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/word"
            className="px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium border border-border transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <FileText className="w-3.5 h-3.5 text-blue-500" />
            <span>New Doc</span>
          </Link>
          <Link
            href="/powerpoint"
            className="px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium border border-border transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <Presentation className="w-3.5 h-3.5 text-orange-500" />
            <span>New Slides</span>
          </Link>
          <Link
            href="/excel"
            className="px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium border border-border transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <Table className="w-3.5 h-3.5 text-emerald-500" />
            <span>New Sheet</span>
          </Link>
        </div>
      </div>

      {/* 4 Flagship Office Applications Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Core Office Applications
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {officeSuites.map((app) => {
            const Icon = app.icon;
            return (
              <Link
                key={app.title}
                href={app.href}
                className={`p-4 rounded-xl bg-card border border-border hover:border-border-strong hover:shadow-md transition-all flex flex-col justify-between gap-4 group ${app.accentColor}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-lg bg-secondary flex items-center justify-center text-foreground group-hover:bg-accent group-hover:text-primary transition-colors">
                      <Icon className="w-4 h-4 stroke-[2]" />
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-semibold ${app.badgeColor}`}>
                      {app.badge}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                      {app.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {app.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center text-xs font-medium text-primary gap-1 group-hover:translate-x-1 transition-transform">
                  <span>Open Application</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Quick Tools & Conversions */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Tools & Conversion Engines
          </h2>
          <Link
            href="/tools"
            className="text-xs text-primary hover:text-primary-hover font-medium transition-colors"
          >
            All tools &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.title}
                href={tool.href}
                className="p-3.5 rounded-lg bg-card border border-border hover:border-border-strong hover:shadow-2xs transition-all flex flex-col items-start gap-2.5 group"
              >
                <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center text-foreground group-hover:bg-accent group-hover:text-primary transition-colors">
                  <Icon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="text-xs font-medium text-foreground group-hover:text-primary transition-colors">
                    {tool.title}
                  </h3>
                  <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                    {tool.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Universal Drag & Drop Zone */}
      <DropZone
        onFilesSelected={handleFilesSelected}
        accept=".docx,.doc,.xlsx,.xls,.pptx,.ppt,.pdf,.png,.jpg,.jpeg,.webp,.csv,.txt"
        title="Drop any document, spreadsheet, presentation, image, or PDF here"
        subtitle="Word (.docx), Excel (.xlsx), PowerPoint (.pptx), Images, and PDF files automatically open in their native editor"
        buttonText="Open Any Document File"
        compact={true}
      />

      {/* Recent Documents Table: Sleek, un-boxed, professional */}
      <div id="recent-files" className="space-y-3 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Recent Documents</h2>
            <div className="flex items-center rounded-md bg-secondary p-0.5 text-xs">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  activeTab === 'all'
                    ? 'bg-card text-foreground font-medium shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                All Files
              </button>
              <button
                onClick={() => setActiveTab('starred')}
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  activeTab === 'starred'
                    ? 'bg-card text-foreground font-medium shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Starred
              </button>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Filter recent files..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-md bg-card border border-border text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-colors"
            />
          </div>
        </div>

        {/* Clean Table View */}
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          {filteredRecentFiles.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
              <FileText className="w-8 h-8 mx-auto text-muted-foreground/40 stroke-[1.5]" />
              <p>No recent documents found</p>
              <p className="text-[11px]">Open or create a PDF above to begin working</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-secondary/50 text-muted-foreground font-medium">
                    <th className="py-2.5 px-4 w-8"></th>
                    <th className="py-2.5 px-4">Document Name</th>
                    <th className="py-2.5 px-4 hidden sm:table-cell">Pages</th>
                    <th className="py-2.5 px-4 hidden md:table-cell">Size</th>
                    <th className="py-2.5 px-4 hidden lg:table-cell">Last Opened</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredRecentFiles.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-secondary/40 transition-colors group cursor-pointer"
                      onClick={() => handleOpenRecentFile(item)}
                    >
                      {/* Star Button */}
                      <td
                        className="py-2.5 px-4"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStar(item.id);
                        }}
                      >
                        <button
                          className={`p-1 rounded hover:bg-secondary transition-colors ${
                            item.isStarred ? 'text-amber-500' : 'text-muted-foreground/40 hover:text-muted-foreground'
                          }`}
                          title={item.isStarred ? 'Unstar' : 'Star'}
                        >
                          <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-amber-500' : ''}`} />
                        </button>
                      </td>

                      {/* File Name + Icon */}
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-6 h-6 rounded bg-secondary flex items-center justify-center text-primary shrink-0">
                            <FileText className="w-3.5 h-3.5" />
                          </div>
                          <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate max-w-xs sm:max-w-md">
                            {item.name}
                          </span>
                        </div>
                      </td>

                      {/* Page Count */}
                      <td className="py-2.5 px-4 text-muted-foreground hidden sm:table-cell">
                        {item.pageCount || 1} {item.pageCount === 1 ? 'page' : 'pages'}
                      </td>

                      {/* File Size */}
                      <td className="py-2.5 px-4 text-muted-foreground hidden md:table-cell font-mono text-[11px]">
                        {formatFileSize(item.size)}
                      </td>

                      {/* Modified Time */}
                      <td className="py-2.5 px-4 text-muted-foreground hidden lg:table-cell">
                        {item.modified}
                      </td>

                      {/* Row Actions */}
                      <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenRecentFile(item)}
                            className="px-2.5 py-1 rounded bg-secondary hover:bg-secondary/80 text-foreground text-[11px] font-medium transition-colors"
                          >
                            Open
                          </button>
                          <button
                            onClick={() => removeFile(item.id)}
                            className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            title="Remove from recent"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
