'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ScanText,
  Search,
  Download,
  Languages,
  CheckCircle2,
  AlertCircle,
  FileText,
  ArrowLeft,
  Copy,
  Image as ImageIcon,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { recognizeImageText, embedSearchableTextLayer, createSearchablePdfFromImage } from '@/lib/pdf/ocr';
import { renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-loader';
import { fileToUint8Array, downloadUint8Array, downloadBlob } from '@/lib/utils';

export default function OcrPage() {
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [fileType, setFileType] = useState<'pdf' | 'image' | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [fileMime, setFileMime] = useState<string>('application/pdf');
  const [fileName, setFileName] = useState('Scanned_Doc.pdf');
  const [language, setLanguage] = useState('eng');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressStatus, setProgressStatus] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [searchablePdfBytes, setSearchablePdfBytes] = useState<Uint8Array | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|tiff)$/i.test(file.name);

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }

    setFileBytes(bytes);
    setFileType(isImage ? 'image' : 'pdf');
    setFileMime(file.type || (isImage ? 'image/png' : 'application/pdf'));
    setFileName(file.name);
    setOcrText('');
    setConfidence(null);
    setSearchablePdfBytes(null);

    if (isImage) {
      setImagePreviewUrl(URL.createObjectURL(file));
    } else {
      setImagePreviewUrl(null);
    }
  };

  const handleRunOcr = async () => {
    if (!fileBytes || !fileType) return;
    setIsProcessing(true);
    setProgress(0);
    setProgressStatus('Preparing document for neural text analysis...');

    try {
      let canvas: HTMLCanvasElement;
      let width = 800;
      let height = 1000;

      if (fileType === 'image') {
        setProgressStatus('Loading image into high-resolution canvas...');
        canvas = document.createElement('canvas');
        const img = new Image();
        const loadPromise = new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Failed to load image for OCR'));
        });
        img.src = imagePreviewUrl || URL.createObjectURL(new Blob([fileBytes as unknown as BlobPart], { type: fileMime }));
        await loadPromise;

        canvas.width = img.naturalWidth || 1200;
        canvas.height = img.naturalHeight || 1600;
        width = canvas.width;
        height = canvas.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
        }
      } else {
        // PDF mode: Render page 0 via PDF.js
        setProgressStatus('Rendering scanned PDF page to canvas...');
        canvas = document.createElement('canvas');
        const dims = await renderPdfPageToCanvas(fileBytes, 0, canvas, { scale: 2.0 });
        width = dims.width;
        height = dims.height;
      }

      // Run local Tesseract.js neural OCR engine
      setProgressStatus('Recognizing text with local neural network...');
      const result = await recognizeImageText(canvas, language, (p, status) => {
        setProgress(p);
        setProgressStatus(`Analyzing document (${p}%)...`);
      });

      setOcrText(result.text);
      setConfidence(result.confidence);

      // Generate Searchable PDF
      setProgressStatus('Embedding searchable text layer...');
      if (fileType === 'image') {
        const searchable = await createSearchablePdfFromImage(
          fileBytes,
          fileMime,
          result.words,
          width,
          height
        );
        setSearchablePdfBytes(searchable);
      } else {
        const searchable = await embedSearchableTextLayer(
          fileBytes,
          0,
          result.words,
          width,
          height
        );
        setSearchablePdfBytes(searchable);
      }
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
      const baseName = fileName.replace(/\.[^/.]+$/, '');
      downloadUint8Array(searchablePdfBytes, `searchable_${baseName}.pdf`);
    }
  };

  const handleDownloadText = () => {
    if (ocrText) {
      const blob = new Blob([ocrText], { type: 'text/plain' });
      const baseName = fileName.replace(/\.[^/.]+$/, '');
      downloadBlob(blob, `ocr_extracted_${baseName}.txt`);
    }
  };

  const handleCopyText = async () => {
    if (!ocrText) return;
    await navigator.clipboard.writeText(ocrText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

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
          OCR Text Recognition & Searchable PDF
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Extract text from images (PNG, JPG, WebP) or scanned PDFs and generate searchable PDFs. Executed locally in your browser with zero telemetry.
        </p>
      </div>

      {!fileBytes ? (
        <DropZone
          onFilesSelected={handleFileSelect}
          accept="application/pdf,image/png,image/jpeg,image/jpg,image/webp,image/bmp,image/tiff"
          title="Drop image (PNG, JPG, WebP) or scanned PDF"
          subtitle="Extract text and convert scanned documents into searchable PDFs"
          buttonText="Choose Image or PDF"
        />
      ) : (
        <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-6">
          <div className="p-4 rounded-md bg-secondary/60 border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                {fileType === 'image' ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
              </div>
              <div>
                <div className="font-semibold text-foreground">{fileName}</div>
                <div className="text-muted-foreground">
                  Format: {fileType === 'image' ? 'Image File' : 'PDF Document'} • Ready for optical character recognition
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                setFileBytes(null);
                setFileType(null);
                setImagePreviewUrl(null);
                setOcrText('');
              }}
              className="text-xs px-2.5 py-1 rounded bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground border border-border transition-colors"
            >
              Change File
            </button>
          </div>

          {/* Image preview thumbnail if image */}
          {imagePreviewUrl && (
            <div className="p-3 bg-secondary/30 rounded-md border border-border flex flex-col items-center justify-center">
              <div className="max-h-64 max-w-full overflow-hidden rounded border border-border/80 shadow-xs">
                <img
                  src={imagePreviewUrl}
                  alt={fileName}
                  className="max-h-64 object-contain mx-auto"
                />
              </div>
              <span className="text-[11px] text-muted-foreground mt-1.5">Document preview loaded</span>
            </div>
          )}

          {/* OCR Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                OCR Recognition Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-border bg-secondary text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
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
                className="w-full sm:w-auto px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
              >
                <ScanText className="w-4 h-4" />
                <span>{isProcessing ? 'Processing OCR...' : 'Start Local OCR Engine'}</span>
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          {isProcessing && (
            <div className="space-y-2 p-4 rounded-md bg-secondary/40 border border-border">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{progressStatus}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-primary transition-all duration-300 rounded-full"
                />
              </div>
            </div>
          )}

          {/* OCR Results View */}
          {ocrText && (
            <div className="space-y-4 pt-4 border-t border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                  <span className="font-semibold text-sm text-foreground">
                    Recognition Complete
                  </span>
                  {confidence !== null && (
                    <span className="text-xs px-2 py-0.5 rounded-md bg-accent text-primary border border-border font-medium">
                      {Math.round(confidence)}% Confidence
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleCopyText}
                    className="px-3 py-1.5 rounded-md border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copied ? 'Copied!' : 'Copy Text'}</span>
                  </button>
                  <button
                    onClick={handleDownloadText}
                    className="px-3 py-1.5 rounded-md border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Download TXT</span>
                  </button>
                  {searchablePdfBytes && (
                    <button
                      onClick={handleDownloadSearchablePdf}
                      className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Searchable PDF</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Extracted Text Box */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Recognized Text ({ocrText.split(/\s+/).filter(Boolean).length} words):
                  </label>
                </div>
                <textarea
                  rows={8}
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  className="w-full p-3 rounded-md border border-border bg-secondary/30 text-xs font-mono text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
