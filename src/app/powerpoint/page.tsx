'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Presentation,
  Play,
  Plus,
  Trash2,
  Copy,
  Download,
  Upload,
  Palette,
  Layout,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  FileText,
  Image as ImageIcon,
  Video as VideoIcon,
} from 'lucide-react';
import {
  SlideItem,
  SlideMediaItem,
  PresentationData,
  createPptxFile,
  convertSlidesToPdf,
  parsePptxFile,
} from '@/lib/office/slides';
import { downloadUint8Array } from '@/lib/utils';
import { getFileBytes, saveFileBytes } from '@/lib/cache/fileCache';
import { useRecentFilesStore } from '@/store/recentFilesStore';
import { createSamplePowerPointDoc } from '@/lib/office/sampleOfficeDocs';

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16) / 255;
    const g = parseInt(clean.substring(2, 4), 16) / 255;
    const b = parseInt(clean.substring(4, 6), 16) / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum < 0.5;
  }
  return false;
}

export default function PowerPointStudioPage() {
  const [deckTitle, setDeckTitle] = useState('Untitled_Presentation');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isEmbedded] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.search.includes('embedded=true') || window.self !== window.top;
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const bgColorInputRef = useRef<HTMLInputElement>(null);

  const addFile = useRecentFilesStore((state) => state.addFile);

  const [slides, setSlides] = useState<SlideItem[]>([
    {
      id: 'slide-1',
      title: 'Welcome to Folix Slides',
      subtitle: 'Modern Presentation & Media Suite',
      content: [
        'Import presentations preserving embedded images, video clips, and colors',
        'Custom 16:9 slide presentation engine running 100% in your browser',
        'Instant export to PowerPoint (.pptx) and Presentation PDF',
      ],
      layout: 'title',
      theme: 'minimal',
      notes: '',
    },
  ]);

  const parseAndLoadPptxBytes = async (bytes: Uint8Array, fileName: string) => {
    try {
      if (fileName.toLowerCase().endsWith('.pptx') || fileName.toLowerCase().endsWith('.ppt')) {
        const parsed = await parsePptxFile(bytes);
        if (parsed.slides.length > 0) {
          setSlides(parsed.slides);
          setDeckTitle(parsed.title || fileName.replace(/\.[^/.]+$/, ''));
          setActiveSlideIdx(0);
        }
      } else {
        const dec = new TextDecoder();
        const text = dec.decode(bytes);
        const lines = text.split('\n').filter((l) => l.trim().length > 0);
        const importedSlides: SlideItem[] = [];
        let curSlide: SlideItem | null = null;

        lines.forEach((line) => {
          if (line.startsWith('#') || !curSlide) {
            if (curSlide) importedSlides.push(curSlide);
            curSlide = {
              id: `slide-${importedSlides.length + 1}`,
              title: line.replace(/^#+\s*/, ''),
              subtitle: '',
              content: [],
              layout: importedSlides.length === 0 ? 'title' : 'content',
              theme: 'minimal',
            };
          } else if (curSlide) {
            curSlide.content.push(line.replace(/^[-*]\s*/, ''));
          }
        });
        if (curSlide) importedSlides.push(curSlide);

        if (importedSlides.length > 0) {
          setSlides(importedSlides);
          setActiveSlideIdx(0);
        }
      }
    } catch (err: any) {
      console.error('Error parsing presentation:', err);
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

        if (
          !bytes &&
          (title.toLowerCase().endsWith('.pptx') ||
            title.toLowerCase().endsWith('.ppt') ||
            title.toLowerCase().includes('presentation'))
        ) {
          bytes = await createSamplePowerPointDoc(title);
        }

        if (bytes) {
          setDeckTitle(title.replace(/\.[^/.]+$/, ''));
          await parseAndLoadPptxBytes(bytes, title);
        }
      } catch (err) {
        console.error('Failed to auto-load PowerPoint presentation:', err);
      }
    };

    loadFromStorage();
  }, []);

  const processPresentationFile = async (file: File) => {
    setDeckTitle(file.name.replace(/\.[^/.]+$/, ''));
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const fileId = `rf-${Date.now()}`;
      await saveFileBytes(fileId, bytes);
      await saveFileBytes(file.name, bytes);
      addFile({
        id: fileId,
        name: file.name,
        type: 'PowerPoint',
        size: file.size,
        modified: 'Just now',
      });
      await parseAndLoadPptxBytes(bytes, file.name);
    } catch (err: any) {
      console.error('Error importing presentation:', err);
      alert('Could not parse presentation file: ' + err.message);
    }
  };

  const handleImportPresentation = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processPresentationFile(file);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await processPresentationFile(file);
    }
  };

  const activeSlide = slides[activeSlideIdx] || slides[0];

  const handleAddSlide = () => {
    const newSlide: SlideItem = {
      id: `slide-${Date.now()}`,
      title: 'New Slide Title',
      subtitle: 'Slide Subtitle or Category',
      content: ['Key takeaway point 1', 'Key takeaway point 2'],
      layout: 'content',
      theme: activeSlide.theme || 'minimal',
    };
    setSlides([...slides, newSlide]);
    setActiveSlideIdx(slides.length);
  };

  const handleDuplicateSlide = (idx: number) => {
    const target = slides[idx];
    const dup: SlideItem = {
      ...target,
      id: `slide-${Date.now()}`,
      title: `${target.title} (Copy)`,
    };
    const updated = [...slides];
    updated.splice(idx + 1, 0, dup);
    setSlides(updated);
    setActiveSlideIdx(idx + 1);
  };

  const handleDeleteSlide = (idx: number) => {
    if (slides.length <= 1) {
      alert('Presentation must have at least one slide.');
      return;
    }
    const updated = slides.filter((_, i) => i !== idx);
    setSlides(updated);
    setActiveSlideIdx(Math.max(0, idx - 1));
  };

  const handleUpdateSlide = (patch: Partial<SlideItem>) => {
    const updated = [...slides];
    updated[activeSlideIdx] = { ...updated[activeSlideIdx], ...patch };
    setSlides(updated);
  };

  const handleInsertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const newMedia: SlideMediaItem = {
        id: `media-${Date.now()}`,
        type: 'image',
        name: file.name,
        dataUrl,
        mimeType: file.type || 'image/png',
      };
      const existingMedia = activeSlide.media || [];
      handleUpdateSlide({ media: [...existingMedia, newMedia] });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleInsertVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const newMedia: SlideMediaItem = {
        id: `media-${Date.now()}`,
        type: 'video',
        name: file.name,
        dataUrl,
        mimeType: file.type || 'video/mp4',
      };
      const existingMedia = activeSlide.media || [];
      handleUpdateSlide({ media: [...existingMedia, newMedia] });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveMedia = (mediaId: string) => {
    if (!activeSlide.media) return;
    const updated = activeSlide.media.filter((m) => m.id !== mediaId);
    handleUpdateSlide({ media: updated });
  };

  const handleExportPptx = async () => {
    setIsExporting(true);
    try {
      const bytes = await createPptxFile({
        title: deckTitle,
        slides,
      });
      downloadUint8Array(bytes, `${deckTitle}.pptx`);
    } catch (err: any) {
      alert('Error exporting PowerPoint presentation: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const bytes = await convertSlidesToPdf({
        title: deckTitle,
        slides,
      });
      downloadUint8Array(bytes, `${deckTitle}_Presentation.pdf`);
    } catch (err: any) {
      alert('Error exporting PDF presentation: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  // Keyboard navigation in Fullscreen Slideshow mode
  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Space') {
        setActiveSlideIdx((prev) => Math.min(slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveSlideIdx((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, slides.length]);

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
            {!isEmbedded && (
              <Link
                href="/"
                className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
            )}
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-orange-600/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold text-xs">
                P
              </div>
              <input
                type="text"
                value={deckTitle}
                onChange={(e) => setDeckTitle(e.target.value)}
                className="text-sm font-semibold bg-transparent hover:bg-secondary/40 focus:bg-secondary px-2 py-0.5 rounded border border-transparent focus:border-border outline-none transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pptx,.ppt,.txt,.md"
              className="hidden"
              onChange={handleImportPresentation}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-md border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Import Presentation</span>
            </button>

            <button
              onClick={() => setIsFullscreen(true)}
              className="px-3 py-1.5 rounded-md border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-primary" />
              <span>Present Slideshow</span>
            </button>

            <button
              onClick={handleExportPptx}
              disabled={isExporting}
              className="px-3 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PowerPoint (.pptx)</span>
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

        {/* Slide Formatting Toolbar */}
        <div className="border-t border-border px-4 py-1.5 bg-secondary/30 flex flex-wrap items-center gap-3 text-xs">
          {/* Themes */}
          <div className="flex items-center gap-1 pr-3 border-r border-border">
            <Palette className="w-3.5 h-3.5 text-muted-foreground mr-1" />
            <span className="text-[11px] text-muted-foreground mr-1">Theme:</span>
            {(['vermilion', 'dark', 'minimal'] as const).map((thm) => (
              <button
                key={thm}
                onClick={() => handleUpdateSlide({ theme: thm, backgroundColor: undefined })}
                className={`px-2 py-0.5 rounded capitalize text-[11px] font-medium transition-colors cursor-pointer ${
                  activeSlide.theme === thm && !activeSlide.backgroundColor
                    ? 'bg-primary text-white'
                    : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {thm}
              </button>
            ))}

            {/* Custom Background Color Picker */}
            <div className="relative flex items-center ml-1">
              <input
                ref={bgColorInputRef}
                type="color"
                value={activeSlide.backgroundColor || '#ffffff'}
                onChange={(e) =>
                  handleUpdateSlide({ backgroundColor: e.target.value, theme: 'custom' })
                }
                className="sr-only"
                id="slide-bg-color-picker"
              />
              <button
                onClick={() => bgColorInputRef.current?.click()}
                className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                  activeSlide.backgroundColor
                    ? 'bg-primary text-white'
                    : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
                }`}
                title="Pick Custom Background Color"
              >
                <div
                  className="w-3 h-3 rounded-full border border-current"
                  style={{ backgroundColor: activeSlide.backgroundColor || 'transparent' }}
                />
                <span>Color</span>
              </button>
            </div>
          </div>

          {/* Insert Media Toolbar (Images and Videos) */}
          <div className="flex items-center gap-1 pr-3 border-r border-border">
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
              title="Add Image to Slide"
            >
              <ImageIcon className="w-3.5 h-3.5 text-blue-500" />
              <span>Add Image</span>
            </button>

            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={handleInsertVideo}
            />
            <button
              onClick={() => videoInputRef.current?.click()}
              className="px-2 py-0.5 rounded text-[11px] font-medium hover:bg-secondary text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Add Video to Slide"
            >
              <VideoIcon className="w-3.5 h-3.5 text-emerald-500" />
              <span>Add Video</span>
            </button>
          </div>

          {/* Layouts */}
          <div className="flex items-center gap-1">
            <Layout className="w-3.5 h-3.5 text-muted-foreground mr-1" />
            <span className="text-[11px] text-muted-foreground mr-1">Layout:</span>
            {(['title', 'content', 'media', 'two-column'] as const).map((lay) => (
              <button
                key={lay}
                onClick={() => handleUpdateSlide({ layout: lay })}
                className={`px-2 py-0.5 rounded capitalize text-[11px] font-medium transition-colors cursor-pointer ${
                  activeSlide.layout === lay
                    ? 'bg-primary text-white'
                    : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {lay}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Slide Thumbnail Navigator */}
        <aside className="w-60 border-r border-border bg-sidebar flex flex-col shrink-0 select-none">
          <div className="p-3 border-b border-border flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Slides ({slides.length})
            </span>
            <button
              onClick={handleAddSlide}
              className="p-1 rounded hover:bg-secondary text-primary font-medium flex items-center gap-1 text-xs cursor-pointer"
              title="Add New Slide"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {slides.map((slide, idx) => {
              const isSelected = idx === activeSlideIdx;
              return (
                <div
                  key={slide.id}
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`group rounded-lg border p-2 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-primary ring-2 ring-primary/20 bg-accent/20'
                      : 'border-border bg-card/60 hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                    <span className="font-medium">Slide {idx + 1}</span>
                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateSlide(idx);
                        }}
                        className="hover:text-foreground p-0.5 cursor-pointer"
                        title="Duplicate"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSlide(idx);
                        }}
                        className="hover:text-red-500 p-0.5 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Micro Thumbnail with Background & Badges */}
                  <div
                    style={
                      slide.backgroundColor
                        ? { backgroundColor: slide.backgroundColor }
                        : undefined
                    }
                    className={`aspect-video rounded border border-border/80 p-2 flex flex-col justify-between overflow-hidden relative ${
                      !slide.backgroundColor
                        ? slide.theme === 'vermilion'
                          ? 'bg-primary text-white'
                          : slide.theme === 'dark'
                          ? 'bg-neutral-900 text-white'
                          : 'bg-card text-foreground'
                        : isDarkHex(slide.backgroundColor)
                        ? 'text-white'
                        : 'text-neutral-900'
                    }`}
                  >
                    <div>
                      <div className="text-[10px] font-bold truncate">
                        {slide.title || `Slide ${idx + 1}`}
                      </div>
                      {slide.subtitle && (
                        <div className="text-[8px] opacity-75 truncate">{slide.subtitle}</div>
                      )}
                    </div>

                    {/* Media Badges */}
                    {slide.media && slide.media.length > 0 && (
                      <div className="flex items-center gap-1 text-[8px] opacity-90 mt-auto pt-1">
                        {slide.media.some((m) => m.type === 'video') && (
                          <span className="px-1 py-0.5 rounded bg-black/60 text-white flex items-center gap-0.5">
                            <VideoIcon className="w-2.5 h-2.5" /> Video
                          </span>
                        )}
                        {slide.media.some((m) => m.type === 'image') && (
                          <span className="px-1 py-0.5 rounded bg-black/60 text-white flex items-center gap-0.5">
                            <ImageIcon className="w-2.5 h-2.5" /> Media
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Presentation Stage */}
        <main className="flex-1 bg-secondary/20 p-4 sm:p-8 flex flex-col items-center justify-center overflow-auto">
          {/* 16:9 Slide Canvas */}
          <div
            style={
              activeSlide.backgroundColor
                ? { backgroundColor: activeSlide.backgroundColor }
                : undefined
            }
            className={`w-full max-w-4xl aspect-video rounded-xl border border-border shadow-2xl overflow-hidden flex flex-col transition-all relative ${
              !activeSlide.backgroundColor
                ? activeSlide.theme === 'vermilion'
                  ? 'bg-primary text-white'
                  : activeSlide.theme === 'dark'
                  ? 'bg-neutral-950 text-neutral-100'
                  : 'bg-card text-foreground'
                : isDarkHex(activeSlide.backgroundColor)
                ? 'text-white'
                : 'text-neutral-900'
            }`}
          >
            <div className="w-full h-full p-6 sm:p-10 flex flex-col justify-between overflow-y-auto">
              {/* Header Ribbon Indicator */}
              <div
                className={`w-12 h-1 rounded-full mb-3 shrink-0 ${
                  activeSlide.theme === 'vermilion' ||
                  (activeSlide.backgroundColor && isDarkHex(activeSlide.backgroundColor))
                    ? 'bg-white/80'
                    : 'bg-primary'
                }`}
              />

              {/* Title & Subtitle Input Fields */}
              <div className="space-y-1 shrink-0">
                <input
                  type="text"
                  value={activeSlide.title}
                  onChange={(e) => handleUpdateSlide({ title: e.target.value })}
                  placeholder="Click to add title"
                  className="w-full bg-transparent border-none outline-none text-2xl sm:text-3xl font-extrabold tracking-tight placeholder:opacity-40"
                />
                <input
                  type="text"
                  value={activeSlide.subtitle || ''}
                  onChange={(e) => handleUpdateSlide({ subtitle: e.target.value })}
                  placeholder="Click to add subtitle"
                  className="w-full bg-transparent border-none outline-none text-xs sm:text-base opacity-75 placeholder:opacity-40"
                />
              </div>

              {/* Embedded Media Players & Images */}
              {activeSlide.media && activeSlide.media.length > 0 && (
                <div className="my-3 grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
                  {activeSlide.media.map((item) => (
                    <div
                      key={item.id}
                      className="relative group/media rounded-xl overflow-hidden border border-current/20 bg-black/20 shadow-md p-2 flex flex-col items-center justify-center"
                    >
                      {item.type === 'video' ? (
                        <div className="w-full flex flex-col">
                          <video
                            src={item.dataUrl}
                            controls
                            className="w-full max-h-48 sm:max-h-56 rounded-lg bg-black object-contain"
                          >
                            Your browser does not support the video tag.
                          </video>
                          <div className="mt-1 flex items-center justify-between text-[10px] opacity-75 px-1">
                            <span className="truncate">{item.name || 'Video Clip'}</span>
                            <button
                              onClick={() => handleRemoveMedia(item.id)}
                              className="text-red-400 hover:text-red-300 ml-2 cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ) : item.type === 'audio' ? (
                        <div className="w-full p-2">
                          <audio controls src={item.dataUrl} className="w-full" />
                          <div className="mt-1 flex items-center justify-between text-[10px] opacity-75">
                            <span className="truncate">{item.name || 'Audio Clip'}</span>
                            <button
                              onClick={() => handleRemoveMedia(item.id)}
                              className="text-red-400 hover:text-red-300 ml-2 cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="relative w-full flex items-center justify-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.dataUrl}
                            alt={item.name || 'Slide image'}
                            className="max-h-48 sm:max-h-56 rounded-lg object-contain shadow-xs"
                          />
                          <button
                            onClick={() => handleRemoveMedia(item.id)}
                            className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white hover:bg-red-600 opacity-0 group-hover/media:opacity-100 transition-opacity cursor-pointer"
                            title="Remove Image"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Rich Shapes / Cards */}
              {activeSlide.shapes && activeSlide.shapes.length > 0 && (
                <div className="my-2 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 shrink-0">
                  {activeSlide.shapes.map((s) => (
                    <div
                      key={s.id}
                      style={{
                        backgroundColor: s.fillColor || 'rgba(255,255,255,0.1)',
                        color: s.textColor || 'inherit',
                      }}
                      className="p-3 rounded-lg border border-current/20 shadow-xs"
                    >
                      {s.title && <div className="font-bold text-xs mb-0.5">{s.title}</div>}
                      {s.text && <div className="text-[11px] opacity-90">{s.text}</div>}
                    </div>
                  ))}
                </div>
              )}

              {/* Body Content / Bullet Lines */}
              <div className="flex-1 my-3 space-y-2 overflow-y-auto">
                {activeSlide.content.length === 0 && !activeSlide.media && (
                  <div className="text-xs opacity-40 italic py-2">
                    Click &apos;+ Add Bullet Point&apos; below, &apos;Add Image&apos;, &apos;Add Video&apos; above, or &apos;Import Presentation&apos; to add content.
                  </div>
                )}
                {activeSlide.content.map((bullet, bIdx) => (
                  <div key={bIdx} className="flex items-center gap-2.5">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        activeSlide.theme === 'vermilion' ||
                        (activeSlide.backgroundColor && isDarkHex(activeSlide.backgroundColor))
                          ? 'bg-white'
                          : 'bg-primary'
                      }`}
                    />
                    <input
                      type="text"
                      value={bullet}
                      onChange={(e) => {
                        const updated = [...activeSlide.content];
                        updated[bIdx] = e.target.value;
                        handleUpdateSlide({ content: updated });
                      }}
                      className="w-full bg-transparent border-b border-transparent focus:border-current/30 outline-none text-xs sm:text-sm font-medium"
                    />
                    <button
                      onClick={() => {
                        const updated = activeSlide.content.filter((_, i) => i !== bIdx);
                        handleUpdateSlide({ content: updated });
                      }}
                      className="opacity-0 hover:opacity-100 text-xs text-red-400 p-1 cursor-pointer"
                      title="Remove Point"
                    >
                      ×
                    </button>
                  </div>
                ))}

                <button
                  onClick={() =>
                    handleUpdateSlide({
                      content: [...activeSlide.content, 'New bullet point item'],
                    })
                  }
                  className="text-xs opacity-75 hover:opacity-100 flex items-center gap-1 pt-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Bullet Point</span>
                </button>
              </div>

              {/* Slide Footer */}
              <div className="pt-3 border-t border-current/10 flex items-center justify-between text-[11px] opacity-60 shrink-0">
                <span>Folix Presentation Studio</span>
                <span>
                  Slide {activeSlideIdx + 1} of {slides.length}
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* FULLSCREEN PRESENTATION SLIDESHOW MODAL */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center select-none animate-in fade-in duration-200">
          <div className="relative w-full max-w-6xl aspect-video p-6 sm:p-12 flex flex-col justify-between">
            <div
              style={
                activeSlide.backgroundColor
                  ? { backgroundColor: activeSlide.backgroundColor }
                  : undefined
              }
              className={`w-full h-full rounded-2xl p-8 sm:p-12 flex flex-col justify-between shadow-2xl overflow-y-auto ${
                !activeSlide.backgroundColor
                  ? activeSlide.theme === 'vermilion'
                    ? 'bg-primary text-white'
                    : activeSlide.theme === 'dark'
                    ? 'bg-neutral-900 text-white'
                    : 'bg-card text-foreground'
                  : isDarkHex(activeSlide.backgroundColor)
                  ? 'text-white'
                  : 'text-neutral-900'
              }`}
            >
              <div className="space-y-2">
                <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
                  {activeSlide.title}
                </h1>
                {activeSlide.subtitle && (
                  <h2 className="text-base sm:text-xl opacity-75 font-medium">
                    {activeSlide.subtitle}
                  </h2>
                )}
              </div>

              {/* Fullscreen Video / Media display */}
              {activeSlide.media && activeSlide.media.length > 0 && (
                <div className="my-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeSlide.media.map((item) => (
                    <div key={item.id} className="flex items-center justify-center">
                      {item.type === 'video' ? (
                        <video
                          src={item.dataUrl}
                          controls
                          className="w-full max-h-64 sm:max-h-80 rounded-xl bg-black"
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.dataUrl}
                          alt={item.name || 'Slide image'}
                          className="max-h-64 sm:max-h-80 rounded-xl object-contain shadow-lg"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Fullscreen Shapes */}
              {activeSlide.shapes && activeSlide.shapes.length > 0 && (
                <div className="my-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {activeSlide.shapes.map((s) => (
                    <div
                      key={s.id}
                      style={{
                        backgroundColor: s.fillColor || 'rgba(255,255,255,0.1)',
                        color: s.textColor || 'inherit',
                      }}
                      className="p-3.5 rounded-xl border border-current/20 shadow-md"
                    >
                      {s.title && <div className="font-bold text-sm mb-1">{s.title}</div>}
                      {s.text && <div className="text-xs opacity-90">{s.text}</div>}
                    </div>
                  ))}
                </div>
              )}

              {/* Fullscreen Content Bullets */}
              <div className="space-y-3 my-4">
                {activeSlide.content.map((point, i) => (
                  <div key={i} className="flex items-center gap-3 text-base sm:text-xl font-medium">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        activeSlide.theme === 'vermilion' ||
                        (activeSlide.backgroundColor && isDarkHex(activeSlide.backgroundColor))
                          ? 'bg-white'
                          : 'bg-primary'
                      }`}
                    />
                    <span>{point}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs opacity-60 pt-3 border-t border-current/15">
                <span>{deckTitle}</span>
                <span>
                  {activeSlideIdx + 1} / {slides.length}
                </span>
              </div>
            </div>

            {/* Floating Navigation Controls */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-neutral-900/80 backdrop-blur border border-white/10 rounded-full px-4 py-2 flex items-center gap-4 text-white text-xs">
              <button
                onClick={() => setActiveSlideIdx((prev) => Math.max(0, prev - 1))}
                disabled={activeSlideIdx === 0}
                className="hover:text-primary disabled:opacity-30 p-1 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span>
                {activeSlideIdx + 1} of {slides.length}
              </span>
              <button
                onClick={() => setActiveSlideIdx((prev) => Math.min(slides.length - 1, prev + 1))}
                disabled={activeSlideIdx === slides.length - 1}
                className="hover:text-primary disabled:opacity-30 p-1 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="w-px h-4 bg-white/20" />
              <button
                onClick={() => setIsFullscreen(false)}
                className="hover:text-primary p-1 flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Exit</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
