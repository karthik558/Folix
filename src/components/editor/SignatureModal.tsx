'use client';

import React, { useState, useRef, useEffect } from 'react';
import { X, PenTool, Type, Image as ImageIcon, Check, RotateCcw } from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { ElectronicSignature } from '@/types/pdf';

interface SignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SignatureModal({ isOpen, onClose }: SignatureModalProps) {
  const { currentPage, addSignature } = usePdfStore();
  const [activeTab, setActiveTab] = useState<'draw' | 'type' | 'upload'>('draw');

  // Drawing state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokeColor, setStrokeColor] = useState('#0f172a');

  // Typing state
  const [typedName, setTypedName] = useState('');
  const [fontFamily, setFontFamily] = useState('cursive');

  // Metadata
  const [signerName, setSignerName] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (isOpen && activeTab === 'draw' && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = strokeColor;
      }
    }
  }, [isOpen, activeTab, strokeColor]);

  if (!isOpen) return null;

  // Drawing handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const generateTypedSignatureDataUrl = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.font = 'italic 44px cursive';
    ctx.fillStyle = strokeColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(typedName || 'Signature', 200, 60);

    return canvas.toDataURL('image/png');
  };

  const handleApplySignature = () => {
    let dataUrl = '';

    if (activeTab === 'draw' && canvasRef.current) {
      dataUrl = canvasRef.current.toDataURL('image/png');
    } else if (activeTab === 'type') {
      dataUrl = generateTypedSignatureDataUrl();
    }

    if (!dataUrl) return;

    const sig: ElectronicSignature = {
      id: `sig_${Date.now()}`,
      pageIndex: currentPage - 1,
      x: 100,
      y: 200,
      width: 180,
      height: 70,
      dataUrl,
      type: activeTab === 'draw' ? 'drawn' : 'typed',
      signerName: signerName || typedName,
      timestamp: new Date().toLocaleDateString(),
      reason,
    };

    addSignature(sig);
    onClose();
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const sig: ElectronicSignature = {
            id: `sig_${Date.now()}`,
            pageIndex: currentPage - 1,
            x: 100,
            y: 200,
            width: 180,
            height: 70,
            dataUrl: reader.result,
            type: 'image',
            signerName: signerName || file.name,
            timestamp: new Date().toLocaleDateString(),
            reason,
          };
          addSignature(sig);
          onClose();
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-card border border-border rounded-lg shadow-xl overflow-hidden text-card-foreground">
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-sm text-foreground">Create Electronic Signature</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-md text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-4 pt-3 flex items-center gap-2 border-b border-border bg-secondary/30">
          <button
            onClick={() => setActiveTab('draw')}
            className={`pb-2 px-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'draw'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Draw</span>
          </button>
          <button
            onClick={() => setActiveTab('type')}
            className={`pb-2 px-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'type'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Type</span>
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`pb-2 px-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'upload'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Upload Image</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {activeTab === 'draw' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Draw your signature with touch, mouse, or stylus:</span>
                <button
                  onClick={clearCanvas}
                  className="flex items-center gap-1 text-red-500 hover:text-red-600 font-medium"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
              <div className="border border-border rounded-md bg-white overflow-hidden shadow-inner relative">
                <canvas
                  ref={canvasRef}
                  width={460}
                  height={150}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="w-full h-36 cursor-crosshair touch-none"
                />
                <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                  <button
                    onClick={() => setStrokeColor('#0f172a')}
                    className={`w-5 h-5 rounded-full bg-slate-900 border ${
                      strokeColor === '#0f172a' ? 'ring-2 ring-primary' : ''
                    }`}
                    title="Black ink"
                  />
                  <button
                    onClick={() => setStrokeColor('#F05724')}
                    className={`w-5 h-5 rounded-full bg-primary border ${
                      strokeColor === '#F05724' ? 'ring-2 ring-primary' : ''
                    }`}
                    title="Folix Vermilion ink"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'type' && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">
                  Type your name:
                </label>
                <input
                  type="text"
                  value={typedName}
                  onChange={(e) => {
                    setTypedName(e.target.value);
                    setSignerName(e.target.value);
                  }}
                  placeholder="Type your name here..."
                  className="w-full px-3 py-2 rounded-md border border-border bg-secondary/50 text-foreground text-xs outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                />
              </div>

              <div className="p-6 border border-border rounded-md bg-white text-center shadow-inner">
                <span className="text-3xl text-slate-900 italic font-serif">
                  {typedName || 'Your Signature'}
                </span>
              </div>
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="border-2 border-dashed border-border rounded-md p-8 text-center space-y-2 hover:bg-secondary/40 cursor-pointer">
              <input
                type="file"
                accept="image/png, image/jpeg"
                onChange={handleUploadFile}
                className="hidden"
                id="sig-upload-input"
              />
              <label htmlFor="sig-upload-input" className="cursor-pointer block space-y-2">
                <ImageIcon className="w-8 h-8 text-muted-foreground mx-auto" />
                <div className="text-xs font-semibold text-foreground">
                  Select a PNG or JPEG signature image
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Transparent PNG works best
                </div>
              </label>
            </div>
          )}

          {/* Signer Info inputs */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border">
            <div>
              <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                Signer Name
              </label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="e.g. John Doe"
                className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs placeholder:text-muted-foreground/50"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                Reason / Capacity
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Reviewed & Approved"
                className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs placeholder:text-muted-foreground/50"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-secondary/40 flex items-center justify-between">
          <span className="text-[11px] text-muted-foreground">
            Saved locally in in-memory session
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-secondary transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleApplySignature}
              className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Place Signature</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
