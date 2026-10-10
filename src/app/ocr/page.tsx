'use client';

import React, { useState } from 'react';
import {
  ScanText,
  Search,
  Download,
  Languages,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { recognizeImageText, embedSearchableTextLayer } from '@/lib/pdf/ocr';
import { renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-loader';
import { getPdfMetadata } from '@/lib/pdf/core';
import { fileToUint8Array, downloadUint8Array, downloadBlob } from '@/lib/utils';
import confetti from 'canvas-confetti';

export default function OcrPage() {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('Scanned_Doc.pdf');
  const [language, setLanguage] = useState('eng');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressStatus, setProgressStatus] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [searchablePdfBytes, setSearchablePdfBytes] = useState<Uint8Array | null>(null);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfBytes(bytes);
    setFileName(file.name);
    setOcrText('');
    setConfidence(null);
    setSearchablePdfBytes(null);
  };

  const handleRunOcr = async () => {
    if (!pdfBytes) return;
    setIsProcessing(true);
    setProgress(0);
    setProgressStatus('Rendering scanned page to high-resolution canvas...');

    try {
      // 1. Render page 1 at high resolution
      const canvas = document.createElement('canvas');
      const dims = await renderPdfPageToCanvas(pdfBytes, 0, canvas, { scale: 2.0 });

      // 2. Run local Tesseract.js OCR engine
      setProgressStatus('Recognizing text with local neural network...');
      const result = await recognizeImageText(canvas, language, (p, status) => {
        setProgress(p);
        setProgressStatus(`Analyzing image (${p}%)...`);
      });

      setOcrText(result.text);
      setConfidence(result.confidence);

      // 3. Generate Searchable PDF with invisible text layer
      setProgressStatus('Embedding invisible searchable text layer...');
      const searchable = await embedSearchableTextLayer(
        pdfBytes,
        0,
        result.words,
        dims.width,
        dims.height
      );

      setSearchablePdfBytes(searchable);

      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
      } catch {}
    } catch (err: any) {
      console.error(err);
      alert('Error during OCR recognition: ' + (err?.message || 'unknown'));
    } finally {
      setIsProcessing(false);
      setProgressStatus('');
    }
  };

  const handleDownloadSearchablePdf = () => {
    if (searchablePdfBytes) {
      downloadUint8Array(searchablePdfBytes, `searchable_${fileName}`);
    }
  };

  const handleDownloadText = () => {
    if (ocrText) {
      const blob = new Blob([ocrText], { type: 'text/plain' });
      downloadBlob(blob, `ocr_extracted_${fileName.replace(/\.pdf$/i, '')}.txt`);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Client-Side OCR Studio
        </h1>
        <p className="text-sm text-muted-foreground">
          Extract text from scanned documents and generate Searchable PDFs with invisible text layers.
          100% private, executed locally via WebAssembly with zero telemetry.
        </p>
      </div>

      {!pdfBytes ? (
        <DropZone
          onFilesSelected={handleFileSelect}
          title="Drop scanned PDF or document image"
          subtitle="Tesseract neural OCR runs locally in browser workers"
        />
      ) : (
        <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="p-4 rounded-2xl bg-secondary/60 border border-border flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-foreground">{fileName}</div>
              <div className="text-muted-foreground">Ready for optical character recognition</div>
            </div>
            <button
              onClick={() => {
                setPdfBytes(null);
                setOcrText('');
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Change Document
            </button>
          </div>

          {/* OCR Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                OCR Recognition Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-secondary text-xs text-foreground outline-none"
              >
                <option value="eng">English (eng)</option>
                <option value="spa">Spanish (Español)</option>
                <option value="fra">French (Français)</option>
                <option value="deu">German (Deutsch)</option>
                <option value="ita">Italian (Italiano)</option>
                <option value="por">Portuguese (Português)</option>
                <option value="chi_sim">Chinese Simplified (简体中文)</option>
                <option value="jpn">Japanese (日本語)</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                onClick={handleRunOcr}
                disabled={isProcessing}
                className="w-full sm:w-auto px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <ScanText className="w-4 h-4" />
                <span>{isProcessing ? 'Processing OCR...' : 'Start Local OCR Engine'}</span>
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          {isProcessing && (
            <div className="space-y-2 p-4 rounded-2xl bg-secondary/40 border border-border">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{progressStatus}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-blue-600 transition-all duration-300 rounded-full"
                />
              </div>
            </div>
          )}

          {/* OCR Results View */}
          {ocrText && (
            <div className="space-y-4 pt-4 border-t border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span className="font-semibold text-sm text-foreground">
                    Recognition Complete
                  </span>
                  {confidence !== null && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      {Math.round(confidence)}% Confidence
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDownloadText}
                    className="px-3 py-1.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Download TXT</span>
                  </button>
                  {searchablePdfBytes && (
                    <button
                      onClick={handleDownloadSearchablePdf}
                      className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md shadow-emerald-500/20 flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Searchable PDF</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Extracted Text Box */}
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Recognized Text:
                </label>
                <textarea
                  rows={8}
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  className="w-full p-3 rounded-2xl border border-border bg-secondary/30 text-xs font-mono text-foreground outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
