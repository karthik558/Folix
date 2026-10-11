'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Files,
  Layers,
  Repeat,
  Minimize2,
  PenTool,
  Plus,
  Star,
  Trash2,
  MoreVertical,
  ExternalLink,
  Presentation,
  Table,
  ScanText,
  Lock,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { useRecentFilesStore, RecentFileItem } from '@/store/recentFilesStore';
import { fileToUint8Array, formatFileSize } from '@/lib/utils';
import { createBlankPdf } from '@/lib/pdf/core';

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const quickTools = [
    {
      title: 'Edit PDF',
      description: 'Modify text, images and pages',
      href: '/editor',
      icon: FileText,
      iconColor: 'text-red-500 bg-red-500/10 border-red-500/20',
    },
    {
      title: 'Merge PDF',
      description: 'Combine multiple PDF files',
      href: '/tools/merge-pdf',
      icon: Files,
      iconColor: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
    },
    {
      title: 'Organize Pages',
      description: 'Reorder, rotate, remove pages',
      href: '/organize',
      icon: Layers,
      iconColor: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
    },
    {
      title: 'Convert PDF',
      description: 'To Word, Excel, PPT and more',
      href: '/convert',
      icon: Repeat,
      iconColor: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    },
    {
      title: 'Compress PDF',
      description: 'Reduce file size without losing quality',
      href: '/tools/compress-pdf',
      icon: Minimize2,
      iconColor: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
    },
    {
      title: 'Sign PDF',
      description: 'Add signatures and fill forms',
      href: '/sign',
      icon: PenTool,
      iconColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
    },
  ];

  const officeSuites = [
    {
      title: 'Word Processor',
      subtitle: 'Rich documents, letters, proposals & OpenXML .docx',
      href: '/word',
      icon: FileText,
      badge: 'DOCX',
      badgeColor: 'text-blue-600 dark:text-blue-400 bg-blue-500/10',
    },
    {
      title: 'PowerPoint Slides',
      subtitle: '16:9 widescreen keynote decks & presentation mode',
      href: '/powerpoint',
      icon: Presentation,
      badge: 'PPTX',
      badgeColor: 'text-orange-600 dark:text-orange-400 bg-orange-500/10',
    },
    {
      title: 'Excel Spreadsheets',
      subtitle: 'Formulas, financial ledgers, calculations & .xlsx sheets',
      href: '/excel',
      icon: Table,
      badge: 'XLSX',
      badgeColor: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    },
    {
      title: 'OCR Image Scanner',
      subtitle: 'Extract searchable text from photos and scans',
      href: '/ocr',
      icon: ScanText,
      badge: 'OCR',
      badgeColor: 'text-purple-600 dark:text-purple-400 bg-purple-500/10',
    },
  ];

  const filteredRecentFiles = isMounted
    ? recentFiles
        .filter((f) => (activeTab === 'starred' ? f.isStarred : true))
        .filter((f) => f.name.toLowerCase().includes(filterQuery.toLowerCase()))
    : [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-8 text-foreground">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelected(Array.from(e.target.files));
          }
        }}
      />

      {/* 1. Hero Banner: Warm Sunset Paper Aesthetic matching Screenshot */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-[#F6EFE7] via-[#F3EBE0] to-[#EBE0D2] dark:from-[#262420] dark:via-[#22201D] dark:to-[#1C1A17] p-6 sm:p-8 lg:p-10 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          {/* Left Text & Call to Actions */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-foreground leading-[1.15]">
                Your documents. Your control.
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground/90 max-w-lg leading-relaxed">
                Edit, convert, organize, sign, and protect your PDF files in one place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 transition-all hover:shadow-md cursor-pointer active:scale-[0.98]"
              >
                <FileText className="w-4 h-4" />
                <span>Open PDF</span>
              </button>

              <button
                onClick={handleCreateNewDoc}
                className="px-4 py-2.5 rounded-lg bg-card/90 hover:bg-card border border-border/90 text-foreground text-xs sm:text-sm font-semibold shadow-2xs flex items-center gap-2 transition-all hover:shadow-xs active:scale-[0.98]"
              >
                <Plus className="w-4 h-4 text-muted-foreground" />
                <span>Create PDF</span>
              </button>
            </div>
          </div>

          {/* Right Stylized 3D Layered Document Mockup Graphic matching Screenshot */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative w-64 h-44 sm:w-72 sm:h-48 group">
              {/* Back tilted card */}
              <div className="absolute top-2 right-2 w-52 h-40 rounded-xl bg-card/70 border border-border shadow-md transform rotate-6 transition-transform group-hover:rotate-8" />
              {/* Middle tilted card */}
              <div className="absolute top-1 right-6 w-52 h-40 rounded-xl bg-card/85 border border-border shadow-md transform rotate-2 transition-transform group-hover:rotate-3" />
              {/* Front Main Document Card */}
              <div className="absolute top-0 right-10 w-52 h-40 rounded-xl bg-card border border-border shadow-lg p-3.5 flex flex-col justify-between transform -rotate-3 transition-transform group-hover:-rotate-1">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold tracking-widest text-primary uppercase">FOLIX STUDIO</span>
                    <div className="w-2 h-2 rounded-full bg-primary/40" />
                  </div>
                  <div className="pt-1">
                    <div className="text-[12px] font-bold text-foreground leading-tight">Document Studio</div>
                    <div className="text-[8px] text-muted-foreground mt-0.5">Private Client-Side Processing</div>
                  </div>
                  <div className="space-y-1 pt-1.5 opacity-60">
                    <div className="h-1 bg-muted-foreground/30 rounded w-full" />
                    <div className="h-1 bg-muted-foreground/30 rounded w-4/5" />
                    <div className="h-1 bg-muted-foreground/30 rounded w-2/3" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-border/60 text-[8px] text-muted-foreground">
                  <span>Protected Document</span>
                  <span className="font-mono text-primary font-bold">100% Private</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Quick Tools Grid: 6 Distinctly Colored Cards matching Screenshot */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground tracking-tight">Quick Tools</h2>
          <Link
            href="/tools"
            className="text-xs font-semibold text-primary hover:text-primary-hover hover:underline transition-colors"
          >
            See All
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.title}
                href={tool.href}
                className="p-3.5 rounded-xl bg-card border border-border hover:border-border-strong hover:shadow-sm transition-all flex flex-col items-start gap-2.5 group cursor-pointer"
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-transform group-hover:scale-105 ${tool.iconColor}`}
                >
                  <Icon className="w-4 h-4 stroke-[2]" />
                </div>
                <div className="space-y-0.5">
                  <h3 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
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

      {/* 3. Core Office Applications Showcase */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground tracking-tight">Office Applications</h2>
          <span className="text-[11px] text-muted-foreground font-medium">Native editing & conversion</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {officeSuites.map((app) => {
            const Icon = app.icon;
            return (
              <Link
                key={app.title}
                href={app.href}
                className="p-4 rounded-xl bg-card border border-border hover:border-border-strong hover:shadow-xs transition-all flex flex-col justify-between gap-3 group cursor-pointer"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-foreground group-hover:text-primary transition-colors">
                      <Icon className="w-4 h-4 stroke-[2]" />
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold ${app.badgeColor}`}>
                      {app.badge}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                      {app.title}
                    </h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                      {app.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center text-[11px] font-semibold text-primary gap-1 group-hover:translate-x-1 transition-transform pt-1">
                  <span>Open App</span>
                  <ArrowRight className="w-3 h-3" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 4. Recent Files Table matching Reference Screenshot */}
      <div id="recent-files" className="space-y-3.5 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-foreground tracking-tight">Recent Files</h2>
            <div className="flex items-center rounded-lg bg-secondary p-0.5 text-xs">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'all'
                    ? 'bg-card text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                All Files
              </button>
              <button
                onClick={() => setActiveTab('starred')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'starred'
                    ? 'bg-card text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Starred
              </button>
            </div>
          </div>

          <Link
            href="/#recent-files"
            className="text-xs font-semibold text-primary hover:text-primary-hover hover:underline transition-colors self-start sm:self-auto"
          >
            See All
          </Link>
        </div>

        {/* Clean Table View matching Screenshot */}
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs">
          {filteredRecentFiles.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground space-y-2">
              <FileText className="w-8 h-8 mx-auto text-muted-foreground/40 stroke-[1.5]" />
              <p className="font-semibold text-foreground">No recent documents found</p>
              <p className="text-[11px]">Open or create a PDF above to begin working</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-secondary/30 text-muted-foreground font-semibold text-[11px]">
                    <th className="py-2.5 px-4">Name</th>
                    <th className="py-2.5 px-4 hidden sm:table-cell">Pages</th>
                    <th className="py-2.5 px-4 hidden md:table-cell">Size</th>
                    <th className="py-2.5 px-4 hidden lg:table-cell">Last Opened</th>
                    <th className="py-2.5 px-4 text-right w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredRecentFiles.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-secondary/40 transition-colors group cursor-pointer"
                      onClick={() => handleOpenRecentFile(item)}
                    >
                      {/* Name with Red PDF icon */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-md bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 shrink-0">
                            <FileText className="w-4 h-4 stroke-[1.8]" />
                          </div>
                          <span className="font-semibold text-foreground group-hover:text-primary transition-colors truncate max-w-xs sm:max-w-md">
                            {item.name}
                          </span>
                        </div>
                      </td>

                      {/* Page Count */}
                      <td className="py-3 px-4 text-muted-foreground hidden sm:table-cell font-medium">
                        {item.pageCount || 1} {item.pageCount === 1 ? 'page' : 'pages'}
                      </td>

                      {/* File Size */}
                      <td className="py-3 px-4 text-muted-foreground hidden md:table-cell font-mono text-[11px]">
                        {formatFileSize(item.size)}
                      </td>

                      {/* Last Opened */}
                      <td className="py-3 px-4 text-muted-foreground hidden lg:table-cell">
                        {item.modified}
                      </td>

                      {/* Row Actions: Star + More */}
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => toggleStar(item.id)}
                            className={`p-1 rounded hover:bg-secondary transition-colors ${
                              item.isStarred ? 'text-amber-500' : 'text-muted-foreground/40 hover:text-muted-foreground'
                            }`}
                            title={item.isStarred ? 'Unstar' : 'Star'}
                          >
                            <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-amber-500' : ''}`} />
                          </button>

                          <button
                            onClick={() => removeFile(item.id)}
                            className="p-1 rounded text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors"
                            title="Remove file"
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
