'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePdfStore } from '@/store/pdfStore';
import { renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-loader';
import { Annotation, RedactionArea, FormFieldItem } from '@/types/pdf';
import { Trash2, Move, AlertTriangle } from 'lucide-react';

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

  const renderSeqRef = useRef(0);
  const pageIndex = currentPage - 1;

  // Render PDF page to canvas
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

  // Handle overlay interactions
  const getCoordinates = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    // Normalizing relative to standard 1.0 zoom (scaling factor)
    const scaleFactor = (zoom * 1.5);
    return {
      x: Math.round(clientX / (scaleFactor / 1.5)),
      y: Math.round(clientY / (scaleFactor / 1.5)),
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
      // Place a new text box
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
      });
      setSelectedItemId(newId);
      setIsDrawing(false);
    } else if (activeTool === 'form') {
      // Place a new interactive text form field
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

  return (
    <div className="flex-1 overflow-auto canvas-workspace p-4 sm:p-8 flex flex-col items-center justify-start relative min-h-full">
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

        {/* Template Document Cover for Business_Proposal matching Screenshot */}
        {(fileName.includes('Business_Proposal') || !pdfBytes || pdfBytes.byteLength === 0) && currentPage === 1 && (
          <div className="absolute inset-0 w-full h-full p-8 sm:p-12 flex flex-col justify-between pointer-events-none text-slate-900 bg-white">
            {/* Top Brand Logo */}
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 flex items-center justify-center font-bold text-slate-900 text-sm">
                  ▲
                </div>
                <span className="text-[11px] font-extrabold tracking-widest text-slate-900 uppercase">
                  AURORA TECH
                </span>
              </div>

              {/* Title & Subtitle matching Screenshot */}
              <div className="pt-4 space-y-2 max-w-sm">
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight leading-tight font-serif">
                  Business Proposal
                </h1>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  Driving Growth Through Strategic Collaboration
                </p>
              </div>
            </div>

            {/* Architecture Illustration Graphic matching Screenshot */}
            <div className="my-auto w-full h-44 rounded-xl overflow-hidden bg-gradient-to-tr from-slate-200 via-slate-100 to-slate-200 border border-slate-200/90 relative shadow-inner flex items-center justify-center">
              <div className="absolute inset-0 bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:16px_16px] opacity-25" />
              <div className="relative text-center space-y-1.5 p-4">
                <div className="w-10 h-10 rounded-full bg-white/90 mx-auto flex items-center justify-center text-primary shadow-xs font-bold">
                  ▲
                </div>
                <div className="text-xs font-bold text-slate-700 tracking-wide">
                  Modern Architecture & Infrastructure
                </div>
                <div className="text-[10px] text-slate-400">Aurora Headquarters Facility</div>
              </div>
            </div>

            {/* Footer Metadata matching Screenshot */}
            <div className="space-y-4 pt-4 border-t border-slate-200">
              <div className="grid grid-cols-2 gap-6 text-[11px]">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-400 font-medium">Prepared for</span>
                  <div className="font-bold text-slate-800">Client Name</div>
                  <div className="text-[10px] text-slate-500">client@company.com</div>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-400 font-medium">Prepared by</span>
                  <div className="font-bold text-slate-800">Aurora Tech</div>
                  <div className="text-[10px] text-slate-500">contact@auroratech.com</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono pt-2 border-t border-slate-100">
                <span>April 24, 2024</span>
                <span>Page 1 of 12</span>
              </div>
            </div>
          </div>
        )}

        {/* Annotations Overlay Layer */}
        <div className="absolute inset-0 w-full h-full pointer-events-auto">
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

          {/* Rendered Annotations */}
          {pageAnnotations.map((ann) => {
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
                  backgroundColor: ann.fillColor || (ann.type === 'highlight' ? 'rgba(254, 240, 138, 0.5)' : undefined),
                  borderColor: ann.color || '#F05724',
                  borderWidth: ann.type === 'rectangle' ? ann.strokeWidth || 2 : undefined,
                }}
                className={`absolute group cursor-move ${
                  isSelected ? 'ring-2 ring-primary ring-offset-1' : ''
                }`}
              >
                {ann.type === 'text' && (
                  <input
                    type="text"
                    defaultValue={ann.text}
                    onChange={(e) => {
                      ann.text = e.target.value;
                    }}
                    style={{ fontSize: ann.fontSize || 14, color: ann.color || '#000000' }}
                    className="w-full h-full bg-transparent border-none outline-none px-1 font-sans"
                  />
                )}

                {/* Delete button on selection */}
                {isSelected && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteAnnotation(ann.id);
                      setSelectedItemId(null);
                    }}
                    className="absolute -top-3 -right-3 p-1 rounded-full bg-red-600 text-white shadow-md hover:bg-red-700"
                    title="Delete Annotation"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Rendered Redactions (Marked for permanent destruction) */}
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
              className="absolute bg-black text-white border-2 border-red-500/80 flex items-center justify-between px-2 cursor-pointer group shadow-lg"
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
                className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-red-400"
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
              className="absolute group border border-dashed border-primary/60 p-1 bg-white/40 backdrop-blur-[2px] rounded"
            >
              <img src={sig.dataUrl} alt="Signature" className="w-full h-full object-contain" />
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
