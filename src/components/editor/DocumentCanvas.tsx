import React, { useEffect, useRef, useState } from 'react';
import { usePdfStore } from '@/store/pdfStore';
import { renderPdfPageToCanvas, extractPageTextItems } from '@/lib/pdf/pdfjs-loader';
import { Annotation, RedactionArea, FormFieldItem, DetectedTextItem, ElectronicSignature } from '@/types/pdf';
import { Trash2, Move, AlertTriangle, ScanText, Loader2, Type } from 'lucide-react';
import { recognizeImageText } from '@/lib/pdf/ocr';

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
  } = usePdfStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pageSize, setPageSize] = useState<{ width: number; height: number }>({ width: 595, height: 842 });
  
  // Interactive Drawing & Creation State
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentBox, setCurrentBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [pencilPoints, setPencilPoints] = useState<{ x: number; y: number }[]>([]);

  // Drag & Move & Resize State for All Items
  const [dragState, setDragState] = useState<DragState | null>(null);

  // In-place text detection & inline editing state
  const [detectedTexts, setDetectedTexts] = useState<DetectedTextItem[]>([]);
  const [deletedTextIds, setDeletedTextIds] = useState<Set<string>>(new Set());
  const [isDetectingOcr, setIsDetectingOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [isProcessingAllPages, setIsProcessingAllPages] = useState(false);

  const renderSeqRef = useRef(0);
  const pageIndex = currentPage - 1;

  // Render PDF page to canvas and extract text items
  useEffect(() => {
    if (!pdfBytes || pdfBytes.byteLength === 0 || !canvasRef.current) return;

    let isMounted = true;
    const currentSeq = ++renderSeqRef.current;

    const render = async () => {
      try {
        const dims = await renderPdfPageToCanvas(pdfBytes, pageIndex, canvasRef.current!, {
          scale: zoom * 1.5,
          rotation,
        });

        if (isMounted && currentSeq === renderSeqRef.current) {
          setPageSize(dims);
          // Generate thumbnail data URL
          if (canvasRef.current) {
            const thumbDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.5);
            setThumbnailForPage(pageIndex, thumbDataUrl);
          }
          if (onCanvasReady) onCanvasReady();
        }

        // Detect all text items on the page for inline editing
        try {
          const items = await extractPageTextItems(pdfBytes, pageIndex, zoom * 1.5, rotation);
          if (isMounted && currentSeq === renderSeqRef.current) {
            setDetectedTexts(items);
          }
        } catch (textErr) {
          console.warn('Text extraction notice:', textErr);
        }
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error('Error rendering page:', err);
        }
      }
    };

    render();

    return () => {
      isMounted = false;
    };
  }, [pdfBytes, pageIndex, zoom, rotation, setThumbnailForPage, onCanvasReady]);

  // Handle OCR detection for the current page
  const handleRunOcr = async () => {
    if (!canvasRef.current || isDetectingOcr) return;
    setIsDetectingOcr(true);
    setOcrProgress(0);
    try {
      const res = await recognizeImageText(canvasRef.current, 'eng', (progress) => {
        setOcrProgress(progress);
      });

      if (res.words && res.words.length > 0) {
        const ocrItems: DetectedTextItem[] = res.words.map((w, idx) => ({
          id: `ocr_${pageIndex}_${Date.now()}_${idx}`,
          text: w.text,
          x: Math.round(w.bbox.x0),
          y: Math.round(w.bbox.y0),
          width: Math.max(Math.round(w.bbox.x1 - w.bbox.x0), 20),
          height: Math.max(Math.round(w.bbox.y1 - w.bbox.y0), 14),
          fontSize: Math.max(Math.round((w.bbox.y1 - w.bbox.y0) * 0.85), 11),
          fontFamily: 'Inter, sans-serif',
          fontWeight: 'normal',
        }));
        setDetectedTexts((prev) => [...prev, ...ocrItems]);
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
      const total = pageCount || 1;

      for (let p = 0; p < total; p++) {
        const pageItems =
          p === pageIndex
            ? detectedTexts
            : await extractPageTextItems(pdfBytes, p, zoom * 1.5, rotation);

        pageItems.forEach((item) => {
          if (!existingIds.has(item.id) && !deletedTextIds.has(item.id)) {
            addAnnotation({
              id: item.id,
              pageIndex: p,
              type: 'text',
              x: item.x,
              y: item.y,
              width: Math.max(item.width, 20),
              height: item.height,
              text: item.text,
              fontSize: item.fontSize,
              fontFamily: item.fontFamily || 'Inter, sans-serif',
              fontWeight: item.fontWeight || 'normal',
              color: '#000000',
              backgroundColor: '#FFFFFF', // Clean mask of underlying raster
            });
            existingIds.add(item.id);
          }
        });
      }
    } catch (e) {
      console.warn('Failed to make all pages editable:', e);
    } finally {
      setIsProcessingAllPages(false);
    }
  };

  // Normalize mouse coordinates to document coordinate space
  const getCoordinates = (e: React.MouseEvent) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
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
    box: { x: number; y: number; width: number; height: number }
  ) => {
    e.stopPropagation();
    setSelectedItemId(id);
    const coords = getCoordinates(e);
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

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // If clicking on empty canvas space, deselect
    setSelectedItemId(null);

    if (activeTool === 'select' || activeTool === 'hand') return;

    const coords = getCoordinates(e);
    setIsDrawing(true);
    setStartPoint(coords);

    if (activeTool === 'draw') {
      setPencilPoints([coords]);
    } else if (activeTool === 'text') {
      const newId = `text_${Date.now()}`;
      addAnnotation({
        id: newId,
        pageIndex,
        type: 'text',
        x: coords.x,
        y: coords.y,
        width: 160,
        height: 28,
        text: 'Type text here...',
        fontSize: 14,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 'normal',
        color: '#000000',
        backgroundColor: '#FFFFFF',
      });
      setSelectedItemId(newId);
      setIsDrawing(false);
    } else if (activeTool === 'form') {
      const newId = `field_${Date.now()}`;
      addAnnotation({
        id: newId,
        pageIndex,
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
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const coords = getCoordinates(e);

    // 1. Process active item dragging or resizing
    if (dragState) {
      const dx = coords.x - dragState.startMouseX;
      const dy = coords.y - dragState.startMouseY;

      if (dragState.action === 'move') {
        const newX = Math.max(0, Math.min(pageSize.width - 20, dragState.origX + dx));
        const newY = Math.max(0, Math.min(pageSize.height - 20, dragState.origY + dy));

        if (dragState.type === 'annotation') {
          updateAnnotation(dragState.id, { x: newX, y: newY });
        } else if (dragState.type === 'signature') {
          updateSignature(dragState.id, { x: newX, y: newY });
        } else if (dragState.type === 'redaction') {
          updateRedaction(dragState.id, { x: newX, y: newY });
        }
      } else if (dragState.action === 'resize') {
        const newW = Math.max(30, dragState.origWidth + dx);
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
    if (!isDrawing || !startPoint) return;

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

  const handleMouseUp = () => {
    // End item dragging
    if (dragState) {
      setDragState(null);
      return;
    }

    if (!isDrawing) return;
    setIsDrawing(false);

    // Save pencil drawing stroke if points exist
    if (activeTool === 'draw' && pencilPoints.length > 1) {
      addAnnotation({
        id: `draw_${Date.now()}`,
        pageIndex,
        type: 'draw',
        x: 0,
        y: 0,
        width: pageSize.width,
        height: pageSize.height,
        points: [...pencilPoints],
        color: '#F05724',
        strokeWidth: 2.5,
      });
    }

    if (currentBox && currentBox.width > 5 && currentBox.height > 5) {
      if (activeTool === 'highlight') {
        addAnnotation({
          id: `hl_${Date.now()}`,
          pageIndex,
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
          pageIndex,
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
          pageIndex,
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
  };

  // Filter items for current page
  const pageAnnotations = annotations.filter((a) => a.pageIndex === pageIndex);
  const pageRedactions = redactions.filter((r) => r.pageIndex === pageIndex);
  const pageSignatures = signatures.filter((s) => s.pageIndex === pageIndex);
  const replacedAnnotationIds = new Set(pageAnnotations.map((a) => a.id));

  return (
    <div className="flex-1 overflow-auto canvas-workspace p-3 sm:p-6 flex flex-col items-center justify-start relative min-h-full">
      {/* Permanent OCR & Text Detection Action Bar */}
      <div className="mb-3 w-full max-w-2xl flex flex-wrap items-center justify-between gap-2.5 bg-card/95 backdrop-blur-md px-4 py-2 rounded-xl border border-border shadow-xs text-xs">
        <div className="flex items-center gap-2 text-foreground font-semibold">
          <ScanText className="w-4 h-4 text-primary shrink-0" />
          <span>
            {detectedTexts.length > 0
              ? `${detectedTexts.length} text items detected on Page ${currentPage}`
              : `Scanned Document / No text stream on Page ${currentPage}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {detectedTexts.length > 0 && (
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
                  <span>Make All Editable (All Pages)</span>
                </>
              )}
            </button>
          )}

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

      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        style={{
          width: pageSize.width,
          height: pageSize.height,
        }}
        className="relative document-sheet select-none overflow-hidden my-auto shadow-md rounded-xs shrink-0 cursor-default"
      >
        {/* 1. PDF Render Canvas Layer (2x Retina crisp pixel buffer, exact CSS display size) */}
        <canvas
          ref={canvasRef}
          style={{
            width: pageSize.width,
            height: pageSize.height,
          }}
          className="absolute inset-0 pointer-events-none"
        />

        {/* 2. SVG Drawing Layer for Pencil Strokes */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
          {pageAnnotations
            .filter((a) => a.type === 'draw' && a.points && a.points.length > 1)
            .map((a) => (
              <polyline
                key={a.id}
                points={a.points!.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke={a.color || '#F05724'}
                strokeWidth={a.strokeWidth || 2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          {pencilPoints.length > 1 && (
            <polyline
              points={pencilPoints.map((p) => `${p.x},${p.y}`).join(' ')}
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
            {detectedTexts.map((item) => {
              if (replacedAnnotationIds.has(item.id) || deletedTextIds.has(item.id)) return null;

              return (
                <div
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    addAnnotation({
                      id: item.id,
                      pageIndex,
                      type: 'text',
                      x: item.x,
                      y: item.y,
                      width: Math.max(item.width, 20),
                      height: item.height,
                      text: item.text,
                      fontSize: item.fontSize,
                      fontFamily: item.fontFamily || 'Inter, sans-serif',
                      fontWeight: item.fontWeight || 'normal',
                      color: '#000000',
                      backgroundColor: '#FFFFFF', // Covers original PDF rendered text
                    });
                    setSelectedItemId(item.id);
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
        {/* Crucial: pointer-events-none on container so clicks fall through to detected texts & canvas, pointer-events-auto on each element! */}
        <div className="absolute inset-0 w-full h-full pointer-events-none z-20">
          {/* Active Drawing Box Preview */}
          {currentBox && (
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
          {pageAnnotations.map((ann) => {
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
                    (ann.type === 'highlight' ? 'rgba(254, 240, 138, 0.5)' : undefined),
                  borderColor: ann.color || '#F05724',
                  borderWidth: ann.type === 'rectangle' ? ann.strokeWidth || 2 : undefined,
                }}
                className={`absolute group pointer-events-auto ${
                  isSelected ? 'ring-2 ring-primary ring-offset-1 z-35' : 'hover:ring-1 hover:ring-primary/40'
                }`}
              >
                {/* Drag Handle Bar when Selected */}
                {isSelected && (
                  <div
                    onMouseDown={(e) => handleItemDragStart(e, 'annotation', ann.id, 'move', ann)}
                    className="absolute -top-6 left-0 flex items-center gap-1 bg-card border border-border px-1.5 py-0.5 rounded shadow-sm cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground text-[10px] z-40 select-none"
                    title="Drag to reposition"
                  >
                    <Move className="w-2.5 h-2.5" />
                    <span>Move</span>
                  </div>
                )}

                {/* Text Editing Box (Tight fitting with exact font, weight, and zero padding) */}
                {ann.type === 'text' && (
                  <input
                    type="text"
                    defaultValue={ann.text}
                    autoFocus={isSelected}
                    onChange={(e) => {
                      updateAnnotation(ann.id, { text: e.target.value });
                    }}
                    style={{
                      fontSize: ann.fontSize || 14,
                      fontFamily: ann.fontFamily || 'Inter, sans-serif',
                      fontWeight: ann.fontWeight || (ann.fontFamily === 'bold' ? 'bold' : 'normal'),
                      color: ann.color || '#000000',
                      backgroundColor: ann.backgroundColor || 'transparent',
                      lineHeight: 1,
                    }}
                    className="w-full h-full border-none outline-none p-0 m-0 leading-none select-text cursor-text"
                  />
                )}

                {/* Inserted Image Graphic */}
                {ann.type === 'image' && ann.imageDataUrl && (
                  <div
                    onMouseDown={(e) => handleItemDragStart(e, 'annotation', ann.id, 'move', ann)}
                    className="w-full h-full relative cursor-grab active:cursor-grabbing"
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
                      // Mark underlying detected text as deleted so it does not pop back
                      setDeletedTextIds((prev) => new Set([...prev, ann.id]));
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
                    onMouseDown={(e) => handleItemDragStart(e, 'annotation', ann.id, 'resize', ann)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-primary rounded-full border-2 border-white shadow-sm cursor-se-resize z-40"
                    title="Drag to resize"
                  />
                )}
              </div>
            );
          })}

          {/* Rendered Signatures (Moveable, Resizeable, Deletable) */}
          {pageSignatures.map((sig) => {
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
                {/* Drag Handle Bar when Selected */}
                {isSelected && (
                  <div
                    onMouseDown={(e) => handleItemDragStart(e, 'signature', sig.id, 'move', sig)}
                    className="absolute -top-6 left-0 flex items-center gap-1 bg-card border border-border px-1.5 py-0.5 rounded shadow-sm cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground text-[10px] z-40 select-none"
                    title="Drag to reposition signature"
                  >
                    <Move className="w-2.5 h-2.5" />
                    <span>Move Signature</span>
                  </div>
                )}

                {/* Signature Image (Click & Drag to move) */}
                <div
                  onMouseDown={(e) => handleItemDragStart(e, 'signature', sig.id, 'move', sig)}
                  className="w-full h-full cursor-grab active:cursor-grabbing"
                >
                  <img src={sig.dataUrl} alt="Signature" className="w-full h-full object-contain pointer-events-none select-none" />
                </div>

                <div className="absolute -bottom-4 left-0 text-[9px] text-muted-foreground font-mono bg-card px-1 rounded shadow-2xs border border-border pointer-events-none select-none whitespace-nowrap">
                  {sig.signerName} ({sig.timestamp})
                </div>

                {/* Delete button on selection */}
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

                {/* Resize Handle */}
                {isSelected && (
                  <div
                    onMouseDown={(e) => handleItemDragStart(e, 'signature', sig.id, 'resize', sig)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-primary rounded-full border-2 border-white shadow-sm cursor-se-resize z-40"
                    title="Drag to resize signature"
                  />
                )}
              </div>
            );
          })}

          {/* Rendered Redactions (Moveable, Resizeable, Sanitized on export) */}
          {pageRedactions.map((redact) => {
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
                  onMouseDown={(e) => handleItemDragStart(e, 'redaction', redact.id, 'move', redact)}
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

                {/* Resize Handle */}
                {isSelected && (
                  <div
                    onMouseDown={(e) => handleItemDragStart(e, 'redaction', redact.id, 'resize', redact)}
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
}
