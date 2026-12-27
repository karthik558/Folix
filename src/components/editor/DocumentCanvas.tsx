'use client';

import { showNotice, requestText } from '@/components/common/AppDialog';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { readPreferences } from '@/lib/preferences';
import { usePdfStore } from '@/store/pdfStore';
import { getPdfjs, pdfSource, renderPdfPageToCanvas, extractPageTextItems } from '@/lib/pdf/pdfjs-loader';
import { Annotation, RedactionArea, FormFieldItem, DetectedTextItem, ElectronicSignature } from '@/types/pdf';
import { Trash2, Move, AlertTriangle, ScanText, Loader2, RefreshCw } from 'lucide-react';
import { measureEditedText, previewFamily, previewText, sourceBreaks } from '@/lib/pdf/editor-fonts';
import { nativeEdits, previewPage, type NativePatch } from '@/lib/pdf/native-text';
import { sourceMasks, replacement } from '@/lib/pdf/text-sections';
import { openTextRecognizer } from '@/lib/pdf/ocr';
import { hasRemainingInk, intersectsText, scanCache, scanSections } from '@/lib/pdf/scan-text';
import { SelectionIsland, SelectionData } from '@/components/common/SelectionIsland';

interface DocumentCanvasProps {
  onSign: () => void;
  onCanvasReady?: () => void;
}

interface DragState {
  type: 'annotation' | 'signature' | 'redaction';
  id: string;
  action: 'move' | 'resize';
  startMouseX: number;
  startMouseY: number;
  origX: number;
  origY: number;
  origWidth: number;
  origHeight: number;
}

function editorPixelRatio() {
  return readPreferences().highDpi ? Math.min(3, Math.max(2, window.devicePixelRatio * 1.5)) : 1;
}

// Keep the original canvas available for color sampling, OCR and undo. Only
// swap a finished PDF.js render into view, never a partially painted page.
const EditedPage = React.memo(function EditedPage({ bytes, index, patches }: {
  bytes: Uint8Array; index: number; patches: NativePatch[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.dataset.rendered = 'false';
    let stale = false;
    const render = async () => {
      const data = await previewPage(bytes, index, patches);
      if (stale) return;
      const frame = document.createElement('canvas');
      await renderPdfPageToCanvas(data, 0, frame, { scale: 1, pixelRatio: editorPixelRatio() });
      const target = ref.current;
      if (!target || stale) return;
      target.width = frame.width;
      target.height = frame.height;
      target.getContext('2d')!.drawImage(frame, 0, 0);
      target.dataset.rendered = 'true';
    };
    const timer = setTimeout(() => {
      void render().catch(() => {
        if (!stale) showNotice('Could not preview the edited PDF page. Undo the edit and try again.');
      });
    }, 35);
    return () => { stale = true; clearTimeout(timer); };
  }, [bytes, index, patches]);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" />;
}, (prev, next) => prev.bytes === next.bytes && prev.index === next.index &&
  prev.patches.length === next.patches.length && prev.patches.every((edit, i) =>
    edit.run === next.patches[i].run && edit.command === next.patches[i].command));

export function DocumentCanvas({ onCanvasReady, onSign }: DocumentCanvasProps) {
  const {
    pdfBytes,
    fileName,
    pageCount,
    currentPage,
    setCurrentPage,
    zoom,
    rotation,
    activeTool,
    annotations: committed,
    draft,
    addAnnotation,
    updateAnnotation,
    deleteAnnotation,
    redactions,
    addRedaction,
    updateRedaction,
    deleteRedaction,
    signatures,
    updateSignature,
    deleteSignature,
    selectedItemId,
    setSelectedItemId,
    setThumbnailForPage,
    setZoom,
    setActiveTool,
    undo,
    redo,
  } = usePdfStore();
  const annotations = React.useMemo(() => draft ? [...committed, draft] : committed, [committed, draft]);

  // PDF.js releases its own faces after rendering. Keep only the faces used
  // by selected or edited sections registered while this editor is mounted.
  const registered = useRef(new Set<FontFace>());
  useEffect(() => {
    const needed = new Set(annotations.flatMap(a => a.sourceFont ? [a.sourceFont.face] : []));
    for (const face of registered.current) if (!needed.has(face)) document.fonts.delete(face);
    for (const face of needed) if (!registered.current.has(face)) document.fonts.add(face);
    registered.current = needed;
  }, [annotations]);
  useEffect(() => () => {
    for (const face of registered.current) document.fonts.delete(face);
    registered.current.clear();
  }, []);
  const totalPages = Math.max(pageCount || 1, 1);

  // References to each page DOM container and canvas
  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<{ [pageIndex: number]: HTMLDivElement | null }>({});
  const canvasRefs = useRef<{ [pageIndex: number]: HTMLCanvasElement | null }>({});

  // Page dimensions and detected text items per page
  const [pageSizes, setPageSizes] = useState<{ [pageIndex: number]: { width: number; height: number } }>({});
  const [detectedTextsByPage, setDetectedTextsByPage] = useState<{ [pageIndex: number]: DetectedTextItem[] }>({});
  const native = React.useMemo(() => {
    const pages = new Map<number, NativePatch[]>();
    const ids = new Set<string>();
    for (const ann of committed) {
      const patches = nativeEdits(ann);
      if (!patches) continue;
      ids.add(ann.id);
      if (!patches.length) continue;
      const page = pages.get(ann.pageIndex) ?? [];
      page.push(...patches);
      pages.set(ann.pageIndex, page);
    }
    return { pages, ids };
  }, [committed]);

  // Use the undoable annotation list as the single source of replacement masks.
  const getErasedBoxesForPage = (page: number) =>
    committed.flatMap(a => a.pageIndex === page && !native.ids.has(a.id) ? sourceMasks(a) : []);

  // Interactive Drawing & Creation State
  const [drawingPage, setDrawingPage] = useState<number | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentBox, setCurrentBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [pencilPoints, setPencilPoints] = useState<{ x: number; y: number }[]>([]);

  // Drag & Move & Resize State for All Items
  const [dragState, setDragState] = useState<DragState | null>(null);

  // OCR & Batch operations
  const [analysis, setAnalysis] = useState<'page' | 'all' | null>(null);
  const [analysisPage, setAnalysisPage] = useState(0);
  const [analysisMessage, setAnalysisMessage] = useState('');
  const [ready, setReady] = useState(false);
  const job = useRef<AbortController | null>(null);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [showSections, setShowSections] = useState(false);

  const renderSeqRef = useRef(0);
  const scrolledPage = useRef<number | null>(1);
  const fitted = useRef(false);
  const isScrollingInternalRef = useRef(false);

  // 1. Continuous Multi-Page Render: Render all pages of the document to their respective canvases
  useEffect(() => {
    if (!pdfBytes || pdfBytes.byteLength === 0) return;

    let isMounted = true;
    const currentSeq = ++renderSeqRef.current;
    setReady(false);
    setDetectedTextsByPage({});
    setAnalysis(null);
    setAnalysisMessage('');

    const renderAllPages = async () => {
      const pdfjs = await getPdfjs();
      if (!isMounted) return;
      const task = pdfjs.getDocument({ ...pdfSource(pdfBytes), fontExtraProperties: true });
      try {
        const doc = await task.promise;
        const cached = scanCache.get(pdfBytes)?.get(rotation);
        const pixelRatio = editorPixelRatio();
        for (let p = 0; p < totalPages; p++) {
          if (!isMounted || currentSeq !== renderSeqRef.current) break;

          const canvas = canvasRefs.current[p];
          if (!canvas) continue;

          try {
            const dims = await renderPdfPageToCanvas(pdfBytes, p, canvas, {
              scale: 1,
              rotation,
              pixelRatio,
            }, doc);

            if (isMounted && currentSeq === renderSeqRef.current) {
              if (!fitted.current && containerRef.current) {
                fitted.current = true;
                const container = containerRef.current;
                const available = container.clientWidth - parseFloat(getComputedStyle(container).paddingLeft) * 2;
                if (available > 0 && usePdfStore.getState().zoom === 1) {
                  setZoom(Math.min(1, Math.floor(available / (dims.width * 1.5) * 100) / 100));
                }
              }
              setPageSizes(prev => ({ ...prev, [p]: dims }));
              const thumb = document.createElement('canvas');
              thumb.width = 180;
              thumb.height = Math.ceil(180 * dims.height / dims.width);
              thumb.getContext('2d')?.drawImage(canvas, 0, 0, thumb.width, thumb.height);
              setThumbnailForPage(p, thumb.toDataURL('image/jpeg', 0.7));
              const items = await extractPageTextItems(pdfBytes, p, 1, rotation, doc);
              if (isMounted && currentSeq === renderSeqRef.current) {
                const scanned = cached?.[p] ?? [];
                setDetectedTextsByPage(prev => ({ ...prev, [p]: [...items, ...scanned] }));
              }
            }
          } catch (cause) {
            const pageErr = cause instanceof Error ? cause : new Error(String(cause));
            if (isMounted && currentSeq === renderSeqRef.current && pageErr.name !== 'RenderingCancelledException') {
              console.warn(`Error rendering page ${p + 1}:`, pageErr);
            }
          }
        }

        if (isMounted && currentSeq === renderSeqRef.current) {
          setReady(true);
          onCanvasReady?.();
        }

      } catch (error) {
        if (isMounted) console.error('Could not render PDF', error);
      } finally {
        await task.destroy();
      }
    };

    renderAllPages();

    return () => {
      isMounted = false;
      job.current?.abort();
      job.current = null;
    };
  }, [pdfBytes, totalPages, rotation, setThumbnailForPage, onCanvasReady, setZoom]);

  // 2. Synchronize visible page on scroll
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (isScrollingInternalRef.current) return;

      const containerRect = container.getBoundingClientRect();
      const centerY = containerRect.top + containerRect.height / 2;

      let closestPage = 0;
      let minDistance = Infinity;

      for (let p = 0; p < totalPages; p++) {
        const el = pageRefs.current[p];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const pageCenterY = rect.top + rect.height / 2;
        const dist = Math.abs(pageCenterY - centerY);
        if (dist < minDistance) {
          minDistance = dist;
          closestPage = p;
        }
      }

      const newPageNum = closestPage + 1;
      if (newPageNum !== currentPage) {
        scrolledPage.current = newPageNum;
        setCurrentPage(newPageNum);
      }
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [totalPages, currentPage, setCurrentPage]);

  // 3. Scroll to page when currentPage changes from sidebar thumbnail click
  useEffect(() => {
    if (scrolledPage.current === currentPage) {
      scrolledPage.current = null;
      return;
    }
    const targetEl = pageRefs.current[currentPage - 1];
    if (targetEl && containerRef.current) {
      isScrollingInternalRef.current = true;
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const timer = setTimeout(() => {
        isScrollingInternalRef.current = false;
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [currentPage]);

  // 4. Complete Canvas Keyboard Shortcuts: Undo/Redo, Zoom, Tools, Nudge, Duplicate, Delete, Print
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.closest('[role="combobox"],[role="listbox"]')) return;
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      const isEditingText =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        document.activeElement?.hasAttribute('contenteditable');

      // Modifiers: ⌘/Ctrl shortcuts
      if (isCmdOrCtrl) {
        // Undo: ⌘Z
        if (e.key === 'z' || e.key === 'Z') {
          if (!isEditingText) {
            e.preventDefault();
            if (e.shiftKey) {
              redo();
            } else {
              undo();
            }
            return;
          }
        }

        // Redo: ⌘Y
        if (e.key === 'y' || e.key === 'Y') {
          if (!isEditingText) {
            e.preventDefault();
            redo();
            return;
          }
        }

        // Zoom In: ⌘+ or ⌘=
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setZoom(Math.min(zoom + 0.15, 3.0));
          return;
        }

        // Zoom Out: ⌘-
        if (e.key === '-') {
          e.preventDefault();
          setZoom(Math.max(zoom - 0.15, 0.4));
          return;
        }

        // Reset Zoom: ⌘0
        if (e.key === '0') {
          e.preventDefault();
          setZoom(1.0);
          return;
        }

        // Duplicate: ⌘D
        if (e.key === 'd' || e.key === 'D') {
          if (selectedItemId && !e.shiftKey && !isEditingText) {
            e.preventDefault();
            const ann = annotations.find((a) => a.id === selectedItemId);
            if (ann) {
              const dupId = `ann_${Date.now()}`;
              addAnnotation({
                ...ann,
                id: dupId,
                originalBox: undefined,
                x: ann.x + 20,
                y: ann.y + 20,
              });
              setSelectedItemId(dupId);
            }
            return;
          }
        }

        // Bold: ⌘B
        if (e.key === 'b' || e.key === 'B') {
          if (selectedItemId) {
            e.preventDefault();
            const ann = annotations.find((a) => a.id === selectedItemId);
            if (ann) {
              const next = ann.fontWeight === 'bold' ? 'normal' : 'bold';
              updateAnnotation(selectedItemId, {
                fontWeight: next,
                fontFamily: ann.fontFamily === 'bold' ? 'Arial' : ann.fontFamily,
              });
            }
          }
          return;
        }

        // Italic: ⌘I
        if (e.key === 'i' || e.key === 'I') {
          if (selectedItemId) {
            e.preventDefault();
            const ann = annotations.find((a) => a.id === selectedItemId);
            if (ann) {
              const next = ann.fontStyle === 'italic' ? 'normal' : 'italic';
              updateAnnotation(selectedItemId, { fontStyle: next });
            }
          }
          return;
        }

        // Underline: ⌘U
        if (e.key === 'u' || e.key === 'U') {
          if (selectedItemId) {
            e.preventDefault();
            const ann = annotations.find((a) => a.id === selectedItemId);
            if (ann) {
              const next = ann.textDecoration === 'underline' ? 'none' : 'underline';
              updateAnnotation(selectedItemId, { textDecoration: next });
            }
          }
          return;
        }

        // Print: ⌘P
        if (e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          window.print();
          return;
        }
      }

      // Deselect: Escape
      if (e.key === 'Escape') {
        if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
        setSelectedItemId(null);
        return;
      }

      // Delete: Delete / Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!isEditingText && selectedItemId) {
          e.preventDefault();
          if (annotations.some(a => a.id === selectedItemId)) deleteAnnotation(selectedItemId);
          else if (signatures.some(s => s.id === selectedItemId)) deleteSignature(selectedItemId);
          else deleteRedaction(selectedItemId);
          setSelectedItemId(null);
          return;
        }
      }

      // Single-Key Tool Switching & Navigation when NOT typing in input
      if (!isCmdOrCtrl && !e.altKey && !isEditingText) {
        if (e.key === 'v' || e.key === 'V') {
          setActiveTool('select');
          return;
        }
        if (e.key === 'h' || e.key === 'H') {
          setActiveTool('hand');
          return;
        }
        if (e.key === 't' || e.key === 'T') {
          setActiveTool('text');
          return;
        }
        if (e.key === 'd' || e.key === 'D') {
          setActiveTool('draw');
          return;
        }
        if (e.key === 'a' || e.key === 'A') {
          setActiveTool('highlight');
          return;
        }
        if (e.key === 'r' || e.key === 'R') {
          setActiveTool('rectangle');
          return;
        }
        if (e.key === 's' || e.key === 'S') {
          onSign();
          return;
        }
        if (e.key === 'x' || e.key === 'X') {
          setActiveTool('redact');
          return;
        }

        // Page navigation: [ and ]
        if (e.key === '[') {
          e.preventDefault();
          if (currentPage > 1) {
            setCurrentPage(currentPage - 1);
          }
          return;
        }
        if (e.key === ']') {
          e.preventDefault();
          if (currentPage < totalPages) {
            setCurrentPage(currentPage + 1);
          }
          return;
        }

        // Nudge selected annotation with Arrow keys
        if (selectedItemId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          const ann = annotations.find((a) => a.id === selectedItemId);
          if (ann) {
            e.preventDefault();
            const delta = e.shiftKey ? 10 : 2;
            let dx = 0;
            let dy = 0;
            if (e.key === 'ArrowUp') dy = -delta;
            if (e.key === 'ArrowDown') dy = delta;
            if (e.key === 'ArrowLeft') dx = -delta;
            if (e.key === 'ArrowRight') dx = delta;
            updateAnnotation(selectedItemId, {
              x: Math.max(0, ann.x + dx),
              y: Math.max(0, ann.y + dy),
            });
            return;
          }
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    selectedItemId,
    annotations,
    currentPage,
    totalPages,
    zoom,
    updateAnnotation,
    deleteAnnotation,
    deleteSignature,
    deleteRedaction,
    setSelectedItemId,
    setZoom,
    setActiveTool,
    setCurrentPage,
    undo,
    redo,
    addAnnotation,
  ]);

  // Keep the visible document intact. Publish a complete set of edit targets
  // only after analysis succeeds, so cancel and failure leave prior work intact.
  const analyze = async (scope: 'page' | 'all') => {
    if (!pdfBytes || !ready || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    const { signal } = controller;
    const targets = scope === 'all' ? Array.from({ length: totalPages }, (_, i) => i) : [currentPage - 1];
    setAnalysis(scope);
    setAnalysisPage(targets[0] + 1);
    setOcrProgress(0);
    setAnalysisMessage('');
    let engine: Awaited<ReturnType<typeof openTextRecognizer>> | undefined;
    const scan = document.createElement('canvas');
    const updates: Record<number, DetectedTextItem[]> = {};
    const recognized: Record<number, DetectedTextItem[]> = {};
    let count = 0, estimated = 0, direct = 0;
    try {
      const pdfjs = await getPdfjs();
      signal.throwIfAborted();
      const task = pdfjs.getDocument({ ...pdfSource(pdfBytes), fontExtraProperties: true });
      try {
        const doc = await task.promise;
        for (const index of targets) {
          signal.throwIfAborted();
          setAnalysisPage(index + 1);
          setOcrProgress(0);
          const size = await renderPdfPageToCanvas(pdfBytes, index, scan, { scale: 1, rotation, pixelRatio: 3 }, doc);
          const native = scope === 'all'
            ? await extractPageTextItems(pdfBytes, index, 1, rotation, doc, true)
            : (detectedTextsByPage[index] ?? []).filter(item => !item.id.startsWith('ocr_'));
          signal.throwIfAborted();
          direct += native.flatMap(section => section.lines ?? [section]).filter(line => line.native).length;
          // Hide native ink on the OCR input only. Never let OCR cover a PDF
          // font, including when the page also contains a scanned image.
          const ctx = scan.getContext('2d')!;
          const sx = scan.width / size.width, sy = scan.height / size.height;
          ctx.fillStyle = '#fff';
          for (const block of native) {
            for (const line of block.lines ?? [block]) {
              ctx.fillRect(line.x * sx - 2, line.y * sy - 2, line.width * sx + 4, line.height * sy + 4);
            }
          }
          if (!hasRemainingInk(ctx)) {
            updates[index] = native;
            recognized[index] = [];
            count += native.length;
            continue;
          }
          engine ??= await openTextRecognizer('eng', percent => {
            if (!signal.aborted) setOcrProgress(percent);
          });
          signal.throwIfAborted();
          const result = await engine.read(scan);
          signal.throwIfAborted();
          const scanned = scanSections(scan, index, size, result.lines, native);
          recognized[index] = scanned;
          updates[index] = [...native, ...scanned];
          count += native.length + scanned.length;
          estimated += scanned.length;
        }
      } finally {
        await task.destroy();
      }
      signal.throwIfAborted();
      const cache = scanCache.get(pdfBytes) ?? new Map();
      cache.set(rotation, { ...cache.get(rotation), ...recognized });
      scanCache.set(pdfBytes, cache);
      setDetectedTextsByPage(prev => ({ ...prev, ...updates }));
      const summary = scope === 'all' ? 'Rebuilt ' + totalPages + (totalPages === 1 ? ' page' : ' pages') : 'Page ' + (targets[0] + 1) + ' analyzed';
      const nativeCount = count - estimated;
      const detected = [
        nativeCount && nativeCount + ' PDF section' + (nativeCount === 1 ? '' : 's'),
        direct && direct + ' editable PDF text run' + (direct === 1 ? '' : 's'),
        estimated && estimated + ' scanned section' + (estimated === 1 ? '' : 's') + ' (estimated fonts)',
      ].filter(Boolean).join(' · ');
      setAnalysisMessage(summary + ' · ' + (detected || 'No text detected'));
    } catch {
      if (!signal.aborted) setAnalysisMessage('Analysis failed. Your text and edits are unchanged. Try again.');
    } finally {
      scan.width = scan.height = 0;
      await engine?.close().catch(() => {});
      if (job.current === controller) {
        job.current = null;
        setAnalysis(null);
      }
    }
  };

  // Selecting source text must not paint, mutate history or alter an export.
  const pendingCaret = useRef<{ id: string; offset: number } | null>(null);
  const handleStartEditText = (item: DetectedTextItem, pageIndex: number, point: {x: number; y: number}) => {
    const { lines, ...section } = item;
    const canvas = canvasRefs.current[pageIndex];
    const ctx = canvas?.getContext('2d');
    let color = '#000000', background = '#ffffff';
    if (ctx && canvas && pageSizes[pageIndex]) {
      const ratio = canvas.width / pageSizes[pageIndex].width;
      const first = lines?.[0] ?? item;
      const pixels = ctx.getImageData(Math.floor(item.x * ratio), Math.floor(item.y * ratio),
        Math.max(1, Math.ceil(Math.min(first.width, 240) * ratio)), Math.max(1, Math.ceil(first.height * ratio))).data;
      const counts = new Map<number, number>();
      let bg = 0xffffff;
      for (let i = 0; i < pixels.length; i += 4) {
        const rgb = pixels[i] * 65536 + pixels[i + 1] * 256 + pixels[i + 2];
        counts.set(rgb, (counts.get(rgb) ?? 0) + 1);
        if (counts.get(rgb)! > (counts.get(bg) ?? 0)) bg = rgb;
      }
      let ink = 0, maxContrast = 0;
      for (const [rgb, count] of counts) {
        if (count < 2) continue;
        const contrast = [0, 8, 16].reduce((d, shift) => d + Math.abs((bg >> shift & 255) - (rgb >> shift & 255)), 0);
        if (contrast > maxContrast) { ink = rgb; maxContrast = contrast; }
      }
      background = '#' + bg.toString(16).padStart(6, '0');
      color = '#' + ink.toString(16).padStart(6, '0');
    }
    // Resolve the initial click against the clicked line, including at a
    // non-default zoom. A freshly mounted textarea otherwise starts at 0.
    const rows = lines ?? [item];
    const rowIndex = rows.reduce((best, row, i) =>
      Math.abs(row.y + row.height / 2 - point.y) <
      Math.abs(rows[best].y + rows[best].height / 2 - point.y) ? i : best, 0);
    const row = rows[rowIndex];
    if (item.sourceFont && !registered.current.has(item.sourceFont.face)) {
      document.fonts.add(item.sourceFont.face);
      registered.current.add(item.sourceFont.face);
    }
    const measuredLines = lines && ctx && canvas && pageSizes[pageIndex]
      ? lines.map(line => ({ ...line, breaks: sourceBreaks(line, ctx, canvas.width / pageSizes[pageIndex].width) }))
      : lines;
    const advance = measureEditedText(row, row.text);
    let offset = row.text.length;
    if (advance) {
      const target = (point.x - row.x) * advance / row.width;
      let previous = 0;
      let prefix = '';
      for (const char of row.text) {
        const width = measureEditedText(row, prefix + char) ?? 0;
        if (target < (width + previous) / 2) { offset = prefix.length; break; }
        prefix += char;
        previous = width;
      }
    }
    pendingCaret.current = { id: item.id, offset: offset + rows.slice(0, rowIndex).reduce((n, r) => n + r.text.length + 1, 0) };
    usePdfStore.setState({
      selectedItemId: item.id,
      draft: {
        ...section, pageIndex, type: 'text', color,
        backgroundColor: 'transparent',
        originalBox: { ...section, lines: measuredLines, pageIndex, sourceColor: color, backgroundColor: background },
      },
    });
  };

  // Normalize mouse coordinates to specific page coordinate space
  const getCoordinatesForPage = (e: React.MouseEvent, pageIdx: number) => {
    const el = pageRefs.current[pageIdx];
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * el.offsetWidth / rect.width,
      y: (e.clientY - rect.top) * el.offsetHeight / rect.height,
    };
  };

  // Start dragging an item
  const handleItemDragStart = (
    e: React.MouseEvent,
    type: 'annotation' | 'signature' | 'redaction',
    id: string,
    action: 'move' | 'resize' = 'move',
    box: { x: number; y: number; width: number; height: number },
    pageIdx: number
  ) => {
    e.stopPropagation();
    setSelectedItemId(id);
    const coords = getCoordinatesForPage(e, pageIdx);
    setDragState({
      type,
      id,
      action,
      startMouseX: coords.x,
      startMouseY: coords.y,
      origX: box.x,
      origY: box.y,
      origWidth: box.width,
      origHeight: box.height,
    });
  };

  const pan = useRef<{ x: number; y: number } | null>(null);
  const handleMouseDownOnPage = async (e: React.MouseEvent<HTMLDivElement>, pageIdx: number) => {
    setSelectedItemId(null);

    if (activeTool === 'select') return;
    if (activeTool === 'hand') {
      pan.current = { x: e.clientX, y: e.clientY };
      return;
    }
    if (activeTool === 'stamp') {
      document.querySelector<HTMLInputElement>('input[data-editor-image]')?.click();
      return;
    }
    if (activeTool === 'comment' || activeTool === 'link') {
      const link = activeTool === 'link';
      const text = (await requestText(link ? 'Web address (https://…)' : 'Note text'))?.trim();
      if (!text) return;
      if (link && !URL.canParse(text)) return showNotice('Enter a full https:// or http:// address.');
      if (link && !/^https?:\/\//i.test(text)) return showNotice('Use a web address.');
      const id = crypto.randomUUID();
      addAnnotation({ id, type: 'text', pageIndex: pageIdx, ...getCoordinatesForPage(e, pageIdx),
        width: Math.max(120, text.length * 8), height: 22, text, fontSize: 12,
        href: link ? text : undefined, textDecoration: link ? 'underline' : 'none',
        color: link ? '#174db4' : '#161616', backgroundColor: link ? 'transparent' : '#fef08a' });
      setSelectedItemId(id);
      setActiveTool('select');
      return;
    }

    const coords = getCoordinatesForPage(e, pageIdx);
    setIsDrawing(true);
    setDrawingPage(pageIdx);
    setStartPoint(coords);

    if (activeTool === 'draw') {
      setPencilPoints([coords]);
    } else if (activeTool === 'text') {
      // Check if user clicked directly on or very close to an existing detected text item!
      const pTexts = detectedTextsByPage[pageIdx] || [];
      const clickedItem = pTexts.find((it) => {
        if (annotations.some(a => a.id === it.id)) return false;
        return (
          coords.x >= it.x - 4 &&
          coords.x <= it.x + it.width + 4 &&
          coords.y >= it.y - 4 &&
          coords.y <= it.y + it.height + 4
        );
      });

      if (clickedItem) {
        handleStartEditText(clickedItem, pageIdx, coords);
        setIsDrawing(false);
        setDrawingPage(null);
        return;
      }

      const nearest = pTexts.reduce<DetectedTextItem | undefined>((best, item) => {
        const distance = (row: DetectedTextItem) => Math.hypot(
          Math.max(row.x - coords.x, coords.x - row.x - row.width, 0),
          Math.max(row.y - coords.y, coords.y - row.y - row.height, 0)
        );
        return distance(item) <= 72 && (!best || distance(item) < distance(best)) ? item : best;
      }, undefined);
      const newId = `text_${Date.now()}`;
      addAnnotation({
        id: newId,
        pageIndex: pageIdx,
        type: 'text',
        x: coords.x,
        y: coords.y,
        width: 140,
        height: 24,
        text: '',
        sourceFont: nearest?.sourceFont,
        fontSize: nearest?.fontSize ?? 14,
        fontFamily: nearest?.fontFamily ?? 'Arial',
        fontWeight: nearest?.fontWeight ?? 'normal',
        fontStyle: nearest?.fontStyle ?? 'normal',
        lineHeight: nearest?.lineHeight,
        baseline: nearest?.baseline,
        color: '#000000',
        backgroundColor: 'transparent',
      });
      setSelectedItemId(newId);
      setIsDrawing(false);
      setDrawingPage(null);
    } else if (activeTool === 'form') {
      const newId = `field_${Date.now()}`;
      addAnnotation({
        id: newId,
        pageIndex: pageIdx,
        type: 'rectangle',
        x: coords.x,
        y: coords.y,
        width: 160,
        height: 28,
        color: '#F05724',
        fillColor: 'rgba(240, 87, 36, 0.1)',
        strokeWidth: 1.5,
      });
      setIsDrawing(false);
      setDrawingPage(null);
    }
  };

  const handleMouseMoveOnPage = (e: React.MouseEvent<HTMLDivElement>, pageIdx: number) => {
    const coords = getCoordinatesForPage(e, pageIdx);
    const pSize = pageSizes[pageIdx] || { width: 595, height: 842 };

    if (pan.current && e.buttons && activeTool === 'hand') {
      containerRef.current?.scrollBy(pan.current.x - e.clientX, pan.current.y - e.clientY);
      pan.current = { x: e.clientX, y: e.clientY };
      return;
    }
    // 1. Process active item dragging or resizing
    if (dragState) {
      const dx = coords.x - dragState.startMouseX;
      const dy = coords.y - dragState.startMouseY;

      if (dragState.action === 'move') {
        const newX = Math.max(0, Math.min(pSize.width - 20, dragState.origX + dx));
        const newY = Math.max(0, Math.min(pSize.height - 20, dragState.origY + dy));

        if (dragState.type === 'annotation') {
          updateAnnotation(dragState.id, { x: newX, y: newY });
        } else if (dragState.type === 'signature') {
          updateSignature(dragState.id, { x: newX, y: newY });
        } else if (dragState.type === 'redaction') {
          updateRedaction(dragState.id, { x: newX, y: newY });
        }
      } else if (dragState.action === 'resize') {
        const newW = Math.max(24, dragState.origWidth + dx);
        const newH = Math.max(16, dragState.origHeight + dy);

        if (dragState.type === 'annotation') {
          updateAnnotation(dragState.id, { width: newW, height: newH });
        } else if (dragState.type === 'signature') {
          updateSignature(dragState.id, { width: newW, height: newH });
        } else if (dragState.type === 'redaction') {
          updateRedaction(dragState.id, { width: newW, height: newH });
        }
      }
      return;
    }

    // 2. Process active drawing or box selection
    if (!isDrawing || !startPoint || drawingPage !== pageIdx) return;

    if (activeTool === 'draw') {
      setPencilPoints((prev) => [...prev, coords]);
    } else if (activeTool === 'highlight' || activeTool === 'rectangle' || activeTool === 'redact') {
      const x = Math.min(startPoint.x, coords.x);
      const y = Math.min(startPoint.y, coords.y);
      const width = Math.abs(coords.x - startPoint.x);
      const height = Math.abs(coords.y - startPoint.y);
      setCurrentBox({ x, y, width, height });
    }
  };

  const handleMouseUpOnPage = (event: React.MouseEvent, pageIdx: number) => {
    pan.current = null;
    if (dragState) {
      setDragState(null);
      return;
    }

    if (!isDrawing || drawingPage !== pageIdx) return;
    setIsDrawing(false);

    const pSize = pageSizes[pageIdx] || { width: 595, height: 842 };

    // Save pencil drawing stroke if points exist
    if (activeTool === 'draw' && pencilPoints.length > 1) {
      addAnnotation({
        id: `draw_${Date.now()}`,
        pageIndex: pageIdx,
        type: 'draw',
        x: 0,
        y: 0,
        width: pSize.width,
        height: pSize.height,
        points: [...pencilPoints],
        color: '#F05724',
        strokeWidth: 2.5,
      });
    }

    // Pointer-up can arrive before React commits the final move event.
    const end = getCoordinatesForPage(event, pageIdx);
    const box = startPoint && {
      x: Math.min(startPoint.x, end.x),
      y: Math.min(startPoint.y, end.y),
      width: Math.abs(end.x - startPoint.x),
      height: Math.abs(end.y - startPoint.y),
    };
    if (box && box.width > 5 && box.height > 5) {
      if (activeTool === 'highlight') {
        addAnnotation({
          id: `hl_${Date.now()}`,
          pageIndex: pageIdx,
          type: 'highlight',
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          color: '#fef08a',
          opacity: 0.45,
        });
      } else if (activeTool === 'rectangle') {
        addAnnotation({
          id: `rect_${Date.now()}`,
          pageIndex: pageIdx,
          type: 'rectangle',
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          color: '#F05724',
          strokeWidth: 2,
        });
      } else if (activeTool === 'redact') {
        addRedaction({
          id: `redact_${Date.now()}`,
          pageIndex: pageIdx,
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          reason: 'Permanent Redaction',
        });
      }
    }

    setCurrentBox(null);
    setStartPoint(null);
    setPencilPoints([]);
    setDrawingPage(null);
  };

  const selectionBox = useCallback(({ rect }: SelectionData) => {
    for (const [index, element] of Object.entries(pageRefs.current)) {
      if (!element) continue;
      const bounds = element.getBoundingClientRect();
      if (rect.top < bounds.top || rect.bottom > bounds.bottom || rect.left < bounds.left || rect.right > bounds.right) continue;
      const ratio = element.offsetWidth / bounds.width;
      return { pageIndex: Number(index), x: (rect.left - bounds.left) * ratio,
        y: (rect.top - bounds.top) * ratio, width: rect.width * ratio, height: rect.height * ratio };
    }
    showNotice('Select text within one page.');
    return null;
  }, []);

  const handleSelectionHighlight = (data: SelectionData) => {
    const box = selectionBox(data);
    if (box) addAnnotation({ ...box, id: crypto.randomUUID(), type: 'highlight', color: '#facc15', opacity: 0.45 });
  };

  const handleSelectionRedact = (data: SelectionData) => {
    const box = selectionBox(data);
    if (box) addRedaction({ ...box, id: crypto.randomUUID() });
  };

  const handleSelectionComment = (data: SelectionData) => {
    const box = selectionBox(data);
    if (box) addAnnotation({ ...box, id: crypto.randomUUID(), type: 'text', width: 200, height: 24,
      text: data.text.slice(0, 40), fontSize: 12, color: '#1e293b', backgroundColor: '#fef08a' });
  };

  const activePageDetectedTexts = detectedTextsByPage[currentPage - 1] || [];

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto canvas-workspace p-3 sm:p-6 flex flex-col items-start justify-start relative min-h-full"
    >
      {/* Permanent OCR & Text Detection Action Bar */}
      <div className="mb-4 mx-auto w-full max-w-3xl flex flex-wrap items-center justify-between gap-2.5 bg-card/95 backdrop-blur-md px-4 py-2 rounded-lg border border-border shadow-xs text-xs relative z-30">
        <div className="flex items-center gap-2 text-foreground font-semibold">
          <ScanText className="w-4 h-4 text-primary shrink-0" />
          <span>
            {totalPages > 1 ? `Page ${currentPage} of ${totalPages} — ` : ''}
            {activePageDetectedTexts.length > 0
              ? `${activePageDetectedTexts.length} text section${activePageDetectedTexts.length === 1 ? '' : 's'} detected`
              : ready ? 'No text found · Try Rebuild' : 'Analyzing text…'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => { setShowSections(!showSections); setActiveTool('select'); }}
            aria-pressed={showSections}
            className="px-3 py-1.5 rounded-lg bg-secondary text-foreground hover:bg-accent"
          >
            {showSections ? 'Hide text outlines' : 'Show text outlines'}
          </button>

          <button
            onClick={() => analyze('all')}
            disabled={!!analysis || !ready}
            title="Reanalyze text and fonts on every page, including scanned areas"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary font-semibold disabled:opacity-50"
          >
            <RefreshCw className="size-3.5" /> Rebuild
          </button>
          <button
            onClick={() => analyze('page')}
            disabled={!!analysis || !ready}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary hover:bg-accent disabled:opacity-50"
            title="Recognize scanned English text on this page"
          >
            <ScanText className="size-3.5" /> Run OCR on Page {currentPage}
          </button>
        </div>
        {(analysis || analysisMessage) && (
          <div className="flex items-center gap-2 w-full text-muted-foreground">
            {analysis && <Loader2 className="size-3.5 animate-spin" />}
            <span role="status">{analysis
              ? (analysis === 'all' ? 'Rebuilding' : 'Scanning') + ' page ' + analysisPage + ' of ' + totalPages + ' · ' + ocrProgress + '%'
              : analysisMessage}</span>
            <button className="ml-auto font-semibold text-foreground" onClick={() => {
              if (analysis) job.current?.abort();
              setAnalysisMessage(analysis ? 'Analysis canceled. Edits preserved.' : '');
            }}>{analysis ? 'Cancel' : 'Dismiss'}</button>
          </div>
        )}
      </div>

      {/* Continuous Document View: Render all pages vertically */}
      <div className="flex flex-col items-center gap-6 pb-12 w-max min-w-full">
        {Array.from({ length: totalPages }, (_, p) => {
          const pageNum = p + 1;
          const pSize = pageSizes[p] || { width: 595, height: 842 };
          const patches = native.pages.get(p);
          const pAnnotations = annotations.filter((a) => a.pageIndex === p);
          const pRedactions = redactions.filter((r) => r.pageIndex === p);
          const pSignatures = signatures.filter((s) => s.pageIndex === p);
          const pDetectedTexts = (detectedTextsByPage[p] || []).filter(item =>
            !item.id.startsWith('ocr_') || !pAnnotations.some(a => a.originalBox && intersectsText(item, a.originalBox)));
          const replacedAnnotationIds = new Set(pAnnotations.map((a) => a.id));

          return (
            <div key={`page_wrapper_${p}`} className="flex flex-col items-center gap-1.5">
              {/* Page Number Indicator Above Sheet */}
              <div className="flex items-center justify-between w-full px-1 text-[11px] font-semibold text-muted-foreground select-none">
                <span className="font-mono">Page {pageNum} of {totalPages}</span>
                {currentPage === pageNum && (
                  <span className="text-[10px] bg-primary/10 text-primary font-bold px-1.5 py-0.2 rounded">
                    Active Page
                  </span>
                )}
              </div>

              {/* The Interactive Page Sheet */}
              <div
                ref={(el) => {
                  pageRefs.current[p] = el;
                }}
                onMouseDown={(e) => handleMouseDownOnPage(e, p)}
                onMouseMove={(e) => handleMouseMoveOnPage(e, p)}
                onMouseUp={e => handleMouseUpOnPage(e, p)}
                style={{
                  zoom: zoom * 1.5,
                  width: pSize.width,
                  height: pSize.height,
                }}
                className={`relative document-sheet select-none overflow-hidden shadow-md rounded-xs shrink-0 cursor-default transition-shadow ${
                  currentPage === pageNum ? 'ring-2 ring-primary/40' : 'border border-border/60'
                }`}
              >
                {/* 1. PDF Render Canvas Layer (2x Retina crisp pixel buffer, exact CSS display size) */}
                <canvas
                  ref={(el) => {
                    canvasRefs.current[p] = el;
                  }}
                  style={{
                    width: pSize.width,
                    height: pSize.height,
                  }}
                  className="absolute inset-0 pointer-events-none"
                />

                {pdfBytes && patches && <EditedPage bytes={pdfBytes} index={p} patches={patches} />}

                {/* 1.5. Original Text Erasure Mask Layer (Permanently covers original text at original coordinates) */}
                <div
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  style={{ zIndex: 12 }}
                >
                  {getErasedBoxesForPage(p).map((box, bIdx) => (
                    <div
                      key={`erase_${box.id || bIdx}_${Math.round(box.x)}_${Math.round(box.y)}`}
                      style={{
                        position: 'absolute',
                        left: `${box.x}px`,
                        top: `${box.y - .65}px`,
                        width: `${box.width}px`,
                        height: `${box.height + 1.3}px`,
                        backgroundColor: box.backgroundColor || '#FFFFFF',
                        zIndex: 12,
                      }}
                      className="pointer-events-none select-none"
                    />
                  ))}
                </div>

                {/* 2. SVG Drawing Layer for Pencil Strokes */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
                  {pAnnotations
                    .filter((a) => a.type === 'draw' && a.points && a.points.length > 1)
                    .map((a) => (
                      <polyline
                        key={a.id}
                        points={a.points!.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                        fill="none"
                        stroke={a.color || '#F05724'}
                        strokeWidth={a.strokeWidth || 2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  {isDrawing && drawingPage === p && pencilPoints.length > 1 && (
                    <polyline
                      points={pencilPoints.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                      fill="none"
                      stroke="#F05724"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </svg>

                {/* 3. Interactive Detected Text Layer (Auto-detected from PDF text stream / OCR) */}
                {(activeTool === 'select' || activeTool === 'text') && (
                  <div className="absolute inset-0 w-full h-full pointer-events-none z-15">
                    {pDetectedTexts.map((item) => {
                      if (replacedAnnotationIds.has(item.id)) return null;

                      return (
                        <div
                          key={item.id}
                          onMouseDown={event => event.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditText(item, p, getCoordinatesForPage(e, p));
                          }}
                          style={{
                            left: item.x,
                            top: item.y,
                            width: item.width,
                            height: item.height,
                          }}
                          title="Click to edit text"
                          className={`absolute pointer-events-auto cursor-text rounded-xs hover:ring-1 hover:ring-primary group ${showSections ? 'ring-1 ring-primary/40' : ''}`}
                        >
                          <span className="opacity-0 group-hover:opacity-100 absolute -top-5 left-0 bg-primary text-white text-[9px] font-sans px-1.5 py-0.5 rounded shadow-sm pointer-events-none whitespace-nowrap z-30 font-medium">
                            Edit text
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 4. Interactive Annotations, Images, Signatures & Redactions Layer */}
                <div className="absolute inset-0 w-full h-full pointer-events-none z-20">
                  {/* Active Drawing Box Preview */}
                  {isDrawing && drawingPage === p && currentBox && (
                    <div
                      style={{
                        left: currentBox.x,
                        top: currentBox.y,
                        width: currentBox.width,
                        height: currentBox.height,
                      }}
                      className={`absolute border-2 pointer-events-none ${
                        activeTool === 'redact'
                          ? 'border-red-600 bg-red-600/30'
                          : activeTool === 'highlight'
                          ? 'border-yellow-400 bg-yellow-300/40'
                          : 'border-primary bg-accent/40'
                      }`}
                    />
                  )}

                  {/* Rendered User Annotations (Text, Images, Shapes, Highlights) */}
                  {pAnnotations.map((ann) => {
                    if (ann.type === 'draw' || ann.hidden) return null;
                    const isSelected = selectedItemId === ann.id;
                    const marginTools = ann.originalBox && ann.x >= 40;
                    const single = ann.originalBox?.lines?.length === 1 ? ann.originalBox.lines[0] : undefined;
                    const metrics = single && (nativeEdits(ann)?.[0] ?? single.native);

                    return (
                      <div
                        key={ann.id}
                        onMouseDown={event => event.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedItemId(ann.id);
                        }}
                        style={{
                          left: ann.x,
                          top: ann.y,
                          width: ann.width,
                          height: ann.height,
                          backgroundColor:
                            ann.backgroundColor ||
                            ann.fillColor ||
                            (ann.type === 'highlight' ? 'rgba(254, 240, 138, 0.5)' : 'transparent'),
                          borderColor: isSelected ? 'var(--primary)' : (ann.color || 'transparent'),
                          borderWidth: ann.type === 'text' ? 0 : isSelected ? 1.5 : (ann.type === 'rectangle' ? ann.strokeWidth || 2 : 0),
                        }}
                        className={`absolute group ${activeTool === 'redact' ? 'pointer-events-none' : 'pointer-events-auto'} rounded-xs transition-shadow ${
                          isSelected
                            ? ann.originalBox ? 'outline outline-1 outline-primary/70 outline-offset-1 z-35'
                              : 'ring-2 ring-primary/80 ring-offset-1 shadow-xs z-35'
                            : 'hover:ring-1 hover:ring-primary/50'
                        }`}
                      >
                        {/* Keep controls out of the lines above and below existing text. */}
                        {isSelected && (
                          <div
                            onMouseDown={(e) => handleItemDragStart(e, 'annotation', ann.id, 'move', ann, p)}
                            style={marginTools ? { left: 2 - ann.x, top: 0 } : undefined}
                            className={`absolute flex items-center gap-1 bg-card border border-border rounded cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground text-[10px] z-40 select-none ${marginTools ? 'p-0.5' : '-top-6 left-0 px-1.5 py-0.5 shadow-sm'}`}
                            title="Drag to reposition"
                          >
                            <Move className="w-2.5 h-2.5" />
                            {!marginTools && <span>Move</span>}
                          </div>
                        )}

                        {/* Text Editing Box (Proper padding, vertical alignment, and auto-growing width) */}
                        {ann.type === 'text' && (
                          <div className="w-full h-full">
                            {(ann.originalBox || ann.sourceFont) && ann !== draft && !native.ids.has(ann.id) && (
                              <svg aria-hidden className="absolute inset-0 pointer-events-none overflow-visible" width="100%" height="100%">
                                {ann.text?.split('\n').map((value, index) => {
                                  const { text: line, offset } = replacement(ann, index, value);
                                  return !line ? null : (
                                  <text key={index} x={ann.textAlign === 'center' ? ann.width / 2 : ann.textAlign === 'right' ? ann.width : offset}
                                    textAnchor={ann.textAlign === 'center' ? 'middle' : ann.textAlign === 'right' ? 'end' : 'start'}
                                    y={(ann.baseline ?? (ann.fontSize || 14) * .9) + index * (ann.lineHeight || (ann.fontSize || 14) * 1.15)}
                                    style={{ whiteSpace: 'pre', fontFamily: previewFamily(ann), fontSize: ann.fontSize, fontWeight: ann.fontWeight,
                                      fontStyle: ann.fontStyle, textDecoration: ann.textDecoration, fill: ann.color }}>{previewText(ann, line)}</text>
                                  );
                                })}
                              </svg>
                            )}
                            <textarea
                              aria-label="Edit text section"
                              ref={field => {
                                if (field && pendingCaret.current?.id === ann.id) {
                                  const { offset } = pendingCaret.current;
                                  field.setSelectionRange(offset, offset);
                                  pendingCaret.current = null;
                                }
                              }}
                              spellCheck={false}
                              wrap="off"
                              value={ann.text ?? ''}
                              autoFocus={isSelected}
                              onFocus={() => setSelectedItemId(ann.id)}
                              onChange={(e) => {
                                const newText = e.target.value;
                                const fontSize = ann.fontSize || 14;
                                const lines = newText.split('\n');
                                const ctx = document.createElement('canvas').getContext('2d');
                                if (ctx) ctx.font = `${ann.fontStyle || 'normal'} ${ann.fontWeight || 'normal'} ${fontSize}px ${previewFamily(ann)}`;
                                const box = ann.originalBox;
                                const edits = nativeEdits({ ...ann, text: newText });
                                const measured = edits ? Math.max(0, ...edits.map(edit => edit.width)) : Math.max(...lines.map((line, index) => {
                                  const edit = replacement(ann, index, line);
                                  return edit.offset + (ctx?.measureText(previewText(ann, edit.text)).width ?? 0);
                                }));
                                // Preserve the source bounds through the first edit. Only
                                // expand when the replacement needs more space or lines.
                                const width = box ? Math.max(box.width, measured) : Math.max(ann.width, measured + 3);
                                const pitch = ann.lineHeight || fontSize * 1.15;
                                const height = box?.lines && fontSize === box.lines[0]?.fontSize
                                  ? box.height + Math.max(0, lines.length - box.lines.length) * pitch
                                  : Math.max(ann.height, pitch * lines.length);
                                updateAnnotation(ann.id, { text: newText, width, height, ...(ann.href ? { href: newText } : {}) });
                              }}
                              onKeyDown={(e) => {
                                const isCmdOrCtrl = e.metaKey || e.ctrlKey;
                                if (isCmdOrCtrl) {
                                  if (['b', 'i', 'u'].includes(e.key.toLowerCase())) e.stopPropagation();
                                  if (e.key === 'b' || e.key === 'B') {
                                    e.preventDefault();
                                    const next = ann.fontWeight === 'bold' ? 'normal' : 'bold';
                                    updateAnnotation(ann.id, {
                                      fontWeight: next,
                                      fontFamily: ann.fontFamily === 'bold' ? 'Arial' : ann.fontFamily,
                                    });
                                  } else if (e.key === 'i' || e.key === 'I') {
                                    e.preventDefault();
                                    const next = ann.fontStyle === 'italic' ? 'normal' : 'italic';
                                    updateAnnotation(ann.id, { fontStyle: next });
                                  } else if (e.key === 'u' || e.key === 'U') {
                                    e.preventDefault();
                                    const next = ann.textDecoration === 'underline' ? 'none' : 'underline';
                                    updateAnnotation(ann.id, { textDecoration: next });
                                  }
                                }
                              }}
                              style={{
                                fontSize: ann.fontSize || 14,
                                fontFamily: previewFamily({ ...ann, sourceFont: undefined }),
                                letterSpacing: metrics && metrics.spacing + 'px',
                                transformOrigin: 'left center',
                                transform: metrics && metrics.scale !== 100 ? 'scaleX(' + metrics.scale / 100 + ')' : undefined,
                                width: metrics && metrics.scale !== 100 ? 10000 / metrics.scale + '%' : undefined,
                                fontWeight: ann.fontWeight || 'normal',
                                fontStyle: ann.fontStyle || 'normal',
                                textDecoration: ann.textDecoration || 'none',
                                textAlign: ann.textAlign || 'left',
                                color: ann.originalBox || ann.sourceFont ? 'transparent' : ann.color || '#000000',
                                caretColor: 'var(--primary)',
                                backgroundColor: 'transparent',
                                lineHeight: (ann.lineHeight || (ann.originalBox && !ann.text?.includes('\n') ? ann.height : (ann.fontSize || 14) * 1.15)) + 'px',
                              }}
                              className="block h-full w-full resize-none overflow-hidden border-none outline-none p-0 m-0 select-text cursor-text bg-transparent"
                            />
                          </div>
                        )}

                        {/* Inserted Image Graphic */}
                        {ann.type === 'image' && ann.imageDataUrl && (
                          <div
                            onMouseDown={(e) => handleItemDragStart(e, 'annotation', ann.id, 'move', ann, p)}
                            className="w-full h-full relative cursor-grab active:cursor-grabbing"
                            style={{
                              opacity: ann.opacity ?? 1,
                              transform: `rotate(${ann.rotation || 0}deg) scaleX(${ann.flipX ? -1 : 1}) scaleY(${ann.flipY ? -1 : 1})`,
                              filter:
                                ann.filter === 'grayscale'
                                  ? 'grayscale(100%)'
                                  : ann.filter === 'sepia'
                                  ? 'sepia(100%)'
                                  : ann.filter === 'contrast'
                                  ? 'contrast(160%)'
                                  : ann.filter === 'invert'
                                  ? 'invert(100%)'
                                  : 'none',
                            }}
                          >
                            <img
                              src={ann.imageDataUrl}
                              alt="Inserted Graphic"
                              className="w-full h-full object-contain pointer-events-none select-none"
                            />
                          </div>
                        )}

                        {/* Delete button on selection */}
                        {isSelected && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteAnnotation(ann.id);
                              setSelectedItemId(null);
                            }}
                            style={marginTools ? { left: 19 - ann.x, top: 0 } : undefined}
                            className={marginTools
                              ? 'absolute p-0.5 rounded bg-card text-destructive hover:bg-secondary z-40'
                              : 'absolute -top-6 -right-3 p-1 rounded-full bg-red-600 text-white shadow-md hover:bg-red-700 cursor-pointer z-40'}
                            title="Delete item"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}

                        {/* Bottom-right Corner Resize Handle */}
                        {isSelected && (
                          <div
                            onMouseDown={(e) => handleItemDragStart(e, 'annotation', ann.id, 'resize', ann, p)}
                            style={marginTools ? { left: pSize.width - ann.x - 15, top: 0 } : undefined}
                            className="absolute -bottom-2 -right-2 w-3 h-3 bg-primary rounded-sm border-2 border-white shadow-sm cursor-se-resize z-40"
                            title="Drag to resize"
                          ></div>
                        )}
                      </div>
                    );
                  })}

                  {/* Rendered Signatures */}
                  {pSignatures.map((sig) => {
                    const isSelected = selectedItemId === sig.id;

                    return (
                      <div
                        key={sig.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedItemId(sig.id);
                        }}
                        style={{
                          left: sig.x,
                          top: sig.y,
                          width: sig.width,
                          height: sig.height,
                        }}
                        className={`absolute group ${activeTool === 'redact' ? 'pointer-events-none' : 'pointer-events-auto'} border border-dashed border-primary/60 p-1 bg-white/40 backdrop-blur-[2px] rounded ${
                          isSelected ? 'ring-2 ring-primary ring-offset-1 z-35' : 'hover:ring-1 hover:ring-primary/40'
                        }`}
                      >
                        {isSelected && (
                          <div
                            onMouseDown={(e) => handleItemDragStart(e, 'signature', sig.id, 'move', sig, p)}
                            className="absolute -top-6 left-0 flex items-center gap-1 bg-card border border-border px-1.5 py-0.5 rounded shadow-sm cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground text-[10px] z-40 select-none"
                            title="Drag to reposition signature"
                          >
                            <Move className="w-2.5 h-2.5" />
                            <span>Move Signature</span>
                          </div>
                        )}

                        <div
                          onMouseDown={(e) => handleItemDragStart(e, 'signature', sig.id, 'move', sig, p)}
                          className="w-full h-full cursor-grab active:cursor-grabbing"
                        >
                          <img
                            src={sig.dataUrl}
                            alt="Signature"
                            className="w-full h-full object-contain pointer-events-none select-none"
                          />
                        </div>

                        <div className="absolute -bottom-4 left-0 text-[9px] text-muted-foreground font-mono bg-card px-1 rounded shadow-2xs border border-border pointer-events-none select-none whitespace-nowrap">
                          {sig.signerName} ({sig.timestamp})
                        </div>

                        {isSelected && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteSignature(sig.id);
                              setSelectedItemId(null);
                            }}
                            className="absolute -top-3 -right-3 p-1 rounded-full bg-red-600 text-white shadow-md hover:bg-red-700 cursor-pointer z-40"
                            title="Delete signature"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}

                        {isSelected && (
                          <div
                            onMouseDown={(e) => handleItemDragStart(e, 'signature', sig.id, 'resize', sig, p)}
                            className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-primary rounded-full border-2 border-white shadow-sm cursor-se-resize z-40"
                            title="Drag to resize signature"
                          />
                        )}
                      </div>
                    );
                  })}

                  {/* Rendered Redactions */}
                  {pRedactions.map((redact) => {
                    const isSelected = selectedItemId === redact.id;

                    return (
                      <div
                        key={redact.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedItemId(redact.id);
                        }}
                        style={{
                          left: redact.x,
                          top: redact.y,
                          width: redact.width,
                          height: redact.height,
                        }}
                        className={`absolute pointer-events-auto bg-black text-white border-2 border-red-500/80 flex items-center justify-between px-2 shadow-lg ${
                          isSelected ? 'ring-2 ring-red-500 ring-offset-1 z-35' : ''
                        }`}
                        title="Marked for True Redaction: Will be permanently sanitized on export"
                      >
                        <div
                          onMouseDown={(e) => handleItemDragStart(e, 'redaction', redact.id, 'move', redact, p)}
                          className="flex items-center gap-1 text-[10px] text-red-400 font-mono font-bold tracking-wider cursor-grab active:cursor-grabbing select-none"
                        >
                          <AlertTriangle className="w-3 h-3 text-red-500" />
                          <span>REDACT</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteRedaction(redact.id);
                            setSelectedItemId(null);
                          }}
                          className="p-1 text-slate-300 hover:text-red-400 cursor-pointer"
                          title="Cancel Redaction"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>

                        {isSelected && (
                          <div
                            onMouseDown={(e) => handleItemDragStart(e, 'redaction', redact.id, 'resize', redact, p)}
                            className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-red-600 rounded-full border-2 border-white shadow-sm cursor-se-resize z-40"
                            title="Drag to resize redaction"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Contextual Selection Island Toolbar */}
      <SelectionIsland
        containerRef={containerRef}
        onHighlight={handleSelectionHighlight}
        onRedact={handleSelectionRedact}
        onComment={handleSelectionComment}
      />
    </div>
  );
}
