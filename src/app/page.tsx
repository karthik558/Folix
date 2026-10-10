'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  FileEdit,
  Layers,
  Split,
  Minimize2,
  PenTool,
  ScanText,
  EyeOff,
  FolderArchive,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Command,
  Plus,
  CheckCircle2,
  Lock,
  Cpu,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { usePdfStore } from '@/store/pdfStore';
import { fileToUint8Array } from '@/lib/utils';
import { createBlankPdf } from '@/lib/pdf/core';

export default function HomePage() {
  const router = useRouter();
  const { loadDocument } = usePdfStore();

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    await loadDocument(bytes, file.name);
    router.push('/editor');
  };

  const handleOpenBlankDoc = async () => {
    const blank = await createBlankPdf({ pageCount: 1, title: 'New Document' });
    await loadDocument(blank, 'Untitled.pdf');
    router.push('/editor');
  };

  const quickTools = [
    {
      title: 'Studio Editor',
      desc: 'Text overlays, shapes, drawings, stamps, annotations',
      icon: FileEdit,
      href: '/editor',
      color: 'bg-blue-600',
      badge: 'Flagship',
    },
    {
      title: 'Organize Pages',
      desc: 'Visual grid: reorder, rotate, delete, duplicate, split',
      icon: Layers,
      href: '/organize',
      color: 'bg-indigo-600',
      badge: 'P0 Core',
    },
    {
      title: 'Merge PDF',
      desc: 'Combine multiple documents into one in any order',
      icon: Layers,
      href: '/tools/merge-pdf',
      color: 'bg-violet-600',
      badge: 'Popular',
    },
    {
      title: 'Split & Extract',
      desc: 'Split by custom ranges or extract selected pages',
      icon: Split,
      href: '/tools/split-pdf',
      color: 'bg-purple-600',
      badge: 'Popular',
    },
    {
      title: 'Compress & Optimize',
      desc: 'Reduce file size with extreme or balanced presets',
      icon: Minimize2,
      href: '/tools/compress-pdf',
      color: 'bg-cyan-600',
      badge: 'Optimized',
    },
    {
      title: 'Sign & Certify',
      desc: 'Electronic signatures & cryptographic X.509 RSA seals',
      icon: PenTool,
      href: '/sign',
      color: 'bg-emerald-600',
      badge: 'PKI Ready',
    },
    {
      title: 'Client-Side OCR',
      desc: 'Optical character recognition with searchable PDF layer',
      icon: ScanText,
      href: '/ocr',
      color: 'bg-amber-600',
      badge: 'Local AI',
    },
    {
      title: 'True Redaction',
      desc: 'Irreversibly sanitize and destroy underlying text streams',
      icon: EyeOff,
      href: '/tools/redact-pdf',
      color: 'bg-rose-600',
      badge: 'Zero-Leak',
    },
  ];

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-16 lg:pt-20 lg:pb-24 border-b border-border">
        {/* Subtle Gradient Glow Behind Hero */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-gradient-to-tr from-blue-500/10 via-indigo-500/10 to-transparent blur-3xl pointer-events-none rounded-full" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-sm animate-in fade-in duration-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Desktop-Class Acrobat-Alternative • 100% Free & Open-Source</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-foreground max-w-4xl mx-auto leading-tight">
            The Professional PDF Studio That Respects Your{' '}
            <span className="bg-gradient-to-r from-blue-600 to-indigo-500 bg-clip-text text-transparent">
              Privacy.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Edit, merge, compress, sign, redact, and OCR documents directly inside your browser. No subscriptions, no page limits, and zero server uploads.
          </p>

          {/* Central File Dropzone Action */}
          <div className="max-w-2xl mx-auto pt-4">
            <DropZone
              onFilesSelected={handleFilesSelected}
              title="Drop any PDF here to start editing"
              subtitle="Files are processed 100% locally in browser memory"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs">
            <button
              onClick={handleOpenBlankDoc}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4 text-blue-500" />
              <span>Create Blank Document</span>
            </button>
            <Link
              href="/tools"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-semibold shadow-sm transition-colors"
            >
              <span>Explore All 20+ Tools</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
            </Link>
          </div>
        </div>
      </section>

      {/* Pinned & Frequently Used Operations */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Core Document Tools
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              High-performance PDF operations running with zero external network dependencies.
            </p>
          </div>
          <Link
            href="/tools"
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
          >
            <span>View All Tools Directory</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.title}
                href={tool.href}
                className="group p-5 rounded-3xl border border-border bg-card hover:border-blue-500/50 hover:bg-secondary/30 transition-all duration-200 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-0.5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-2xl ${tool.color} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary font-medium text-muted-foreground border border-border">
                      {tool.badge}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="font-semibold text-sm text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {tool.title}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                      {tool.desc}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground">
                  <span className="text-[11px] font-medium text-emerald-500 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Client-Side
                  </span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Security & Feature Matrix Banner */}
      <section className="py-12 bg-secondary/30 border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl border border-border bg-card space-y-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground">Complete Data Privacy</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Documents are processed exclusively in your browser memory. We maintain zero servers that store or inspect your private files.
              </p>
            </div>

            <div className="p-6 rounded-3xl border border-border bg-card space-y-2">
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Cpu className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground">WebAssembly Acceleration</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Powered by PDF.js, pdf-lib, and Tesseract.js. Runs multi-threaded rendering and cryptographic calculations without freezing the UI.
              </p>
            </div>

            <div className="p-6 rounded-3xl border border-border bg-card space-y-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <FolderArchive className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground">Multi-File Batch Workflows</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Compress, sanitize, watermark, and combine dozens of files simultaneously with automated ZIP archive bundling.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
