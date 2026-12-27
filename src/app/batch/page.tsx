'use client';

import { showNotice } from '@/components/common/AppDialog';
import { Dropdown } from '@/components/common/Dropdown';
import React, { useState } from 'react';
import Link from 'next/link';
import {
  Play,
  RotateCcw,
  Download,
  CheckCircle2,
  AlertCircle,
  Minimize2,
  ShieldCheck,
  Stamp,
  Layers,
  Trash2,
  RotateCw,
  Lock,
  FileText,
  X,
  FileCode,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { compressPdf } from '@/lib/pdf/compress';
import { sanitizePdfMetadata } from '@/lib/pdf/core';
import { addWatermark } from '@/lib/pdf/annotations';
import { mergePdfs, rotatePages } from '@/lib/pdf/organize';
import { protectPdf } from '@/lib/pdf/protect';
import { extractPdfPagesText } from '@/lib/pdf/compare';
import { fileToUint8Array, downloadBlob, downloadUint8Array, formatFileSize } from '@/lib/utils';
import { BatchItem } from '@/types/pdf';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

type BatchOperation =
  | 'compress'
  | 'sanitize'
  | 'watermark'
  | 'rotate'
  | 'protect'
  | 'merge'
  | 'extract-text';

export default function BatchPage() {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [operation, setOperation] = useState<BatchOperation>('compress');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [rotationAngle, setRotationAngle] = useState(90);
  const [batchPassword, setBatchPassword] = useState('folix123');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);

  const handleFilesSelected = (files: File[]) => {
    const newItems: BatchItem[] = files.map((file) => ({
      id: `batch_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      file,
      name: file.name,
      size: file.size,
      status: 'pending',
      progress: 0,
    }));
    setItems((prev) => [...prev, ...newItems]);
  };

  const handleLoadSampleFiles = async () => {
    try {
      const sampleNames = ['Invoice_October.pdf', 'Quarterly_Report.pdf', 'Terms_Of_Service.pdf'];
      const newItems: BatchItem[] = [];

      for (const name of sampleNames) {
        const doc = await PDFDocument.create();
        const page = doc.addPage([595, 842]);
        page.drawText(`FOLIX SAMPLE DOCUMENT\n\nTitle: ${name}\nDate: ${new Date().toDateString()}`, {
          x: 50,
          y: 750,
          size: 14,
          lineHeight: 20,
        });
        const bytes = await doc.save();
        const fakeFile = new File([bytes as any], name, { type: 'application/pdf' });

        newItems.push({
          id: `batch_${Date.now()}_${Math.random().toString(36).substring(7)}`,
          file: fakeFile,
          name: fakeFile.name,
          size: fakeFile.size,
          status: 'pending',
          progress: 0,
        });
      }

      setItems((prev) => [...prev, ...newItems]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleStartBatch = async () => {
    if (items.length === 0) return;
    setIsProcessing(true);
    setIsCancelled(false);

    if (operation === 'merge') {
      try {
        const buffers: Uint8Array[] = [];
        for (let i = 0; i < items.length; i++) {
          setItems((prev) =>
            prev.map((item, idx) =>
              idx === i ? { ...item, status: 'processing', progress: 50 } : item
            )
          );
          const bytes = await fileToUint8Array(items[i].file);
          buffers.push(bytes);
          setItems((prev) =>
            prev.map((item, idx) =>
              idx === i ? { ...item, status: 'completed', progress: 100 } : item
            )
          );
        }

        const merged = await mergePdfs(buffers);
        downloadUint8Array(merged, 'batch_merged_document.pdf');
      } catch (cause) {
        const err = cause instanceof Error ? cause : new Error(String(cause));
        console.error(err);
        showNotice('Failed to batch merge: ' + (err?.message || 'unknown error'));
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    // Process each file individually
    for (let i = 0; i < items.length; i++) {
      if (isCancelled) break;

      const item = items[i];
      setItems((prev) =>
        prev.map((it, idx) => (idx === i ? { ...it, status: 'processing', progress: 30 } : it))
      );

      try {
        const bytes = await fileToUint8Array(item.file);
        let outputBytes: Uint8Array;
        let outputName: string = item.name;

        if (operation === 'compress') {
          const res = await compressPdf(bytes, 'balanced');
          outputBytes = res.outputBytes;
        } else if (operation === 'sanitize') {
          outputBytes = await sanitizePdfMetadata(bytes);
        } else if (operation === 'watermark') {
          outputBytes = await addWatermark(bytes, { text: watermarkText });
        } else if (operation === 'rotate') {
          // Rotate all pages by rotationAngle
          const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
          const totalPages = doc.getPageCount();
          const rotationMap: Record<number, number> = {};
          for (let p = 0; p < totalPages; p++) {
            rotationMap[p] = rotationAngle;
          }
          outputBytes = await rotatePages(bytes, rotationMap);
        } else if (operation === 'protect') {
          outputBytes = await protectPdf(bytes, { userPassword: batchPassword });
        } else if (operation === 'extract-text') {
          const texts = await extractPdfPagesText(bytes);
          const combined = texts.join('\n\n--- Page Break ---\n\n');
          outputBytes = new TextEncoder().encode(combined);
          outputName = item.name.replace(/\.pdf$/i, '') + '.txt';
        } else {
          outputBytes = bytes;
        }

        setItems((prev) =>
          prev.map((it, idx) =>
            idx === i
              ? {
                  ...it,
                  status: 'completed',
                  progress: 100,
                  outputBytes,
                  outputName,
                }
              : it
          )
        );
      } catch (cause) {
        const err = cause instanceof Error ? cause : new Error(String(cause));
        setItems((prev) =>
          prev.map((it, idx) =>
            idx === i
              ? {
                  ...it,
                  status: 'error',
                  progress: 0,
                  error: err?.message || 'Processing failed',
                }
              : it
          )
        );
      }
    }

    setIsProcessing(false);
  };

  const handleDownloadAllZip = async () => {
    const completedItems = items.filter((it) => it.status === 'completed' && it.outputBytes);
    if (completedItems.length === 0) return;

    const zip = new JSZip();
    completedItems.forEach((it) => {
      if (it.outputBytes && it.outputName) {
        zip.file(it.outputName, it.outputBytes);
      }
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, `batch_${operation}_results.zip`);
  };

  const handleClearAll = () => {
    setItems([]);
  };

  const completedCount = items.filter((it) => it.status === 'completed').length;
  const errorCount = items.filter((it) => it.status === 'error').length;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Batch Processing Hub
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Apply bulk transformations to dozens of PDF documents at once. Fast, concurrent in-browser execution with single-click ZIP archive export.
          </p>
        </div>

        <button
          onClick={handleLoadSampleFiles}
          disabled={isProcessing}
          className="self-start sm:self-auto flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium cursor-pointer transition-colors shadow-xs"
        >
          <FileText className="w-3.5 h-3.5" />
          Load Sample Files
        </button>
      </div>

      {/* Operation Selection Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
        <button
          onClick={() => setOperation('compress')}
          className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
            operation === 'compress'
              ? 'border-primary bg-primary/10 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <Minimize2 className="w-5 h-5 text-primary mb-1.5" />
          <div className="font-semibold text-xs text-foreground">Compress</div>
          <div className="text-[11px] text-muted-foreground">Reduce size</div>
        </button>

        <button
          onClick={() => setOperation('watermark')}
          className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
            operation === 'watermark'
              ? 'border-primary bg-primary/10 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <Stamp className="w-5 h-5 text-primary mb-1.5" />
          <div className="font-semibold text-xs text-foreground">Watermark</div>
          <div className="text-[11px] text-muted-foreground">Stamp all pages</div>
        </button>

        <button
          onClick={() => setOperation('rotate')}
          className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
            operation === 'rotate'
              ? 'border-primary bg-primary/10 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <RotateCw className="w-5 h-5 text-primary mb-1.5" />
          <div className="font-semibold text-xs text-foreground">Rotate</div>
          <div className="text-[11px] text-muted-foreground">Batch 90°/180°/270°</div>
        </button>

        <button
          onClick={() => setOperation('protect')}
          className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
            operation === 'protect'
              ? 'border-primary bg-primary/10 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <Lock className="w-5 h-5 text-primary mb-1.5" />
          <div className="font-semibold text-xs text-foreground">Protect</div>
          <div className="text-[11px] text-muted-foreground">Encrypt passwords</div>
        </button>

        <button
          onClick={() => setOperation('sanitize')}
          className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
            operation === 'sanitize'
              ? 'border-primary bg-primary/10 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <ShieldCheck className="w-5 h-5 text-primary mb-1.5" />
          <div className="font-semibold text-xs text-foreground">Sanitize</div>
          <div className="text-[11px] text-muted-foreground">Strip metadata</div>
        </button>

        <button
          onClick={() => setOperation('extract-text')}
          className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
            operation === 'extract-text'
              ? 'border-primary bg-primary/10 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <FileText className="w-5 h-5 text-primary mb-1.5" />
          <div className="font-semibold text-xs text-foreground">Extract Text</div>
          <div className="text-[11px] text-muted-foreground">Output .txt files</div>
        </button>
      </div>

      {/* Operation Options Toolbar */}
      {operation === 'watermark' && (
        <div className="p-3.5 rounded-lg bg-card border border-border flex items-center gap-3">
          <label className="text-xs font-medium text-foreground">Watermark Stamp Text:</label>
          <input
            type="text"
            value={watermarkText}
            onChange={(e) => setWatermarkText(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary max-w-xs"
          />
        </div>
      )}

      {operation === 'rotate' && (
        <div className="p-3.5 rounded-lg bg-card border border-border flex items-center gap-3">
          <label className="text-xs font-medium text-foreground">Rotation Degree:</label>
          <Dropdown
            label="Rotation angle"
            value={rotationAngle}
            onValueChange={(value) => setRotationAngle(Number(value))}
            className="px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer"
            options={[
              { value: "90", label: "90° Clockwise" },
              { value: "180", label: "180° Flip" },
              { value: "270", label: "270° (90° Counter-Clockwise)" },
            ]}
          />
        </div>
      )}

      {operation === 'protect' && (
        <div className="p-3.5 rounded-lg bg-card border border-border flex items-center gap-3">
          <label className="text-xs font-medium text-foreground">Encryption Password:</label>
          <input
            type="password"
            value={batchPassword}
            onChange={(e) => setBatchPassword(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary max-w-xs"
          />
        </div>
      )}

      {/* Upload DropZone */}
      <DropZone
        onFilesSelected={handleFilesSelected}
        multiple={true}
        maxFiles={100}
        title="Drop multiple PDF documents to add to queue"
        subtitle="Up to 100 documents supported simultaneously with 100% private in-browser processing"
      />

      {/* Queue List & Progress */}
      {items.length > 0 && (
        <div className="space-y-4">
          {/* Queue Statistics Bar */}
          <div className="p-4 rounded-lg border border-border bg-card shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <span className="text-[11px] text-muted-foreground block">Queued Files</span>
                <span className="text-lg font-bold text-foreground">{items.length}</span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">Completed</span>
                <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {completedCount}
                </span>
              </div>
              {errorCount > 0 && (
                <div>
                  <span className="text-[11px] text-muted-foreground block">Failed</span>
                  <span className="text-lg font-bold text-rose-600 dark:text-rose-400">
                    {errorCount}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleClearAll}
                disabled={isProcessing}
                className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer transition-colors"
              >
                Clear Queue
              </button>

              {completedCount > 0 && (
                <button
                  onClick={handleDownloadAllZip}
                  className="px-3.5 py-1.5 rounded-lg border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download All as ZIP</span>
                </button>
              )}

              <button
                onClick={handleStartBatch}
                disabled={isProcessing}
                className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isProcessing ? 'Processing Queue...' : 'Run Batch Operation'}</span>
              </button>
            </div>
          </div>

          {/* Queue File Items */}
          <div className="space-y-2">
            {items.map((it) => (
              <div
                key={it.id}
                className="p-3 rounded-lg border border-border bg-card flex items-center justify-between gap-4 shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-foreground truncate">{it.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {formatFileSize(it.size)}
                    </div>
                  </div>
                </div>

                {/* Status indicator */}
                <div className="flex items-center gap-3 shrink-0">
                  {it.status === 'pending' && (
                    <span className="text-[11px] text-muted-foreground">Pending</span>
                  )}
                  {it.status === 'processing' && (
                    <span className="text-[11px] text-primary font-medium animate-pulse">
                      Processing...
                    </span>
                  )}
                  {it.status === 'completed' && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Done
                      </span>
                      {it.outputBytes && (
                        <button
                          onClick={() => downloadUint8Array(it.outputBytes!, it.outputName || it.name)}
                          className="p-1 rounded hover:bg-secondary text-primary cursor-pointer"
                          title="Download file"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                  {it.status === 'error' && (
                    <span className="text-[11px] text-rose-500 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> {it.error || 'Error'}
                    </span>
                  )}

                  {!isProcessing && (
                    <button
                      onClick={() => handleRemoveItem(it.id)}
                      className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
                      title="Remove from queue"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
