'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { usePdfStore } from '@/store/pdfStore';
import { renderPdfPageToCanvas, extractPageTextItems } from '@/lib/pdf/pdfjs-loader';
import { Annotation, RedactionArea, FormFieldItem, DetectedTextItem, ElectronicSignature, OriginalTextBox } from '@/types/pdf';
import { Trash2, Move, AlertTriangle, ScanText, Loader2, Type } from 'lucide-react';
import { recognizeImageText } from '@/lib/pdf/ocr';
import { SelectionIsland, SelectionData } from '@/components/common/SelectionIsland';

interface DocumentCanvasProps {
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

export function DocumentCanvas({ onCanvasReady }: DocumentCanvasProps) {
  const {
    pdfBytes,
    fileName,
    pageCount,
    currentPage,
    setCurrentPage,
    zoom,
    rotation,
    activeTool,
    annotations,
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

  const totalPages = Math.max(pageCount || 1, 1);

  // References to each page DOM container and canvas
  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<{ [pageIndex: number]: HTMLDivElement | null }>({});
  const canvasRefs = useRef<{ [pageIndex: number]: HTMLCanvasElement | null }>({});

  // Page dimensions and detected text items per page
  const [pageSizes, setPageSizes] = useState<{ [pageIndex: number]: { width: number; height: number } }>({});
  const [detectedTextsByPage, setDetectedTextsByPage] = useState<{ [pageIndex: number]: DetectedTextItem[] }>({});
  const [deletedTextIds, setDeletedTextIds] = useState<Set<string>>(new Set());
  const [erasedOriginalBoxes, setErasedOriginalBoxes] = useState<OriginalTextBox[]>([]);

  // Collect all original text boxes that must be permanently occluded/erased on pageIdx
  const getErasedBoxesForPage = useCallback(
    (pageIdx: number): OriginalTextBox[] => {
      const boxes: OriginalTextBox[] = [];
      const seen = new Set<string>();

      // 1. From active annotations on this page that replaced original PDF text
      annotations.forEach((ann) => {
        if (ann.pageIndex === pageIdx && ann.originalBox) {
          const key = `${Math.round(ann.originalBox.x)}_${Math.round(ann.originalBox.y)}`;
          if (!seen.has(key)) {
            seen.add(key);
            boxes.push(ann.originalBox);
          }
        }
      });

      // 2. From erasedOriginalBoxes state (persists even if annotation was moved or deleted)
      erasedOriginalBoxes.forEach((box) => {
        if (box.pageIndex === pageIdx) {
          const key = `${Math.round(box.x)}_${Math.round(box.y)}`;
          if (!seen.has(key)) {
            seen.add(key);
            boxes.push(box);
          }
        }
      });

      // 3. From deleted text items
      const pDetected = detectedTextsByPage[pageIdx] || [];
      pDetected.forEach((item) => {
        if (deletedTextIds.has(item.id)) {
          const key = `${Math.round(item.x)}_${Math.round(item.y)}`;
          if (!seen.has(key)) {
            seen.add(key);
            boxes.push({
              id: item.id,
              x: item.x,
              y: item.y,
              width: item.width,
              height: item.height,
              pageIndex: pageIdx,
              backgroundColor: '#FFFFFF',
            });
          }
        }
      });

      return boxes;
    },
    [annotations, erasedOriginalBoxes, detectedTextsByPage, deletedTextIds]
  );

  // Paint white onto the HTML canvas pixel buffer for erased text regions with high-DPI scaling
  const paintCanvasErasuresForPage = useCallback(
    (pageIdx: number) => {
      const canvas = canvasRefs.current[pageIdx];
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const boxes = getErasedBoxesForPage(pageIdx);
      if (boxes.length === 0) return;

      // Calculate pixel ratio between actual canvas internal resolution and CSS display dimensions
      const cssSize = pageSizes[pageIdx] || { width: 595, height: 842 };
      const dprX = canvas.width / Math.max(cssSize.width, 1);
      const dprY = canvas.height / Math.max(cssSize.height, 1);

      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      boxes.forEach((b) => {
        ctx.fillRect(
          Math.max(0, (b.x - 2) * dprX),
          Math.max(0, (b.y - 1) * dprY),
          (b.width + 4) * dprX,
          (b.height + 2) * dprY
        );
      });
      ctx.restore();
    },
    [getErasedBoxesForPage, pageSizes]
  );

  // Keep canvas erasures synchronized whenever erasedOriginalBoxes or annotations update
  useEffect(() => {
    for (let p = 0; p < totalPages; p++) {
      paintCanvasErasuresForPage(p);
    }
  }, [erasedOriginalBoxes, annotations, paintCanvasErasuresForPage, totalPages]);

  // Interactive Drawing & Creation State
  const [drawingPage, setDrawingPage] = useState<number | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentBox, setCurrentBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [pencilPoints, setPencilPoints] = useState<{ x: number; y: number }[]>([]);

  // Drag & Move & Resize State for All Items
  const [dragState, setDragState] = useState<DragState | null>(null);

  // OCR & Batch operations
  const [isDetectingOcr, setIsDetectingOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [isProcessingAllPages, setIsProcessingAllPages] = useState(false);

  const renderSeqRef = useRef(0);
  const isScrollingInternalRef = useRef(false);

  // 1. Continuous Multi-Page Render: Render all pages of the document to their respective canvases
  useEffect(() => {
    if (!pdfBytes || pdfBytes.byteLength === 0) return;

    let isMounted = true;
    const currentSeq = ++renderSeqRef.current;

    const renderAllPages = async () => {
      try {
        for (let p = 0; p < totalPages; p++) {
          if (!isMounted || currentSeq !== renderSeqRef.current) break;

          const canvas = canvasRefs.current[p];
          if (!canvas) continue;

          try {
            const dims = await renderPdfPageToCanvas(pdfBytes, p, canvas, {
              scale: zoom * 1.5,
              rotation,
            });

            if (isMounted && currentSeq === renderSeqRef.current) {
              setPageSizes((prev) => ({ ...prev, [p]: dims }));
              paintCanvasErasuresForPage(p);

              // Capture high quality thumbnail
              const thumbDataUrl = canvas.toDataURL('image/jpeg', 0.5);
              setThumbnailForPage(p, thumbDataUrl);
            }
          } catch (pageErr: any) {
            if (pageErr?.name !== 'RenderingCancelledException') {
              console.warn(`Error rendering page ${p + 1}:`, pageErr);
            }
          }
        }

        if (isMounted && currentSeq === renderSeqRef.current && onCanvasReady) {
          onCanvasReady();
        }

        // Extract text items across all pages for in-place text detection & inline editing
        for (let p = 0; p < totalPages; p++) {
          if (!isMounted || currentSeq !== renderSeqRef.current) break;
          try {
            const items = await extractPageTextItems(pdfBytes, p, zoom * 1.5, rotation);
            if (isMounted && currentSeq === renderSeqRef.current) {
              setDetectedTextsByPage((prev) => ({ ...prev, [p]: items }));
            }
          } catch (textErr) {
            console.warn(`Text extraction notice for page ${p + 1}:`, textErr);
          }
        }
      } catch (err: any) {
        console.error('Error rendering document pages:', err);
      }
    };

    renderAllPages();

    return () => {
      isMounted = false;
    };
  }, [pdfBytes, totalPages, zoom, rotation, setThumbnailForPage, onCanvasReady]);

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
        setCurrentPage(newPageNum);
      }
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [totalPages, currentPage, setCurrentPage]);

  // 3. Scroll to page when currentPage changes from sidebar thumbnail click
  useEffect(() => {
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
        setSelectedItemId(null);
        return;
      }

      // Delete: Delete / Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!isEditingText && selectedItemId) {
          e.preventDefault();
          const targetAnn = annotations.find((a) => a.id === selectedItemId);
          if (targetAnn?.originalBox) {
            setErasedOriginalBoxes((prev) => [...prev.filter((b) => b.id !== targetAnn.id), targetAnn.originalBox!]);
          }
          setDeletedTextIds((prev) => new Set([...prev, selectedItemId]));
          deleteAnnotation(selectedItemId);
          deleteSignature(selectedItemId);
          deleteRedaction(selectedItemId);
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
          setActiveTool('signature');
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

  // Handle OCR detection for the current page
  const handleRunOcr = async () => {
    const pageIdx = currentPage - 1;
    const canvas = canvasRefs.current[pageIdx];
    if (!canvas || isDetectingOcr) return;

    setIsDetectingOcr(true);
    setOcrProgress(0);
    try {
      const res = await recognizeImageText(canvas, 'eng', (progress) => {
        setOcrProgress(progress);
      });

      if (res.words && res.words.length > 0) {
        const ocrItems: DetectedTextItem[] = res.words.map((w, idx) => ({
          id: `ocr_${pageIdx}_${Date.now()}_${idx}`,
          text: w.text,
          x: Math.round(w.bbox.x0),
          y: Math.round(w.bbox.y0),
          width: Math.max(Math.round(w.bbox.x1 - w.bbox.x0), 20),
          height: Math.max(Math.round(w.bbox.y1 - w.bbox.y0), 14),
          fontSize: Math.max(Math.round((w.bbox.y1 - w.bbox.y0) * 0.85), 11),
          fontFamily: 'Arial',
          fontWeight: 'normal',
          fontStyle: 'normal',
        }));
        setDetectedTextsByPage((prev) => ({
          ...prev,
          [pageIdx]: [...(prev[pageIdx] || []), ...ocrItems],
        }));
      }
    } catch (ocrErr) {
      console.warn('OCR detection notice:', ocrErr);
    } finally {
      setIsDetectingOcr(false);
    }
  };

  // Convert ALL detected text items across ALL pages of the document into editable text boxes
  const handleMakeAllEditable = async () => {
    if (!pdfBytes) return;
    setIsProcessingAllPages(true);
    try {
      const existingIds = new Set(annotations.map((a) => a.id));
      const newErasedBoxes: OriginalTextBox[] = [];

      for (let p = 0; p < totalPages; p++) {
        const pageItems =
          detectedTextsByPage[p] || (await extractPageTextItems(pdfBytes, p, zoom * 1.5, rotation));

        const canvas = canvasRefs.current[p];
        const ctx = canvas?.getContext('2d');

        pageItems.forEach((item) => {
          if (!existingIds.has(item.id) && !deletedTextIds.has(item.id)) {
            const origBox: OriginalTextBox = {
              id: item.id,
              x: item.x,
              y: item.y,
              width: item.width,
              height: item.height,
              pageIndex: p,
              backgroundColor: '#FFFFFF',
            };
            newErasedBoxes.push(origBox);

            if (ctx) {
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(Math.max(0, item.x - 2), Math.max(0, item.y - 1), item.width + 4, item.height + 2);
            }

            addAnnotation({
              id: item.id,
              pageIndex: p,
              type: 'text',
              x: Math.max(0, item.x - 2),
              y: Math.max(0, item.y - 1),
              width: Math.max(item.width + 14, 36),
              height: Math.max(item.height + 2, 20),
              text: item.text,
              fontSize: item.fontSize,
              fontFamily: item.fontFamily || 'Arial',
              fontWeight: item.fontWeight || 'normal',
              fontStyle: item.fontStyle || 'normal',
              color: '#000000',
              backgroundColor: 'transparent',
              originalBox: origBox,
            });
            existingIds.add(item.id);
          }
        });
      }
      setErasedOriginalBoxes((prev) => [...prev, ...newErasedBoxes]);
    } catch (e) {
      console.warn('Failed to make all pages editable:', e);
    } finally {
      setIsProcessingAllPages(false);
    }
  };

  // Start editing a detected text item in place, cleanly erasing the original raster/vector text underneath
  const handleStartEditText = (item: DetectedTextItem, pageIndex: number) => {
    const origBox: OriginalTextBox = {
      id: item.id,
      x: item.x,
      y: item.y,
      width: item.width,
      height: item.height,
      pageIndex,
      backgroundColor: '#FFFFFF',
    };

    setErasedOriginalBoxes((prev) => [...prev.filter((b) => b.id !== item.id), origBox]);

    // Immediately paint white onto the canvas pixel buffer with Retina DPR scaling
    const canvas = canvasRefs.current[pageIndex];
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const cssSize = pageSizes[pageIndex] || { width: 595, height: 842 };
        const dprX = canvas.width / Math.max(cssSize.width, 1);
        const dprY = canvas.height / Math.max(cssSize.height, 1);
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(
          Math.max(0, (item.x - 2) * dprX),
          Math.max(0, (item.y - 1) * dprY),
          (item.width + 4) * dprX,
          (item.height + 2) * dprY
        );
        ctx.restore();
      }
    }

    addAnnotation({
      id: item.id,
      pageIndex,
      type: 'text',
      x: Math.max(0, item.x - 2),
      y: Math.max(0, item.y - 1),
      width: Math.max(item.width + 14, 36),
      height: Math.max(item.height + 2, 20),
      text: item.text,
      fontSize: item.fontSize,
      fontFamily: item.fontFamily || 'Arial',
      fontWeight: item.fontWeight || 'normal',
      fontStyle: item.fontStyle || 'normal',
      color: '#000000',
      backgroundColor: 'transparent',
      originalBox: origBox,
    });

    setSelectedItemId(item.id);
  };

  // Normalize mouse coordinates to specific page coordinate space
  const getCoordinatesForPage = (e: React.MouseEvent, pageIdx: number) => {
    const el = pageRefs.current[pageIdx];
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.round(e.clientX - rect.left),
      y: Math.round(e.clientY - rect.top),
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

  const handleMouseDownOnPage = (e: React.MouseEvent<HTMLDivElement>, pageIdx: number) => {
    setSelectedItemId(null);

    if (activeTool === 'select' || activeTool === 'hand') return;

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
        if (deletedTextIds.has(it.id)) return false;
        return (
          coords.x >= it.x - 4 &&
          coords.x <= it.x + it.width + 4 &&
          coords.y >= it.y - 4 &&
          coords.y <= it.y + it.height + 4
        );
      });

      if (clickedItem) {
        handleStartEditText(clickedItem, pageIdx);
        setIsDrawing(false);
        setDrawingPage(null);
        return;
      }

      const newId = `text_${Date.now()}`;
      addAnnotation({
        id: newId,
        pageIndex: pageIdx,
        type: 'text',
        x: coords.x,
        y: coords.y,
        width: 140,
        height: 24,
        text: 'Type text here...',
        fontSize: 14,
        fontFamily: 'Arial',
        fontWeight: 'normal',
        fontStyle: 'normal',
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

  const handleMouseUpOnPage = (pageIdx: number) => {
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

    if (currentBox && currentBox.width > 5 && currentBox.height > 5) {
      if (activeTool === 'highlight') {
        addAnnotation({
          id: `hl_${Date.now()}`,
          pageIndex: pageIdx,
          type: 'highlight',
          x: currentBox.x,
          y: currentBox.y,
          width: currentBox.width,
          height: currentBox.height,
          color: '#fef08a',
          opacity: 0.45,
        });
      } else if (activeTool === 'rectangle') {
        addAnnotation({
          id: `rect_${Date.now()}`,
          pageIndex: pageIdx,
          type: 'rectangle',
          x: currentBox.x,
          y: currentBox.y,
          width: currentBox.width,
          height: currentBox.height,
          color: '#F05724',
          strokeWidth: 2,
        });
      } else if (activeTool === 'redact') {
        addRedaction({
          id: `redact_${Date.now()}`,
          pageIndex: pageIdx,
          x: currentBox.x,
          y: currentBox.y,
          width: currentBox.width,
          height: currentBox.height,
          reason: 'Permanent Redaction',
        });
      }
    }

    setCurrentBox(null);
    setStartPoint(null);
    setPencilPoints([]);
    setDrawingPage(null);
  };

  // Contextual Selection Island actions
  const handleSelectionHighlight = useCallback((data: SelectionData) => {
    const pageIdx = Math.max(0, currentPage - 1);
    addAnnotation({
      id: `hl-${Date.now()}`,
      pageIndex: pageIdx,
      type: 'highlight',
      x: 40,
      y: 40,
      width: Math.max(120, Math.round(data.rect.width)),
      height: Math.max(20, Math.round(data.rect.height)),
      color: '#facc15',
      opacity: 0.45,
    });
  }, [currentPage, addAnnotation]);

  const handleSelectionRedact = useCallback((data: SelectionData) => {
    const pageIdx = Math.max(0, currentPage - 1);
    addRedaction({
      id: `redact-${Date.now()}`,
      pageIndex: pageIdx,
      x: 40,
      y: 40,
      width: Math.max(120, Math.round(data.rect.width)),
      height: Math.max(22, Math.round(data.rect.height)),
    });
  }, [currentPage, addRedaction]);

  const handleSelectionComment = useCallback((data: SelectionData) => {
    const pageIdx = Math.max(0, currentPage - 1);
    addAnnotation({
      id: `note-${Date.now()}`,
      pageIndex: pageIdx,
      type: 'text',
      x: 40,
      y: 40,
      width: 200,
      height: 70,
      text: `Note: "${data.text.slice(0, 40)}..."`,
      fontSize: 12,
      color: '#1e293b',
      backgroundColor: '#fef08a',
    });
  }, [currentPage, addAnnotation]);

  const activePageDetectedTexts = detectedTextsByPage[currentPage - 1] || [];

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto canvas-workspace p-3 sm:p-6 flex flex-col items-center justify-start relative min-h-full"
    >
      {/* Permanent OCR & Text Detection Action Bar */}
      <div className="mb-4 w-full max-w-2xl flex flex-wrap items-center justify-between gap-2.5 bg-card/95 backdrop-blur-md px-4 py-2 rounded-lg border border-border shadow-xs text-xs sticky top-0 z-30">
        <div className="flex items-center gap-2 text-foreground font-semibold">
          <ScanText className="w-4 h-4 text-primary shrink-0" />
          <span>
            {totalPages > 1 ? `Page ${currentPage} of ${totalPages} — ` : ''}
            {activePageDetectedTexts.length > 0
              ? `${activePageDetectedTexts.length} text items detected`
              : 'Continuous Document View'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleMakeAllEditable}
            disabled={isProcessingAllPages}
            className="px-2.5 py-1 rounded-md bg-secondary hover:bg-secondary/80 text-foreground font-semibold border border-border/80 cursor-pointer transition-colors shadow-2xs disabled:opacity-50 flex items-center gap-1.5"
            title="Convert all text across all pages into editable text boxes"
          >
            {isProcessingAllPages ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin text-primary" />
                <span>Converting All Pages...</span>
              </>
            ) : (
              <>
                <Type className="w-3.5 h-3.5 text-primary" />
                <span>Make All Editable ({totalPages} {totalPages === 1 ? 'Page' : 'Pages'})</span>
              </>
            )}
          </button>

          <button
            onClick={handleRunOcr}
            disabled={isDetectingOcr}
            className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-primary hover:bg-primary-hover text-white font-semibold cursor-pointer disabled:opacity-50 transition-colors shadow-2xs"
            title="Scan current page with local neural OCR"
          >
            {isDetectingOcr ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Running OCR ({ocrProgress}%)...</span>
              </>
            ) : (
              <>
                <ScanText className="w-3.5 h-3.5" />
                <span>Run OCR on Page {currentPage}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Continuous Document View: Render all pages vertically */}
      <div className="flex flex-col items-center gap-6 pb-12 w-full">
        {Array.from({ length: totalPages }, (_, p) => {
          const pageNum = p + 1;
          const pSize = pageSizes[p] || { width: 595, height: 842 };
          const pAnnotations = annotations.filter((a) => a.pageIndex === p);
          const pRedactions = redactions.filter((r) => r.pageIndex === p);
          const pSignatures = signatures.filter((s) => s.pageIndex === p);
          const pDetectedTexts = detectedTextsByPage[p] || [];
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
                onMouseUp={() => handleMouseUpOnPage(p)}
                style={{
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
                        left: `${Math.max(0, box.x - 2)}px`,
                        top: `${Math.max(0, box.y - 1)}px`,
                        width: `${box.width + 4}px`,
                        height: `${box.height + 2}px`,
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
                      if (replacedAnnotationIds.has(item.id) || deletedTextIds.has(item.id)) return null;

                      return (
                        <div
                          key={item.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditText(item, p);
                          }}
                          style={{
                            left: item.x,
                            top: item.y,
                            width: item.width,
                            height: item.height,
                          }}
                          title="Click to edit text"
                          className="absolute pointer-events-auto cursor-text rounded-xs border border-transparent hover:border-blue-500/70 hover:bg-blue-400/15 transition-all group"
                        >
                          <span className="opacity-0 group-hover:opacity-100 absolute -top-5 left-0 bg-blue-600 text-white text-[9px] font-sans px-1.5 py-0.5 rounded shadow-sm pointer-events-none whitespace-nowrap z-30 font-medium">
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
                    if (ann.type === 'draw') return null;
                    const isSelected = selectedItemId === ann.id;

                    return (
                      <div
                        key={ann.id}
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
                          borderColor: isSelected ? '#3b82f6' : (ann.color || 'transparent'),
                          borderWidth: isSelected ? 1.5 : (ann.type === 'rectangle' ? ann.strokeWidth || 2 : 0),
                        }}
                        className={`absolute group pointer-events-auto rounded-xs transition-shadow ${
                          isSelected ? 'ring-2 ring-blue-500/80 ring-offset-1 shadow-xs z-35' : 'hover:ring-1 hover:ring-blue-400/50'
                        }`}
                      >
                        {/* Drag Handle Bar when Selected */}
                        {isSelected && (
                          <div
                            onMouseDown={(e) => handleItemDragStart(e, 'annotation', ann.id, 'move', ann, p)}
                            className="absolute -top-6 left-0 flex items-center gap-1 bg-card border border-border px-1.5 py-0.5 rounded shadow-sm cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground text-[10px] z-40 select-none"
                            title="Drag to reposition"
                          >
                            <Move className="w-2.5 h-2.5" />
                            <span>Move</span>
                          </div>
                        )}

                        {/* Text Editing Box (Proper padding, vertical alignment, and auto-growing width) */}
                        {ann.type === 'text' && (
                          <div className="w-full h-full flex items-center px-1.5 py-0.5 box-border overflow-hidden">
                            <input
                              type="text"
                              value={ann.text ?? ''}
                              autoFocus={isSelected}
                              onFocus={() => setSelectedItemId(ann.id)}
                              onChange={(e) => {
                                const newText = e.target.value;
                                const fontSize = ann.fontSize || 14;
                                const approxTextWidth = Math.round(newText.length * fontSize * 0.65 + 20);
                                const newWidth = Math.max(ann.width, approxTextWidth);
                                updateAnnotation(ann.id, { text: newText, width: newWidth });
                              }}
                              onKeyDown={(e) => {
                                const isCmdOrCtrl = e.metaKey || e.ctrlKey;
                                if (isCmdOrCtrl) {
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
                                fontFamily: ann.fontFamily ? `${ann.fontFamily}, sans-serif` : 'Arial, sans-serif',
                                fontWeight: ann.fontWeight || 'normal',
                                fontStyle: ann.fontStyle || 'normal',
                                textDecoration: ann.textDecoration || 'none',
                                textAlign: ann.textAlign || 'left',
                                color: ann.color || '#000000',
                                backgroundColor: 'transparent',
                                lineHeight: 'normal',
                              }}
                              className="w-full border-none outline-none p-0 m-0 leading-normal select-text cursor-text bg-transparent"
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
                              setDeletedTextIds((prev) => new Set([...prev, ann.id]));
                              if (ann.originalBox) {
                                setErasedOriginalBoxes((prev) => [...prev.filter((b) => b.id !== ann.id), ann.originalBox!]);
                              }
                              deleteAnnotation(ann.id);
                              setSelectedItemId(null);
                            }}
                            className="absolute -top-3 -right-3 p-1 rounded-full bg-red-600 text-white shadow-md hover:bg-red-700 cursor-pointer z-40"
                            title="Delete item"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}

                        {/* Bottom-right Corner Resize Handle */}
                        {isSelected && (
                          <div
                            onMouseDown={(e) => handleItemDragStart(e, 'annotation', ann.id, 'resize', ann, p)}
                            className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-primary rounded-full border-2 border-white shadow-sm cursor-se-resize z-40"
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
                        className={`absolute group pointer-events-auto border border-dashed border-primary/60 p-1 bg-white/40 backdrop-blur-[2px] rounded ${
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
