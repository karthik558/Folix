'use client';

import React, { useState } from 'react';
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
  Lock,
  FileText,
  Clock,
  ArrowRight,
  Star,
  Trash2,
  ExternalLink,
  Plus,
  Search,
  UploadCloud,
  FilePlus,
  FolderOpen,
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

  // Acrobat-style Quick Tools: Clean, restrained, professional
  const quickTools = [
    {
      title: 'Edit PDF',
      description: 'Add text, images & annotations',
      href: '/editor',
      icon: PenLine,
    },
    {
      title: 'Combine Files',
      description: 'Merge multiple PDFs together',
      href: '/tools/merge-pdf',
      icon: Files,
    },
    {
      title: 'Organize Pages',
      description: 'Reorder, rotate & delete pages',
      href: '/organize',
      icon: Layers,
    },
    {
      title: 'Convert PDF',
      description: 'To and from Word, Excel, Images',
      href: '/convert',
      icon: Repeat,
    },
    {
      title: 'Compress PDF',
      description: 'Reduce file size efficiently',
      href: '/tools/compress-pdf',
      icon: Minimize2,
    },
    {
      title: 'Fill & Sign',
      description: 'Add signatures & fill forms',
      href: '/sign',
      icon: PenTool,
    },
  ];

  const filteredRecentFiles = recentFiles
    .filter((f) => (activeTab === 'starred' ? f.isStarred : true))
    .filter((f) => f.name.toLowerCase().includes(filterQuery.toLowerCase()));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Section: "Your documents" with Quick Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Your documents
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Edit, convert, organize, sign and secure your PDF files in one place.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="cursor-pointer px-3.5 py-1.5 rounded-md bg-[#C56848] hover:bg-[#AD563A] text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors">
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Open PDF</span>
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleFilesSelected(Array.from(e.target.files));
              }}
            />
          </label>

          <button
            onClick={handleCreateNewDoc}
            className="px-3 py-1.5 rounded-md bg-card hover:bg-secondary border border-border text-foreground text-xs font-medium transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Create PDF</span>
          </button>
        </div>
      </div>

      {/* Quick Tools Grid: Clean Acrobat style */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Quick Tools
          </h2>
          <Link
            href="/tools"
            className="text-xs text-[#C56848] hover:text-[#AD563A] font-medium transition-colors"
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
                className="p-3.5 rounded-lg bg-card border border-border hover:border-[#DDD8CE] dark:hover:border-[#59554E] hover:shadow-xs transition-all flex flex-col items-start gap-2.5 group"
              >
                <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center text-foreground group-hover:bg-[#F5E6DE] group-hover:text-[#C56848] dark:group-hover:bg-[#3E2B25] dark:group-hover:text-[#E88C6E] transition-colors">
                  <Icon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="text-xs font-medium text-foreground group-hover:text-[#C56848] dark:group-hover:text-[#E88C6E] transition-colors">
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

      {/* DropZone Section: Solid, clean, no transparent bleed */}
      <div className="rounded-lg bg-card border border-border p-4">
        <DropZone
          onFilesSelected={handleFilesSelected}
          title="Drag and drop a PDF file here to open"
          subtitle="Processed 100% locally in your browser with zero server upload"
          compact={true}
        />
      </div>

      {/* Recent Documents Table: Professional Desktop List */}
      <div id="recent-files" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Recent Documents</h2>
            <div className="flex items-center border border-border rounded-md bg-secondary/50 p-0.5 text-xs">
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
              className="w-full pl-8 pr-3 py-1.5 rounded-md bg-card border border-border text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-[#C56848]"
            />
          </div>
        </div>

        {/* Table View */}
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          {filteredRecentFiles.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
              <FileText className="w-8 h-8 mx-auto text-muted-foreground/50 stroke-[1.5]" />
              <p>No recent documents found</p>
              <p className="text-[11px]">Open or create a PDF above to begin working</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-secondary/30 text-muted-foreground font-medium">
                    <th className="py-2.5 px-4 w-8"></th>
                    <th className="py-2.5 px-4">Document Name</th>
                    <th className="py-2.5 px-4 hidden sm:table-cell">Pages</th>
                    <th className="py-2.5 px-4 hidden md:table-cell">Size</th>
                    <th className="py-2.5 px-4 hidden lg:table-cell">Last Opened</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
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
                          <div className="w-6 h-6 rounded bg-secondary flex items-center justify-center text-[#C56848] flex-shrink-0">
                            <FileText className="w-3.5 h-3.5" />
                          </div>
                          <span className="font-medium text-foreground group-hover:text-[#C56848] transition-colors truncate max-w-xs sm:max-w-md">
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
