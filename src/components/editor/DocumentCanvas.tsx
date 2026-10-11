import React, { useEffect, useRef, useState } from 'react';
import { usePdfStore } from '@/store/pdfStore';
import { renderPdfPageToCanvas, extractPageTextItems } from '@/lib/pdf/pdfjs-loader';
import { Annotation, RedactionArea, FormFieldItem, DetectedTextItem } from '@/types/pdf';
import { Trash2, Move, AlertTriangle, ScanText, Check, Loader2 } from 'lucide-react';
import { recognizeImageText } from '@/lib/pdf/ocr';

interface DocumentCanvasProps {
  onCanvasReady?: () => void;
}

export function DocumentCanvas({ onCanvasReady }: DocumentCanvasProps) {
  const {
    pdfBytes,
    fileName,
    currentPage,
    zoom,
    rotation,
    activeTool,
    annotations,
    addAnnotation,
    deleteAnnotation,
    redactions,
    addRedaction,
    deleteRedaction,
    formFields,
    signatures,
    setThumbnailForPage,
  } = usePdfStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pageSize, setPageSize] = useState<{ width: number; height: number }>({ width: 595, height: 842 });
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentBox, setCurrentBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [pencilPoints, setPencilPoints] = useState<{ x: number; y: number }[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // In-place text detection & inline editing state
  const [detectedTexts, setDetectedTexts] = useState<DetectedTextItem[]>([]);
  const [isDetectingOcr, setIsDetectingOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);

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

  // Handle OCR detection for scanned documents or image-only pages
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
          id: `ocr_${Date.now()}_${idx}`,
          text: w.text,
          x: w.bbox.x0,
          y: w.bbox.y0,
          width: Math.max(w.bbox.x1 - w.bbox.x0, 20),
          height: Math.max(w.bbox.y1 - w.bbox.y0, 14),
          fontSize: Math.max(Math.round((w.bbox.y1 - w.bbox.y0) * 0.85), 11),
        }));
        setDetectedTexts((prev) => [...prev, ...ocrItems]);
      }
    } catch (ocrErr) {
      console.warn('OCR detection notice:', ocrErr);
    } finally {
      setIsDetectingOcr(false);
    }
  };

  // Handle overlay interactions
  const getCoordinates = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    return {
      x: Math.round(clientX),
      y: Math.round(clientY),
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeTool === 'select') return;
    const coords = getCoordinates(e);
    setIsDrawing(true);
    setStartPoint(coords);

    if (activeTool === 'draw') {
      setPencilPoints([coords]);
    } else if (activeTool === 'text') {
      // Place a new standalone text box
      const newId = `text_${Date.now()}`;
      addAnnotation({
        id: newId,
        pageIndex,
        type: 'text',
        x: coords.x,
        y: coords.y,
        width: 180,
        height: 36,
        text: 'Type text here...',
        fontSize: 14,
        color: '#000000',
        backgroundColor: '#FFFFFF',
      });
      setSelectedItemId(newId);
      setIsDrawing(false);
    } else if (activeTool === 'form') {
      // Place a new interactive form field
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
    if (!isDrawing || !startPoint) return;
    const coords = getCoordinates(e);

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
    <div className="flex-1 overflow-auto canvas-workspace p-4 sm:p-8 flex flex-col items-center justify-start relative min-h-full">
      {/* OCR Prompt Banner when scanned or image-based document has 0 detected text streams */}
      {detectedTexts.length === 0 && (
        <div className="mb-3 flex items-center gap-2.5 bg-card/95 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-border shadow-xs text-xs text-muted-foreground animate-in fade-in">
          <ScanText className="w-3.5 h-3.5 text-primary" />
          <span>Image / scanned document detected</span>
          <button
            onClick={handleRunOcr}
            disabled={isDetectingOcr}
            className="flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
          >
            {isDetectingOcr ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Scanning ({ocrProgress}%)...</span>
              </>
            ) : (
              <span>Make text editable with OCR</span>
            )}
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        style={{
          width: pageSize.width,
          height: pageSize.height,
        }}
        className="relative document-sheet select-none overflow-hidden my-auto shadow-md rounded-xs shrink-0"
      >
        {/* PDF Render Canvas */}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

        {/* SVG Drawing Layer for Completed & Active Pencil Strokes */}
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

        {/* Interactive Detected Text Layer (Auto-detected from PDF text stream / OCR) */}
        {(activeTool === 'select' || activeTool === 'text') && (
          <div className="absolute inset-0 w-full h-full pointer-events-none z-15">
            {detectedTexts.map((item) => {
              // If user has already replaced or edited this text, it renders as a real annotation instead
              if (replacedAnnotationIds.has(item.id)) return null;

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
                      y: Math.max(0, item.y - 1),
                      width: Math.max(item.width + 12, 60),
                      height: Math.max(item.height + 4, 20),
                      text: item.text,
                      fontSize: item.fontSize,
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
                  className="absolute pointer-events-auto cursor-text rounded-xs border border-transparent hover:border-blue-500/60 hover:bg-blue-400/10 transition-all group"
                >
                  <span className="opacity-0 group-hover:opacity-100 absolute -top-5 left-0 bg-blue-600 text-white text-[9px] font-sans px-1.5 py-0.5 rounded shadow-sm pointer-events-none whitespace-nowrap z-30 font-medium">
                    Edit text
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Annotations & Overlays Layer */}
        <div className="absolute inset-0 w-full h-full pointer-events-auto z-20">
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

          {/* Rendered User Annotations */}
          {pageAnnotations.map((ann) => {
            if (ann.type === 'draw') return null; // Rendered in SVG layer above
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
                className={`absolute group cursor-move ${
                  isSelected ? 'ring-2 ring-primary ring-offset-1 z-30' : ''
                }`}
              >
                {/* Text Editing Box */}
                {ann.type === 'text' && (
                  <input
                    type="text"
                    defaultValue={ann.text}
                    autoFocus={isSelected}
                    onChange={(e) => {
                      ann.text = e.target.value;
                    }}
                    style={{
                      fontSize: ann.fontSize || 14,
                      color: ann.color || '#000000',
                      backgroundColor: ann.backgroundColor || 'transparent',
                    }}
                    className="w-full h-full border-none outline-none px-1 font-sans font-medium"
                  />
                )}

                {/* Inserted Image Graphic */}
                {ann.type === 'image' && ann.imageDataUrl && (
                  <div className="w-full h-full relative">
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
                    className="absolute -top-3 -right-3 p-1 rounded-full bg-red-600 text-white shadow-md hover:bg-red-700 cursor-pointer"
                    title="Delete item"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Rendered Redactions (Marked for permanent destruction on export) */}
          {pageRedactions.map((redact) => (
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
              className="absolute bg-black text-white border-2 border-red-500/80 flex items-center justify-between px-2 cursor-pointer group shadow-lg z-25"
              title="Marked for True Redaction: Will be permanently sanitized on export"
            >
              <div className="flex items-center gap-1 text-[10px] text-red-400 font-mono font-bold tracking-wider">
                <AlertTriangle className="w-3 h-3 text-red-500" />
                <span>REDACT</span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteRedaction(redact.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-red-400 cursor-pointer"
                title="Cancel Redaction"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}

          {/* Rendered Signatures */}
          {pageSignatures.map((sig) => (
            <div
              key={sig.id}
              style={{
                left: sig.x,
                top: sig.y,
                width: sig.width,
                height: sig.height,
              }}
              className="absolute group border border-dashed border-primary/60 p-1 bg-white/40 backdrop-blur-[2px] rounded z-20"
            >
              <img src={sig.dataUrl} alt="Signature" className="w-full h-full object-contain pointer-events-none" />
              <div className="absolute -bottom-4 left-0 text-[9px] text-muted-foreground font-mono bg-card px-1 rounded shadow-2xs border border-border">
                {sig.signerName} ({sig.timestamp})
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
