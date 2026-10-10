'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  PenLine,
  Repeat,
  Files,
  PenTool,
  Scissors,
  Minimize2,
  Layers,
  ScanText,
  ShieldCheck,
  Stamp,
  FileOutput,
  MoreHorizontal,
  FileText,
  Clock,
  ArrowRight,
  MoreVertical,
  Star,
  Trash2,
  ExternalLink,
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

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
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
    // Generate/load document buffer
    const blank = await createBlankPdf({
      pageCount: item.pageCount || 4,
      title: item.name.replace(/\.pdf$/i, ''),
    });
    await loadDocument(blank, item.name);
    router.push('/editor');
  };

  // 4 Featured Action Cards matching screenshot
  const featuredCards = [
    {
      title: 'Edit PDF',
      description: 'Modify text, images and pages',
      href: '/editor',
      icon: PenLine,
      bgGradient: 'from-[#7C6CFF] to-[#6855FA]',
    },
    {
      title: 'Convert PDF',
      description: 'To Word, Excel, PPT, Images and more',
      href: '/convert',
      icon: Repeat,
      bgGradient: 'from-[#10B981] to-[#059669]',
    },
    {
      title: 'Merge PDF',
      description: 'Combine multiple PDF files',
      href: '/tools/merge-pdf',
      icon: Files,
      bgGradient: 'from-[#F59E0B] to-[#D97706]',
    },
    {
      title: 'Sign PDF',
      description: 'Add digital signatures',
      href: '/sign',
      icon: PenTool,
      bgGradient: 'from-[#0EA5E9] to-[#0284C7]',
    },
  ];

  // Popular Tools Row matching screenshot
  const popularTools = [
    {
      name: 'Split PDF',
      href: '/tools/split-pdf',
      icon: Scissors,
      iconColor: 'text-pink-500 bg-pink-500/10 dark:text-pink-400 dark:bg-pink-500/15',
    },
    {
      name: 'Compress PDF',
      href: '/tools/compress-pdf',
      icon: Minimize2,
      iconColor: 'text-sky-500 bg-sky-500/10 dark:text-sky-400 dark:bg-sky-500/15',
    },
    {
      name: 'Organize Pages',
      href: '/organize',
      icon: Layers,
      iconColor: 'text-emerald-500 bg-emerald-500/10 dark:text-emerald-400 dark:bg-emerald-500/15',
    },
    {
      name: 'OCR (Scan & OCR)',
      href: '/ocr',
      icon: ScanText,
      iconColor: 'text-blue-500 bg-blue-500/10 dark:text-blue-400 dark:bg-blue-500/15',
    },
    {
      name: 'Protect PDF',
      href: '/tools/protect-pdf',
      icon: ShieldCheck,
      iconColor: 'text-indigo-500 bg-indigo-500/10 dark:text-indigo-400 dark:bg-indigo-500/15',
    },
    {
      name: 'Add Watermark',
      href: '/tools/watermark-pdf',
      icon: Stamp,
      iconColor: 'text-amber-500 bg-amber-500/10 dark:text-amber-400 dark:bg-amber-500/15',
    },
    {
      name: 'Compare PDF',
      href: '/tools/inspect-pdf',
      icon: FileOutput,
      iconColor: 'text-violet-500 bg-violet-500/10 dark:text-violet-400 dark:bg-violet-500/15',
    },
    {
      name: 'More Tools',
      href: '/tools',
      icon: MoreHorizontal,
      iconColor: 'text-slate-500 bg-slate-500/10 dark:text-slate-400 dark:bg-slate-500/15',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Greeting & Welcome */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Hello, Welcome back!
        </h1>
        <p className="text-sm text-muted-foreground">
          Your documents. Your control. Edit, convert, sign and secure PDFs in one place.
        </p>
      </div>

      {/* 4 Featured Action Cards (Screenshot style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {featuredCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              href={card.href}
              className={`p-5 rounded-2xl bg-gradient-to-br ${card.bgGradient} text-white shadow-sm hover:shadow-md transition-all duration-200 group flex flex-col justify-between min-h-[140px]`}
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white transition-transform group-hover:scale-105">
                  <Icon className="w-5 h-5 stroke-[2.2]" />
                </div>
                <ArrowRight className="w-4 h-4 opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </div>

              <div className="space-y-1 mt-4">
                <h3 className="font-bold text-base tracking-tight">{card.title}</h3>
                <p className="text-xs text-white/80 line-clamp-1">{card.description}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Compact DropZone */}
      <div className="pt-1">
        <DropZone
          onFilesSelected={handleFilesSelected}
          title="Open PDF or drag and drop to start editing"
          subtitle="Processed 100% locally with zero server upload"
          compact={true}
        />
      </div>

      {/* Popular Tools Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground">Popular Tools</h2>
          <Link
            href="/tools"
            className="text-xs font-semibold text-[#7C6CFF] hover:underline flex items-center gap-1"
          >
            <span>See All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {popularTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.name}
                href={tool.href}
                className="p-3 rounded-xl border border-border bg-card hover:border-[#7C6CFF]/50 hover:bg-muted/40 transition-all flex flex-col items-center text-center gap-2 group shadow-sm"
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center ${tool.iconColor} transition-transform group-hover:scale-105`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-foreground leading-tight line-clamp-1">
                  {tool.name}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent Files Section */}
      <div id="recent-files" className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground">Recent Files</h2>
          <Link
            href="/tools"
            className="text-xs font-semibold text-[#7C6CFF] hover:underline flex items-center gap-1"
          >
            <span>See All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="border border-border rounded-xl bg-card overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground font-semibold border-b border-border">
                <tr>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Size</th>
                  <th className="py-3 px-4 hidden md:table-cell">Modified</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentFiles.map((file) => (
                  <tr
                    key={file.id}
                    onClick={() => handleOpenRecentFile(file)}
                    className="hover:bg-muted/40 cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center flex-shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="font-semibold text-foreground group-hover:text-[#7C6CFF] transition-colors block truncate">
                            {file.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground sm:hidden">
                            {formatFileSize(file.size)} • {file.modified}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground hidden sm:table-cell">
                      {formatFileSize(file.size)}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground hidden md:table-cell">
                      {file.modified}
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => toggleStar(file.id)}
                          className="p-1 rounded text-muted-foreground hover:text-amber-500 transition-colors"
                          title={file.isStarred ? 'Unstar' : 'Star'}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              file.isStarred ? 'fill-amber-500 text-amber-500' : ''
                            }`}
                          />
                        </button>
                        <button
                          onClick={() => handleOpenRecentFile(file)}
                          className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors"
                          title="Open in Editor"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => removeFile(file.id)}
                          className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors"
                          title="Remove from history"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
