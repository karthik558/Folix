'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  Upload,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Table as TableIcon,
  Printer,
  ArrowLeft,
  Check,
  Clock,
  Type,
} from 'lucide-react';
import { createDocxFile, convertDocToPdf } from '@/lib/office/word';
import { downloadUint8Array, downloadBlob } from '@/lib/utils';
import { getFileBytes, saveFileBytes } from '@/lib/cache/fileCache';
import { useRecentFilesStore } from '@/store/recentFilesStore';
import { createSampleWordDoc } from '@/lib/office/sampleOfficeDocs';

export default function WordProcessorPage() {
  const [docTitle, setDocTitle] = useState('Untitled_Document');
  const [content, setContent] = useState('');

  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [isExporting, setIsExporting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const addFile = useRecentFilesStore((state) => state.addFile);

  const updateStats = (text: string) => {
    setContent(text);
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    setWordCount(words);
    setCharCount(text.length);
  };

  const parseAndLoadWordBytes = async (bytes: Uint8Array, fileName: string) => {
    try {
      if (fileName.toLowerCase().endsWith('.docx')) {
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(bytes);
        const docXml = await zip.file('word/document.xml')?.async('text');
        if (docXml) {
          const paragraphs = docXml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || [];
          const textLines = paragraphs.map((p) => {
            const texts = p.match(/<w:t[\s>][\s\S]*?<\/w:t>/g) || [];
            return texts.map((t) => t.replace(/<[^>]+>/g, '')).join('');
          }).filter((line) => line.trim().length > 0);
          updateStats(textLines.join('\n\n'));
        } else {
          const dec = new TextDecoder();
          updateStats(dec.decode(bytes));
        }
      } else {
        const dec = new TextDecoder();
        updateStats(dec.decode(bytes));
      }
      setStatusNotice(`Loaded ${fileName} successfully`);
      setTimeout(() => setStatusNotice(null), 3000);
    } catch (err: any) {
      console.error('Error parsing Word document:', err);
      const dec = new TextDecoder();
      updateStats(dec.decode(bytes));
    }
  };

  // Auto-load file when opened from Home, Recent Files, or direct URL
  useEffect(() => {
    const loadFromStorage = async () => {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const fileParam = urlParams.get('file') || sessionStorage.getItem('folix_open_file_id');
        if (!fileParam) return;

        sessionStorage.removeItem('folix_open_file_id');

        let bytes = await getFileBytes(fileParam);
        let title = fileParam;

        const recent = useRecentFilesStore.getState().files;
        const matched = recent.find((f) => f.id === fileParam || f.name === fileParam);
        if (matched) {
          title = matched.name;
          if (!bytes) bytes = await getFileBytes(matched.name);
        }

        if (!bytes && (title.toLowerCase().endsWith('.docx') || title.toLowerCase().endsWith('.doc') || title.toLowerCase().includes('report') || title.toLowerCase().includes('letter'))) {
          bytes = await createSampleWordDoc(title);
          await saveFileBytes(fileParam, bytes);
          await saveFileBytes(title, bytes);
        }

        if (bytes) {
          setDocTitle(title.replace(/\.[^/.]+$/, ''));
          await parseAndLoadWordBytes(bytes, title);
        }
      } catch (err) {
        console.error('Failed to auto-load Word document:', err);
      }
    };

    loadFromStorage();
  }, []);

  const handleApplyFormatting = (prefix: string, suffix: string = '') => {
    if (!editorRef.current) return;
    const start = editorRef.current.selectionStart;
    const end = editorRef.current.selectionEnd;
    const current = editorRef.current.value;

    const selected = current.substring(start, end) || 'Sample text';
    const before = current.substring(0, start);
    const after = current.substring(end);

    const updated = `${before}${prefix}${selected}${suffix}${after}`;
    updateStats(updated);

    setTimeout(() => {
      if (editorRef.current) {
        editorRef.current.focus();
        editorRef.current.setSelectionRange(
          start + prefix.length,
          start + prefix.length + selected.length
        );
      }
    }, 10);
  };

  const handleExportDocx = async () => {
    setIsExporting(true);
    setStatusNotice('Generating Microsoft Word (.docx)...');
    try {
      const docxBytes = await createDocxFile({
        title: docTitle,
        content,
      });
      downloadUint8Array(docxBytes, `${docTitle}.docx`);
      setStatusNotice('Word document downloaded successfully!');
      setTimeout(() => setStatusNotice(null), 3000);
    } catch (err: any) {
      alert('Error generating Word document: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    setStatusNotice('Generating formatted Letter PDF...');
    try {
      const pdfBytes = await convertDocToPdf({
        title: docTitle,
        content,
      });
      downloadUint8Array(pdfBytes, `${docTitle}.pdf`);
      setStatusNotice('PDF document generated successfully!');
      setTimeout(() => setStatusNotice(null), 3000);
    } catch (err: any) {
      alert('Error generating PDF: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportTxt = () => {
    const blob = new Blob([content], { type: 'text/plain' });
    downloadBlob(blob, `${docTitle}.txt`);
  };

  const processWordFile = async (file: File) => {
    setDocTitle(file.name.replace(/\.[^/.]+$/, ''));
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const fileId = `rf-${Date.now()}`;
      await saveFileBytes(fileId, bytes);
      await saveFileBytes(file.name, bytes);
      addFile({
        id: fileId,
        name: file.name,
        type: 'Word',
        size: file.size,
        modified: 'Just now',
      });
      await parseAndLoadWordBytes(bytes, file.name);
    } catch (err: any) {
      console.error('Error importing document:', err);
      const text = await file.text();
      updateStats(text);
    }
  };

  const handleOpenFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processWordFile(file);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await processWordFile(file);
    }
  };

  const handleApplyTemplate = (type: 'letter' | 'proposal' | 'meeting') => {
    if (type === 'letter') {
      setDocTitle('Formal_Business_Letter');
      updateStats(`## Formal Business Letter
Date: October 10, 2026
Recipient: Board of Directors

Dear Executive Team,

I am writing to formally present our strategic operations report for the current fiscal quarter. Our transition to private, client-side document processing has achieved 100% operational autonomy while reducing latency by 45%.

Sincerely,
Managing Partner`);
    } else if (type === 'proposal') {
      setDocTitle('Project_Proposal');
      updateStats(`## Project Architecture Proposal
Client: Enterprise Solutions
Prepared By: Technical Operations

### 1. Scope & Deliverables
- Unified document editor for Word, PowerPoint, Excel, and PDF formats.
- High-performance vector rendering engines without third-party cloud gates.
- Zero data telemetry guaranteeing regulatory compliance.`);
    } else if (type === 'meeting') {
      setDocTitle('Meeting_Minutes');
      updateStats(`## Executive Meeting Minutes
Date: October 10, 2026
Attendees: Product Engineering, Design, Compliance

### Agenda
1. Review Office Suite performance benchmarks.
2. Verify zero-distortion typography export.
3. Validate client-side OCR image compatibility.`);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="min-h-screen bg-background text-foreground flex flex-col"
    >
      {/* Top Navigation & Document Ribbon */}
      <header className="border-b border-border bg-card/60 backdrop-blur sticky top-0 z-20">
        <div className="w-full px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                W
              </div>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="text-sm font-semibold bg-transparent hover:bg-secondary/40 focus:bg-secondary px-2 py-0.5 rounded border border-transparent focus:border-border outline-none transition-colors"
              />
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.txt,.md,.rtf"
              onChange={handleOpenFile}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-md border border-border bg-secondary hover:bg-secondary/80 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Open File</span>
            </button>

            <button
              onClick={handleExportDocx}
              disabled={isExporting}
              className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Word (.docx)</span>
            </button>

            <button
              onClick={handleExportPdf}
              disabled={isExporting}
              className="px-3 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Word Formatting Ribbon Toolbar */}
        <div className="border-t border-border px-4 py-1.5 bg-secondary/30 flex flex-wrap items-center gap-1 text-xs">
          {/* Templates */}
          <div className="flex items-center gap-1 pr-2 border-r border-border">
            <span className="text-[11px] text-muted-foreground mr-1">Templates:</span>
            <button
              onClick={() => handleApplyTemplate('letter')}
              className="px-2 py-1 rounded hover:bg-secondary text-[11px] font-medium"
            >
              Letter
            </button>
            <button
              onClick={() => handleApplyTemplate('proposal')}
              className="px-2 py-1 rounded hover:bg-secondary text-[11px] font-medium"
            >
              Proposal
            </button>
            <button
              onClick={() => handleApplyTemplate('meeting')}
              className="px-2 py-1 rounded hover:bg-secondary text-[11px] font-medium"
            >
              Minutes
            </button>
          </div>

          {/* Heading buttons */}
          <div className="flex items-center gap-1 px-2 border-r border-border">
            <button
              onClick={() => handleApplyFormatting('# ')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
              title="Heading 1"
            >
              <Heading1 className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleApplyFormatting('## ')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
              title="Heading 2"
            >
              <Heading2 className="w-4 h-4" />
            </button>
          </div>

          {/* Font Styles */}
          <div className="flex items-center gap-1 px-2 border-r border-border">
            <button
              onClick={() => handleApplyFormatting('**', '**')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground font-bold"
              title="Bold"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleApplyFormatting('*', '*')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground italic"
              title="Italic"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleApplyFormatting('<u>', '</u>')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
              title="Underline"
            >
              <Underline className="w-4 h-4" />
            </button>
          </div>

          {/* Lists */}
          <div className="flex items-center gap-1 px-2 border-r border-border">
            <button
              onClick={() => handleApplyFormatting('- ')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
              title="Bullet List"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleApplyFormatting('1. ')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
              title="Numbered List"
            >
              <ListOrdered className="w-4 h-4" />
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>Zoom:</span>
            <select
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="bg-transparent border border-border rounded px-1.5 py-0.5"
            >
              <option value={75}>75%</option>
              <option value={100}>100%</option>
              <option value={125}>125%</option>
              <option value={150}>150%</option>
            </select>
          </div>
        </div>
      </header>

      {/* Status Notice Toast */}
      {statusNotice && (
        <div className="bg-primary text-white text-xs py-1.5 px-4 text-center font-medium shadow-xs">
          {statusNotice}
        </div>
      )}

      {/* Document Workspace Canvas */}
      <main className="flex-1 bg-secondary/20 p-6 sm:p-10 flex flex-col items-center overflow-auto">
        <div
          style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
          className="transition-transform duration-150 w-full max-w-3xl"
        >
          {/* A4 Document Paper Sheet */}
          <div className="bg-card border border-border rounded-lg shadow-lg p-10 sm:p-16 min-h-225 flex flex-col">
            <textarea
              ref={editorRef}
              value={content}
              onChange={(e) => updateStats(e.target.value)}
              placeholder="Start drafting your document..."
              className="w-full flex-1 bg-transparent border-none outline-none resize-none font-serif text-foreground text-sm sm:text-base leading-relaxed placeholder:text-muted-foreground/50"
            />
          </div>
        </div>
      </main>

      {/* Bottom Status Bar */}
      <footer className="border-t border-border bg-card px-4 py-2 text-xs text-muted-foreground flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <Type className="w-3.5 h-3.5" />
            {wordCount} Words • {charCount} Characters
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            ~{Math.ceil(wordCount / 200)} min read
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>Client-Side Isolation Active</span>
        </div>
      </footer>
    </div>
  );
}
