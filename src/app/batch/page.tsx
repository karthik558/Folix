'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FolderArchive,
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
  ArrowLeft,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { compressPdf } from '@/lib/pdf/compress';
import { sanitizePdfMetadata } from '@/lib/pdf/core';
import { addWatermark } from '@/lib/pdf/annotations';
import { mergePdfs } from '@/lib/pdf/organize';
import { fileToUint8Array, downloadBlob, downloadUint8Array, formatFileSize } from '@/lib/utils';
import { BatchItem } from '@/types/pdf';
import JSZip from 'jszip';

type BatchOperation = 'compress' | 'sanitize' | 'watermark' | 'merge';

export default function BatchPage() {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [operation, setOperation] = useState<BatchOperation>('compress');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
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

  const handleStartBatch = async () => {
    if (items.length === 0) return;
    setIsProcessing(true);
    setIsCancelled(false);

    if (operation === 'merge') {
      // Merge all items into a single file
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
      } catch (err: any) {
        console.error(err);
        alert('Failed to batch merge: ' + (err?.message || 'unknown error'));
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
        let outputName: string;

        if (operation === 'compress') {
          const res = await compressPdf(bytes, 'balanced');
          outputBytes = res.outputBytes;
          outputName = `compressed_${item.name}`;
        } else if (operation === 'sanitize') {
          outputBytes = await sanitizePdfMetadata(bytes);
          outputName = `sanitized_${item.name}`;
        } else if (operation === 'watermark') {
          outputBytes = await addWatermark(bytes, { text: watermarkText });
          outputName = `watermarked_${item.name}`;
        } else {
          outputBytes = bytes;
          outputName = item.name;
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
      } catch (err: any) {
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

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-foreground">
      {/* Back button */}
      <Link
        href="/tools"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to all tools</span>
      </Link>

      {/* Header */}
      <div className="pb-4 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          Batch Processing
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Apply mass transformations to dozens of PDF documents at once. Fast, concurrent in-browser execution with single-click ZIP archive export.
        </p>
      </div>

      {/* Operation Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        <button
          onClick={() => setOperation('compress')}
          className={`p-4 rounded-lg border text-left transition-all ${
            operation === 'compress'
              ? 'border-primary bg-accent/40 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <Minimize2 className="w-5 h-5 text-primary mb-2" />
          <div className="font-semibold text-xs text-foreground">Batch Compress</div>
          <div className="text-[11px] text-muted-foreground">Optimize streams & file size</div>
        </button>

        <button
          onClick={() => setOperation('sanitize')}
          className={`p-4 rounded-lg border text-left transition-all ${
            operation === 'sanitize'
              ? 'border-primary bg-accent/40 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <ShieldCheck className="w-5 h-5 text-primary mb-2" />
          <div className="font-semibold text-xs text-foreground">Batch Sanitize</div>
          <div className="text-[11px] text-muted-foreground">Strip author & metadata</div>
        </button>

        <button
          onClick={() => setOperation('watermark')}
          className={`p-4 rounded-lg border text-left transition-all ${
            operation === 'watermark'
              ? 'border-primary bg-accent/40 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <Stamp className="w-5 h-5 text-primary mb-2" />
          <div className="font-semibold text-xs text-foreground">Batch Watermark</div>
          <div className="text-[11px] text-muted-foreground">Stamp custom text on all files</div>
        </button>

        <button
          onClick={() => setOperation('merge')}
          className={`p-4 rounded-lg border text-left transition-all ${
            operation === 'merge'
              ? 'border-primary bg-accent/40 shadow-xs'
              : 'border-border bg-card hover:bg-secondary/40'
          }`}
        >
          <Layers className="w-5 h-5 text-primary mb-2" />
          <div className="font-semibold text-xs text-foreground">Batch Merge</div>
          <div className="text-[11px] text-muted-foreground">Combine all into 1 file</div>
        </button>
      </div>

      {operation === 'watermark' && (
        <div className="p-3.5 rounded-md bg-secondary/40 border border-border flex items-center gap-3">
          <label className="text-xs font-medium text-foreground">Watermark Text:</label>
          <input
            type="text"
            value={watermarkText}
            onChange={(e) => setWatermarkText(e.target.value)}
            className="px-3 py-1.5 rounded-md border border-border bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
          />
        </div>
      )}

      {/* Upload Zone */}
      <DropZone
        onFilesSelected={handleFilesSelected}
        multiple={true}
        maxFiles={50}
        title="Drop multiple PDF documents here"
        subtitle="Queued files are processed completely client-side in memory"
      />

      {/* Files Queue List */}
      {items.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">
              Queue ({items.length} files, {completedCount} completed)
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleClearAll}
                className="text-muted-foreground hover:text-destructive flex items-center gap-1 font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-border border border-border rounded-md overflow-hidden max-h-80 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-3.5 flex items-center justify-between gap-3 text-xs bg-background/50"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-foreground truncate">{item.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {formatFileSize(item.size)}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {item.status === 'pending' && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                      Pending
                    </span>
                  )}
                  {item.status === 'processing' && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-accent text-primary animate-pulse font-medium">
                      Processing...
                    </span>
                  )}
                  {item.status === 'completed' && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3 h-3" /> Done
                    </span>
                  )}
                  {item.status === 'error' && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-destructive/10 text-destructive flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3 h-3" /> Error
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                onClick={handleStartBatch}
                disabled={isProcessing || items.length === 0}
                className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2 disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                <span>{isProcessing ? 'Processing Queue...' : 'Start Batch Job'}</span>
              </button>

              {isProcessing && (
                <button
                  onClick={() => setIsCancelled(true)}
                  className="px-3 py-2 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-medium"
                >
                  Cancel
                </button>
              )}
            </div>

            {completedCount > 0 && operation !== 'merge' && (
              <button
                onClick={handleDownloadAllZip}
                className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download All as ZIP ({completedCount})</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
