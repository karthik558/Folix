'use client';

import { showNotice } from '@/components/common/AppDialog';
import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  GitCompare,
  Upload,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  FileText,
  Eye,
  Columns,
  Layers,
  Link2,
  ArrowRight,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import {
  comparePdfDocuments,
  CompareResult,
  generateComparisonReport,
} from '@/lib/pdf/compare';
import { fileToUint8Array, downloadBlob } from '@/lib/utils';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export default function ComparePage() {
  const [fileA, setFileA] = useState<{ file: File; bytes: Uint8Array } | null>(null);
  const [fileB, setFileB] = useState<{ file: File; bytes: Uint8Array } | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [result, setResult] = useState<CompareResult | null>(null);
  const [activePage, setActivePage] = useState(1);
  const [viewMode, setViewMode] = useState<'side-by-side' | 'unified'>('side-by-side');
  const [isSyncScroll, setIsSyncScroll] = useState(true);

  const leftScrollRef = useRef<HTMLDivElement>(null);
  const rightScrollRef = useRef<HTMLDivElement>(null);
  const isScrollingRef = useRef(false);

  // Synchronized scrolling handler
  const handleScrollA = () => {
    if (!isSyncScroll || isScrollingRef.current) return;
    if (leftScrollRef.current && rightScrollRef.current) {
      isScrollingRef.current = true;
      rightScrollRef.current.scrollTop = leftScrollRef.current.scrollTop;
      requestAnimationFrame(() => {
        isScrollingRef.current = false;
      });
    }
  };

  const handleScrollB = () => {
    if (!isSyncScroll || isScrollingRef.current) return;
    if (leftScrollRef.current && rightScrollRef.current) {
      isScrollingRef.current = true;
      leftScrollRef.current.scrollTop = rightScrollRef.current.scrollTop;
      requestAnimationFrame(() => {
        isScrollingRef.current = false;
      });
    }
  };

  const handleSelectA = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setFileA({ file, bytes });
  };

  const handleSelectB = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setFileB({ file, bytes });
  };

  const handleRunComparison = async () => {
    if (!fileA || !fileB) return;
    setIsComparing(true);
    try {
      const res = await comparePdfDocuments(
        fileA.bytes,
        fileB.bytes,
        fileA.file.name,
        fileB.file.name
      );
      setResult(res);
      setActivePage(1);
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      console.error('Comparison error:', err);
      showNotice('Failed to compare documents: ' + (err?.message || 'unknown error'));
    } finally {
      setIsComparing(false);
    }
  };

  const handleLoadSample = async () => {
    setIsComparing(true);
    try {
      // Create Doc A
      const docA = await PDFDocument.create();
      const pageA1 = docA.addPage([600, 400]);
      pageA1.drawText(
        'FOLIX NON-DISCLOSURE AGREEMENT\n\n1. Definition: Confidential information includes all proprietary code, client accounts, financial records, and roadmap plans.\n2. Term: This agreement remains active for a duration of two (2) years from execution.\n3. Remedies: Breaches shall be settled exclusively in courts located in San Francisco, CA.',
        { x: 40, y: 340, size: 12, lineHeight: 18 }
      );
      const bytesA = await docA.save();

      // Create Doc B (Revised)
      const docB = await PDFDocument.create();
      const pageB1 = docB.addPage([600, 400]);
      pageB1.drawText(
        'FOLIX MUTUAL NON-DISCLOSURE AGREEMENT (REVISED)\n\n1. Definition: Confidential information includes all proprietary source code, partner accounts, audit reports, and AI model weights.\n2. Term: This agreement remains active for a duration of five (5) years from execution.\n3. Remedies: Breaches shall be settled by binding arbitration conducted in Dover, DE under AAA rules.',
        { x: 40, y: 340, size: 12, lineHeight: 18 }
      );
      const bytesB = await docB.save();

      const fakeFileA = new File([bytesA as any], 'NDA_Original_v1.0.pdf', { type: 'application/pdf' });
      const fakeFileB = new File([bytesB as any], 'NDA_Revised_v2.0.pdf', { type: 'application/pdf' });

      setFileA({ file: fakeFileA, bytes: bytesA });
      setFileB({ file: fakeFileB, bytes: bytesB });

      const res = await comparePdfDocuments(bytesA, bytesB, fakeFileA.name, fakeFileB.name);
      setResult(res);
      setActivePage(1);
    } catch (err) {
      console.error(err);
    } finally {
      setIsComparing(false);
    }
  };

  const handleDownloadReport = () => {
    if (!result) return;
    const reportText = generateComparisonReport(result);
    const blob = new Blob([reportText], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, `Comparison_Report_${Date.now()}.md`);
  };

  const handleReset = () => {
    setFileA(null);
    setFileB(null);
    setResult(null);
    setActivePage(1);
  };

  const curPageDiff = result?.pages[activePage - 1];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            PDF Visual Diff & Compare Tool
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Compare two PDF versions side-by-side with word-level diff, change metrics, and synchronized split-screen.
          </p>
        </div>

        {!result && (
          <button
            onClick={handleLoadSample}
            disabled={isComparing}
            className="self-start sm:self-auto flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium cursor-pointer transition-colors shadow-xs"
          >
            <FileText className="w-3.5 h-3.5" />
            Load Sample Revisions
          </button>
        )}

        {result && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadReport}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-medium cursor-pointer transition-colors shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-muted-foreground" />
              Export Report (.md)
            </button>
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-medium cursor-pointer transition-colors shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" />
              New Comparison
            </button>
          </div>
        )}
      </div>

      {/* Upload Screen */}
      {!result && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Document A */}
            <div className="flex flex-col space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Document A (Baseline / Original)
                </span>
                {fileA && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Ready: {fileA.file.name}
                  </span>
                )}
              </div>
              <DropZone
                onFilesSelected={handleSelectA}
                accept=".pdf"
                multiple={false}
                title={fileA ? fileA.file.name : 'Upload Baseline Document (A)'}
                subtitle="Drop original PDF file here"
                className="min-h-55"
              />
            </div>

            {/* Document B */}
            <div className="flex flex-col space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Document B (Modified / Revision)
                </span>
                {fileB && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Ready: {fileB.file.name}
                  </span>
                )}
              </div>
              <DropZone
                onFilesSelected={handleSelectB}
                accept=".pdf"
                multiple={false}
                title={fileB ? fileB.file.name : 'Upload Revised Document (B)'}
                subtitle="Drop modified PDF file here"
                className="min-h-55"
              />
            </div>
          </div>

          <div className="flex justify-center pt-2">
            <button
              onClick={handleRunComparison}
              disabled={!fileA || !fileB || isComparing}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium text-xs cursor-pointer shadow-xs transition-all ${
                fileA && fileB && !isComparing
                  ? 'bg-primary hover:bg-primary-hover text-primary-foreground'
                  : 'bg-muted text-muted-foreground cursor-not-allowed'
              }`}
            >
              <GitCompare className="w-4 h-4" />
              {isComparing ? 'Comparing Documents...' : 'Compare Versions Now'}
            </button>
          </div>
        </div>
      )}

      {/* Comparison Results Screen */}
      {result && curPageDiff && (
        <div className="space-y-4">
          {/* Top Metric Bar */}
          <div className="p-4 rounded-lg border border-border bg-card shadow-xs grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 items-center">
            <div>
              <div className="text-[11px] font-medium text-muted-foreground">Match Similarity</div>
              <div className="text-xl font-bold text-foreground flex items-center gap-1.5">
                {result.overallSimilarity}%
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    result.overallSimilarity > 90
                      ? 'bg-emerald-500'
                      : result.overallSimilarity > 70
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  }`}
                />
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-muted-foreground">Additions</div>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                +{result.totalAdditions} words
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-muted-foreground">Deletions</div>
              <div className="text-lg font-bold text-rose-600 dark:text-rose-400">
                -{result.totalDeletions} words
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-muted-foreground">Unchanged</div>
              <div className="text-lg font-semibold text-muted-foreground">
                {result.totalUnchanged} words
              </div>
            </div>

            {/* View Mode */}
            <div className="col-span-2 flex items-center justify-end gap-2">
              <div className="flex items-center bg-secondary/80 rounded-lg p-1 border border-border">
                <button
                  onClick={() => setViewMode('side-by-side')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                    viewMode === 'side-by-side'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Columns className="w-3.5 h-3.5" />
                  Side by Side
                </button>
                <button
                  onClick={() => setViewMode('unified')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                    viewMode === 'unified'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Unified Diff
                </button>
              </div>

              {viewMode === 'side-by-side' && (
                <button
                  onClick={() => setIsSyncScroll(!isSyncScroll)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    isSyncScroll
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:bg-secondary'
                  }`}
                  title="Synchronize scroll between both panes"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Sync Scroll
                </button>
              )}
            </div>
          </div>

          {/* Page Tabs */}
          {result.totalPagesCompared > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {result.pages.map((p) => (
                <button
                  key={p.pageNumber}
                  onClick={() => setActivePage(p.pageNumber)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-all flex items-center gap-2 ${
                    activePage === p.pageNumber
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-card border border-border hover:bg-secondary text-muted-foreground'
                  }`}
                >
                  <span>Page {p.pageNumber}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                      p.status === 'identical'
                        ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                        : p.status === 'modified'
                        ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                        : 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {p.similarity}%
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Diff Viewer Area */}
          {viewMode === 'side-by-side' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Document A Pane */}
              <div className="flex flex-col rounded-lg border border-border bg-card shadow-xs overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border bg-secondary/30 flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground truncate max-w-60">
                    {result.fileNameA}
                  </span>
                  <span className="text-[11px] text-rose-500 font-medium">
                    -{curPageDiff.deletions} deletions
                  </span>
                </div>
                <div
                  ref={leftScrollRef}
                  onScroll={handleScrollA}
                  className="p-5 h-125 overflow-y-auto font-mono text-xs leading-relaxed whitespace-pre-wrap select-text"
                >
                  {curPageDiff.wordsA.length === 0 ? (
                    <span className="text-muted-foreground italic">(Empty page in Document A)</span>
                  ) : (
                    curPageDiff.wordsA.map((w, idx) => (
                      <span
                        key={idx}
                        className={
                          w.type === 'removed'
                            ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 line-through rounded-xs px-0.5'
                            : ''
                        }
                      >
                        {w.text}{' '}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Document B Pane */}
              <div className="flex flex-col rounded-lg border border-border bg-card shadow-xs overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border bg-secondary/30 flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground truncate max-w-60">
                    {result.fileNameB}
                  </span>
                  <span className="text-[11px] text-emerald-500 font-medium">
                    +{curPageDiff.additions} additions
                  </span>
                </div>
                <div
                  ref={rightScrollRef}
                  onScroll={handleScrollB}
                  className="p-5 h-125 overflow-y-auto font-mono text-xs leading-relaxed whitespace-pre-wrap select-text"
                >
                  {curPageDiff.wordsB.length === 0 ? (
                    <span className="text-muted-foreground italic">(Empty page in Document B)</span>
                  ) : (
                    curPageDiff.wordsB.map((w, idx) => (
                      <span
                        key={idx}
                        className={
                          w.type === 'added'
                            ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-medium rounded-xs px-0.5'
                            : ''
                        }
                      >
                        {w.text}{' '}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Unified Diff View */
            <div className="rounded-lg border border-border bg-card shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 border-b border-border bg-secondary/30 flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Unified Comparison Stream — Page {activePage}
                </span>
                <span className="text-xs text-muted-foreground">
                  <span className="text-emerald-500 font-medium">+{curPageDiff.additions}</span> /{' '}
                  <span className="text-rose-500 font-medium">-{curPageDiff.deletions}</span>
                </span>
              </div>
              <div className="p-5 h-125 overflow-y-auto font-mono text-xs leading-relaxed whitespace-pre-wrap select-text">
                {curPageDiff.diffTokens.map((t, idx) => {
                  if (t.type === 'added') {
                    return (
                      <span
                        key={idx}
                        className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-medium rounded-xs px-0.5"
                      >
                        {t.text}{' '}
                      </span>
                    );
                  }
                  if (t.type === 'removed') {
                    return (
                      <span
                        key={idx}
                        className="bg-rose-500/20 text-rose-600 dark:text-rose-400 line-through rounded-xs px-0.5"
                      >
                        {t.text}{' '}
                      </span>
                    );
                  }
                  return <span key={idx}>{t.text} </span>;
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
