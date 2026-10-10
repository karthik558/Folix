'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Image as ImageIcon,
  FileText,
  Table,
  FileImage,
  ArrowRight,
  ArrowLeft,
  Download,
  Layers,
  FilePlus,
  Check,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { imagesToPdf, textToPdf, csvToPdf } from '@/lib/pdf/convert';
import { renderPdfPageToCanvas, extractTextFromPdf } from '@/lib/pdf/pdfjs-loader';
import { getPdfMetadata } from '@/lib/pdf/core';
import { fileToUint8Array, downloadUint8Array, downloadBlob } from '@/lib/utils';
import JSZip from 'jszip';

type ConvertMode = 'images-to-pdf' | 'pdf-to-images' | 'text-to-pdf' | 'csv-to-pdf' | 'pdf-to-text';

export default function ConvertPage() {
  const [mode, setMode] = useState<ConvertMode>('images-to-pdf');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');

  // Mode 1: Images to PDF state
  const [selectedImages, setSelectedImages] = useState<{ name: string; dataUrl: string }[]>([]);
  const [pageSize, setPageSize] = useState<'A4' | 'Letter' | 'Fit'>('A4');

  // Mode 2: PDF to Images state
  const [pdfForImages, setPdfForImages] = useState<{ name: string; bytes: Uint8Array } | null>(null);

  // Mode 3: Text to PDF state
  const [textInput, setTextInput] = useState('## OpenPDF Studio Report\n\nThis document was generated locally in the browser.\nSupports multi-line text, titles, and clean word-wrapped layouts.');
  const [docTitle, setDocTitle] = useState('Meeting Notes');

  // Mode 4: CSV to PDF state
  const [csvInput, setCsvInput] = useState(
    'Department,Q1 Revenue,Q2 Revenue,Growth\nEngineering,$450000,$520000,+15.5%\nDesign,$210000,$245000,+16.6%\nMarketing,$380000,$410000,+7.8%\nOperations,$190000,$205000,+7.9%'
  );

  // Mode 5: PDF to Text state
  const [extractedText, setExtractedText] = useState('');

  // Handlers for Images to PDF
  const handleImagesSelected = (files: File[]) => {
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setSelectedImages((prev) => [...prev, { name: file.name, dataUrl: reader.result as string }]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleConvertImagesToPdf = async () => {
    if (selectedImages.length === 0) return;
    setIsProcessing(true);
    try {
      const pdfBytes = await imagesToPdf(selectedImages, { pageSize });
      downloadUint8Array(pdfBytes, 'converted_images.pdf');
    } catch (err) {
      console.error(err);
      alert('Could not convert images to PDF');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handlers for PDF to Images
  const handlePdfSelectedForImages = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfForImages({ name: file.name, bytes });
  };

  const handleConvertPdfToImages = async () => {
    if (!pdfForImages) return;
    setIsProcessing(true);
    setProgressText('Rendering high-DPI pages...');

    try {
      const meta = await getPdfMetadata(pdfForImages.bytes);
      const zip = new JSZip();

      for (let i = 0; i < meta.pageCount; i++) {
        setProgressText(`Rendering page ${i + 1} of ${meta.pageCount}...`);
        const canvas = document.createElement('canvas');
        await renderPdfPageToCanvas(pdfForImages.bytes, i, canvas, { scale: 2.0 });

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );

        if (blob) {
          zip.file(`page_${i + 1}.png`, blob);
        }
      }

      setProgressText('Packaging ZIP file...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const baseName = pdfForImages.name.replace(/\.pdf$/i, '');
      downloadBlob(zipBlob, `${baseName}_images.zip`);
    } catch (err) {
      console.error(err);
      alert('Error rendering PDF pages to images');
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // Handler for Text to PDF
  const handleConvertTextToPdf = async () => {
    setIsProcessing(true);
    try {
      const pdfBytes = await textToPdf(textInput, { title: docTitle });
      downloadUint8Array(pdfBytes, `${docTitle.toLowerCase().replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error(err);
      alert('Failed to generate PDF from text');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handler for CSV to PDF
  const handleConvertCsvToPdf = async () => {
    setIsProcessing(true);
    try {
      const pdfBytes = await csvToPdf(csvInput, 'Tabular Data Report');
      downloadUint8Array(pdfBytes, 'csv_report.pdf');
    } catch (err) {
      console.error(err);
      alert('Failed to generate PDF from CSV');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handler for PDF to Text
  const handlePdfSelectedForText = async (files: File[]) => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setProgressText('Extracting text layer...');
    try {
      const bytes = await fileToUint8Array(files[0]);
      const text = await extractTextFromPdf(bytes);
      setExtractedText(text);
    } catch (err) {
      console.error(err);
      alert('Could not extract text from PDF');
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  const navModes: { id: ConvertMode; label: string; icon: React.ElementType }[] = [
    { id: 'images-to-pdf', label: 'Images to PDF', icon: ImageIcon },
    { id: 'pdf-to-images', label: 'PDF to Images (ZIP)', icon: FileImage },
    { id: 'text-to-pdf', label: 'Text to PDF', icon: FileText },
    { id: 'csv-to-pdf', label: 'CSV to PDF', icon: Table },
    { id: 'pdf-to-text', label: 'PDF to Text', icon: FileText },
  ];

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
          Convert PDF
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Transform files to and from PDF directly in your browser with zero data retention and maximum speed.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {navModes.map((m) => {
          const Icon = m.icon;
          const isActive = mode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all ${
                isActive
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-secondary/70 hover:bg-secondary text-muted-foreground hover:text-foreground border border-border'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mode Workspace */}
      <div className="bg-card border border-border rounded-lg p-6 shadow-2xs">
        {/* Images to PDF */}
        {mode === 'images-to-pdf' && (
          <div className="space-y-6">
            <DropZone
              onFilesSelected={handleImagesSelected}
              accept="image/png, image/jpeg, image/webp"
              multiple={true}
              title="Select JPG, PNG, or WebP images"
              subtitle="Drag multiple images to combine into a unified multi-page PDF"
            />

            {selectedImages.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-border">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">
                    Selected Images ({selectedImages.length})
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="text-muted-foreground font-medium">Page Size:</label>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(e.target.value as any)}
                      className="px-2.5 py-1 rounded-lg border border-border bg-secondary text-foreground text-xs"
                    >
                      <option value="A4">A4 Standard</option>
                      <option value="Letter">US Letter</option>
                      <option value="Fit">Fit to Image Size</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {selectedImages.map((img, idx) => (
                    <div
                      key={idx}
                      className="aspect-square rounded-md border border-border overflow-hidden bg-secondary relative group"
                    >
                      <img src={img.dataUrl} alt={img.name} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <button
                          onClick={() =>
                            setSelectedImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="px-2 py-1 rounded bg-red-600 text-white text-[10px]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleConvertImagesToPdf}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Generate Multi-Page PDF</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* PDF to Images */}
        {mode === 'pdf-to-images' && (
          <div className="space-y-6">
            {!pdfForImages ? (
              <DropZone
                onFilesSelected={handlePdfSelectedForImages}
                title="Select a PDF to extract into high-DPI images"
                subtitle="Renders each page into high-resolution PNG and bundles into a ZIP"
              />
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-foreground">{pdfForImages.name}</div>
                    <div className="text-muted-foreground">Ready for high-DPI rasterization</div>
                  </div>
                  <button
                    onClick={() => setPdfForImages(null)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Change File
                  </button>
                </div>

                <button
                  onClick={handleConvertPdfToImages}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2 disabled:opacity-50"
                >
                  <FileImage className="w-4 h-4" />
                  <span>{progressText || 'Extract All Pages to PNG ZIP'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Text to PDF */}
        {mode === 'text-to-pdf' && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Document Title
              </label>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Content (Plain Text or Markdown)
              </label>
              <textarea
                rows={10}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs font-mono text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
              />
            </div>
            <button
              onClick={handleConvertTextToPdf}
              disabled={isProcessing}
              className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Generate Formatted PDF</span>
            </button>
          </div>
        )}

        {/* CSV to PDF */}
        {mode === 'csv-to-pdf' && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                CSV Data (Comma-Separated)
              </label>
              <textarea
                rows={8}
                value={csvInput}
                onChange={(e) => setCsvInput(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs font-mono text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
              />
            </div>
            <button
              onClick={handleConvertCsvToPdf}
              disabled={isProcessing}
              className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2"
            >
              <Table className="w-4 h-4" />
              <span>Generate Tabular PDF Report</span>
            </button>
          </div>
        )}

        {/* PDF to Text */}
        {mode === 'pdf-to-text' && (
          <div className="space-y-4">
            <DropZone
              onFilesSelected={handlePdfSelectedForText}
              title="Select PDF to extract text layer"
              subtitle="Parses glyphs and strings directly in the browser"
            />

            {extractedText && (
              <div className="space-y-2 pt-4 border-t border-border">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Extracted Text Content</span>
                  <button
                    onClick={() => {
                      const blob = new Blob([extractedText], { type: 'text/plain' });
                      downloadBlob(blob, 'extracted_text.txt');
                    }}
                    className="text-primary hover:text-primary-hover font-medium transition-colors"
                  >
                    Download as .txt
                  </button>
                </div>
                <textarea
                  rows={10}
                  readOnly
                  value={extractedText}
                  className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs font-mono text-foreground"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
