'use client';

import { showNotice } from '@/components/common/AppDialog';
import { Dropdown } from '@/components/common/Dropdown';
import { convertOffice } from '@/lib/office/convert';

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
  Image as ImageIcon,
  Eye,
  Edit3,
} from 'lucide-react';
import { createDocxFile, wordRuns, parseDocxFile } from '@/lib/office/word';
import { downloadUint8Array, downloadBlob } from '@/lib/utils';
import { getFileBytes, saveFileBytes } from '@/lib/cache/fileCache';
import { useRecentFilesStore } from '@/store/recentFilesStore';
import { useOfficeStore } from '@/store/officeStore';
import { SelectionIsland, SelectionData } from '@/components/common/SelectionIsland';

export default function WordProcessorPage() {
  const { docTitle, content, viewMode, wordCount, charCount } = useOfficeStore((s) => s.word);
  const setDocTitle = useOfficeStore((s) => s.setWordDocTitle);
  const setContent = useOfficeStore((s) => s.setWordContent);
  const setViewMode = useOfficeStore((s) => s.setWordViewMode);

  const [zoom, setZoom] = useState(100);
  const [isExporting, setIsExporting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const addFile = useRecentFilesStore((state) => state.addFile);

  const updateStats = (text: string) => {
    setContent(text);
  };

  const parseAndLoadWordBytes = async (bytes: Uint8Array, fileName: string) => {
    try {
      if (/\.(docx?|rtf)$/i.test(fileName)) {
        const source = /\.docx$/i.test(fileName) ? bytes : await convertOffice(bytes, fileName, 'docx', setStatusNotice);
        const parsed = await parseDocxFile(source);
        setDocTitle(parsed.title || fileName.replace(/\.[^/.]+$/, ''));
        updateStats(parsed.content);
        if (parsed.images.length > 0) {
          setViewMode('visual');
        }
      } else {
        const dec = new TextDecoder();
        updateStats(dec.decode(bytes));
      }
      setStatusNotice(`Loaded ${fileName} successfully`);
      setTimeout(() => setStatusNotice(null), 3000);
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      console.error('Error parsing Word document:', err);
      setStatusNotice('Could not read this Word file. Check its format and try again.');
    }
  };

  // Auto-load file when opened from Home, Recent Files, or direct URL
  useEffect(() => {
    const loadFromStorage = async () => {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const fileParam = urlParams.get('file');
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

        if (!bytes) {
          showNotice('The local copy is unavailable. Open the original file again.');
          return;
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
    setViewMode('edit');
    if (!editorRef.current) {
      updateStats(content + prefix + suffix);
      return;
    }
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

  const handleInsertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const markdownImage = `\n\n![${file.name}](${dataUrl})\n\n`;
      updateStats(content + markdownImage);
      setViewMode('visual');
      setStatusNotice(`Inserted image: ${file.name}`);
      setTimeout(() => setStatusNotice(null), 3000);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportDocx = async () => {
    setIsExporting(true);
    setStatusNotice('Generating Microsoft Word (.docx)...');
    try {
      const docxBytes = await createDocxFile({
        title: docTitle,
        includeTitleHeader: false,
        content,
      });
      downloadUint8Array(docxBytes, `${docTitle}.docx`);
      setStatusNotice('Word document downloaded successfully!');
      setTimeout(() => setStatusNotice(null), 3000);
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      showNotice('Error generating Word document: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    setStatusNotice('Generating formatted Letter PDF...');
    try {
      const docx = await createDocxFile({ title: docTitle, content, includeTitleHeader: false });
      const pdfBytes = await convertOffice(docx, 'document.docx', 'pdf', setStatusNotice);
      downloadUint8Array(pdfBytes, `${docTitle}.pdf`);
      setStatusNotice('PDF document generated successfully!');
      setTimeout(() => setStatusNotice(null), 3000);
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      showNotice('Error generating PDF: ' + err.message);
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
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      console.error('Error importing document:', err);
      setStatusNotice('Unable to read the selected file.');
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
Date: October 12, 2026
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
- Client-side cryptographic security and real-time visual fidelity.
- Instant OpenXML and high-res PDF export pipeline.

### 2. Implementation Timeline
All core milestone reviews are slated for delivery in four phases. Review detailed attachments below.`);
    } else if (type === 'meeting') {
      setDocTitle('Executive_Meeting_Minutes');
      updateStats(`## Executive Meeting Minutes
Date: October 12, 2026
Location: Headquarters Room A

### Attendees
- Chief Technology Officer
- Lead Operations Architect
- Document Engineering Team

### Agenda & Key Decisions
1. Universal OpenXML import pipeline with media extraction.
2. Split-screen multi-tasking workspace optimization.
3. Verification of all client-side encryption suites.`);
    }
  };

  // Render Visual Document Blocks
  const renderVisualBlocks = () => {
    const paragraphs = content.split('\n');
    return (
      <div className="space-y-3 font-serif text-foreground leading-relaxed">
        {paragraphs.map((p, idx) => {
          const trimmed = p.trim();
          if (!trimmed) return <div key={idx} className="h-3" />;

          // Check if markdown image ![alt](url)
          const imgMatch = trimmed.match(/^!\[(.*?)\]\((data:image\/[a-zA-Z0-9\+\-\.]+;base64,[^)]+)\)/);
          if (imgMatch) {
            return (
              <div key={idx} className="my-4 flex flex-col items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imgMatch[2]}
                  alt={imgMatch[1] || 'Document Image'}
                  className="max-h-96 rounded-lg border border-border shadow-md object-contain"
                />
                {imgMatch[1] && (
                  <span className="text-xs text-muted-foreground italic mt-1.5">{imgMatch[1]}</span>
                )}
              </div>
            );
          }

          if (trimmed.startsWith('# ')) {
            return (
              <h1 key={idx} className="text-2xl sm:text-3xl font-bold font-sans tracking-tight text-foreground border-b border-border/60 pb-2 mb-3">
                {trimmed.replace(/^#\s*/, '')}
              </h1>
            );
          }

          if (trimmed.startsWith('## ')) {
            return (
              <h2 key={idx} className="text-xl sm:text-2xl font-semibold font-sans tracking-tight text-foreground mt-4 mb-2">
                {trimmed.replace(/^##\s*/, '')}
              </h2>
            );
          }

          if (trimmed.startsWith('### ')) {
            return (
              <h3 key={idx} className="text-lg font-semibold font-sans text-foreground mt-3 mb-1">
                {trimmed.replace(/^###\s*/, '')}
              </h3>
            );
          }

          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            return (
              <div key={idx} className="flex items-start gap-2 ml-4">
                <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                <span className="text-sm sm:text-base">{trimmed.replace(/^[-*]\s*/, '')}</span>
              </div>
            );
          }

          if (/^\d+\.\s*/.test(trimmed)) {
            return (
              <div key={idx} className="flex items-start gap-2 ml-4">
                <span className="font-sans font-bold text-xs text-primary shrink-0 mt-0.5">
                  {trimmed.match(/^\d+\./)?.[0]}
                </span>
                <span className="text-sm sm:text-base">{trimmed.replace(/^\d+\.\s*/, '')}</span>
              </div>
            );
          }

          // Table row markdown (| col | col |)
          if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
            const cells = trimmed.split('|').slice(1, -1);
            if (trimmed.includes('---')) {
              return null; // separator
            }
            return (
              <div key={idx} className="grid grid-flow-col auto-cols-fr border border-border rounded p-1.5 bg-secondary/20 text-xs font-sans">
                {cells.map((c, cIdx) => (
                  <div key={cIdx} className="px-2 py-1 font-medium">{c.trim()}</div>
                ))}
              </div>
            );
          }

          return (
            <p key={idx} className="text-sm sm:text-base leading-relaxed text-foreground">
              {wordRuns(trimmed).map((run, i) => (
                <span key={i} style={{ fontWeight: run.bold ? 'bold' : undefined,
                  fontStyle: run.italic ? 'italic' : undefined,
                  textDecoration: run.underline ? 'underline' : undefined }}>{run.text}</span>
              ))}
            </p>
          );
        })}
      </div>
    );
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="min-h-screen bg-background text-foreground flex flex-col"
    >
      {/* Top Header */}
      <header className="border-b border-border bg-card/60 backdrop-blur sticky top-0 z-20">
        <div className="w-full px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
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

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.doc,.txt,.md,.rtf"
              className="hidden"
              onChange={handleOpenFile}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-md border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Open Document</span>
            </button>

            <button
              onClick={handleExportDocx}
              disabled={isExporting}
              className="px-3 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Word (.docx)</span>
            </button>

            <button
              onClick={handleExportPdf}
              disabled={isExporting}
              className="px-3 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Formatting Toolbar */}
        <div className="border-t border-border px-4 py-1.5 bg-secondary/30 flex flex-wrap items-center gap-2 text-xs">
          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 pr-2 border-r border-border">
            <button
              onClick={() => setViewMode('visual')}
              className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === 'visual'
                  ? 'bg-primary text-white'
                  : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
              }`}
              title="Visual Document Canvas"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Visual</span>
            </button>
            <button
              onClick={() => setViewMode('edit')}
              className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === 'edit'
                  ? 'bg-primary text-white'
                  : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
              }`}
              title="Edit Document Markdown Text"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>

          {/* Quick Templates */}
          <div className="flex items-center gap-1 pr-2 border-r border-border">
            <span className="text-[11px] text-muted-foreground mr-1">Templates:</span>
            <button
              onClick={() => handleApplyTemplate('letter')}
              className="px-2 py-0.5 rounded hover:bg-secondary text-[11px] font-medium cursor-pointer"
            >
              Letter
            </button>
            <button
              onClick={() => handleApplyTemplate('proposal')}
              className="px-2 py-0.5 rounded hover:bg-secondary text-[11px] font-medium cursor-pointer"
            >
              Proposal
            </button>
            <button
              onClick={() => handleApplyTemplate('meeting')}
              className="px-2 py-0.5 rounded hover:bg-secondary text-[11px] font-medium cursor-pointer"
            >
              Minutes
            </button>
          </div>

          {/* Heading buttons */}
          <div className="flex items-center gap-1 px-1 border-r border-border">
            <button
              onClick={() => handleApplyFormatting('# ')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
              title="Heading 1"
            >
              <Heading1 className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleApplyFormatting('## ')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
              title="Heading 2"
            >
              <Heading2 className="w-4 h-4" />
            </button>
          </div>

          {/* Font Styles */}
          <div className="flex items-center gap-1 px-1 border-r border-border">
            <button
              onClick={() => handleApplyFormatting('**', '**')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground font-bold cursor-pointer"
              title="Bold"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleApplyFormatting('*', '*')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground italic cursor-pointer"
              title="Italic"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleApplyFormatting('<u>', '</u>')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
              title="Underline"
            >
              <Underline className="w-4 h-4" />
            </button>
          </div>

          {/* Lists */}
          <div className="flex items-center gap-1 px-1 border-r border-border">
            <button
              onClick={() => handleApplyFormatting('- ')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
              title="Bullet List"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleApplyFormatting('1. ')}
              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
              title="Numbered List"
            >
              <ListOrdered className="w-4 h-4" />
            </button>
          </div>

          {/* Insert Image Button */}
          <div className="flex items-center gap-1 px-1 border-r border-border">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleInsertImage}
            />
            <button
              onClick={() => imageInputRef.current?.click()}
              className="px-2 py-0.5 rounded text-[11px] font-medium hover:bg-secondary text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Insert Image into Document"
            >
              <ImageIcon className="w-3.5 h-3.5 text-primary" />
              <span>Add Image</span>
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>Zoom:</span>
            <Dropdown
              label="Zoom"
              value={zoom}
              onValueChange={(value) => setZoom(Number(value))}
              className="bg-transparent border border-border rounded px-1.5 py-0.5 cursor-pointer"
              options={[
                { value: "75", label: "75%" },
                { value: "100", label: "100%" },
                { value: "125", label: "125%" },
                { value: "150", label: "150%" },
              ]}
            />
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
          <div ref={paperRef} className="bg-card border border-border rounded-lg shadow-lg p-10 sm:p-16 min-h-225 flex flex-col relative">
            {viewMode === 'visual' ? (
              <div className="w-full flex-1 flex flex-col">
                {content.trim() ? (
                  renderVisualBlocks()
                ) : (
                  <div
                    onClick={() => setViewMode('edit')}
                    className="text-muted-foreground/60 italic text-sm cursor-text py-8 text-center"
                  >
                    Document is empty. Click here or switch to &apos;Edit&apos; above to start drafting...
                  </div>
                )}
              </div>
            ) : (
              <textarea
                ref={editorRef}
                value={content}
                onChange={(e) => updateStats(e.target.value)}
                placeholder="Start drafting your document here..."
                className="w-full flex-1 bg-transparent border-none outline-none resize-none font-serif text-foreground text-sm sm:text-base leading-relaxed placeholder:text-muted-foreground/50 min-h-180"
              />
            )}
          </div>
        </div>

        {/* Floating Contextual Selection Island */}
        <SelectionIsland
          containerRef={paperRef}
          onHighlight={(data) => {
            setStatusNotice(`Highlighted: "${data.text.slice(0, 32)}..."`);
            setTimeout(() => setStatusNotice(null), 2500);
          }}
          onRedact={(data) => {
            if (editorRef.current && viewMode === 'edit') {
              const start = editorRef.current.selectionStart;
              const end = editorRef.current.selectionEnd;
              if (start !== end) {
                const selected = content.slice(start, end);
                const replaced = content.slice(0, start) + `~~${selected}~~` + content.slice(end);
                updateStats(replaced);
              }
            }
            setStatusNotice('Formatted strikethrough / redact');
            setTimeout(() => setStatusNotice(null), 2500);
          }}
        />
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
          <span className="inline-block w-2 h-2 rounded-full bg-primary"></span>
          <span>Client-Side Isolation Active</span>
        </div>
      </footer>
    </div>
  );
}
