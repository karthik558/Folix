'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Minus,
  Plus,
  PenLine,
  Repeat,
  Link as LinkIcon,
  MessageSquare,
  BringToFront,
  SendToBack,
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';

interface PropertiesPanelProps {
  onClose?: () => void;
  onAddWatermarkClick?: () => void;
  onRedactClick?: () => void;
}

const DEFAULT_SYSTEM_FONTS = [
  'Inter',
  'System Default',
  'Arial',
  'Helvetica',
  'Times New Roman',
  'Georgia',
  'Courier New',
  'Verdana',
  'Trebuchet MS',
  'Tahoma',
  'Segoe UI',
  'Roboto',
  'SF Pro Display',
  'Apple System',
  'Palatino',
  'Garamond',
  'Impact',
  'Comic Sans MS',
  'Monaco',
  'Menlo',
  'Consolas',
  'Lucida Console',
  'Baskerville',
  'Futura',
  'Avenir',
  'Gill Sans',
  'Optima',
  'Didot',
  'American Typewriter',
  'Copperplate',
];

export function PropertiesPanel({
  onClose,
  onAddWatermarkClick,
  onRedactClick,
}: PropertiesPanelProps) {
  const {
    activeTool,
    setActiveTool,
    annotations,
    updateAnnotation,
    selectedItemId,
  } = usePdfStore();

  const [availableFonts, setAvailableFonts] = useState<string[]>(DEFAULT_SYSTEM_FONTS);
  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontWeight, setFontWeight] = useState('Regular');
  const [fontSize, setFontSize] = useState(14);
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isStrikethrough, setIsStrikethrough] = useState(false);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right' | 'justify'>('left');
  const [lineHeight, setLineHeight] = useState('1.2');
  const [letterSpacing, setLetterSpacing] = useState('0');
  const [textColor, setTextColor] = useState('#000000');
  const [isBgTransparent, setIsBgTransparent] = useState(false);

  // Discover local system fonts using Web Font Access API if available
  useEffect(() => {
    if (typeof window !== 'undefined' && 'queryLocalFonts' in window) {
      try {
        (window as any)
          .queryLocalFonts()
          .then((fonts: any[]) => {
            const fontNames = Array.from(new Set(fonts.map((f: any) => f.family))).sort();
            if (fontNames.length > 0) {
              setAvailableFonts(Array.from(new Set([...DEFAULT_SYSTEM_FONTS, ...fontNames])));
            }
          })
          .catch(() => {});
      } catch (_) {}
    }
  }, []);

  // Sync state when selected annotation changes
  useEffect(() => {
    if (!selectedItemId) return;
    const selected = annotations.find((a) => a.id === selectedItemId);
    if (selected) {
      if (selected.fontSize) setFontSize(selected.fontSize);
      if (selected.fontFamily) setFontFamily(selected.fontFamily);
      if (selected.color) setTextColor(selected.color);
      if (selected.backgroundColor === '#FFFFFF') {
        setIsBgTransparent(false);
      } else if (!selected.backgroundColor) {
        setIsBgTransparent(true);
      }
    }
  }, [selectedItemId, annotations]);

  const handleFontChange = (newFont: string) => {
    setFontFamily(newFont);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { fontFamily: newFont });
    }
  };

  const handleFontSizeChange = (newSize: number) => {
    setFontSize(newSize);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { fontSize: newSize });
    }
  };

  const handleTextColorChange = (newColor: string) => {
    setTextColor(newColor);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { color: newColor });
    }
  };

  const handleToggleBold = () => {
    const next = !isBold;
    setIsBold(next);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { fontFamily: next ? 'bold' : 'normal' });
    }
  };

  const handleToggleBg = () => {
    const next = !isBgTransparent;
    setIsBgTransparent(next);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { backgroundColor: next ? undefined : '#FFFFFF' });
    }
  };

  return (
    <aside className="w-64 sm:w-72 shrink-0 border-l border-border bg-card flex flex-col h-full overflow-y-auto select-none p-4 space-y-5 transition-colors">
      {/* 1. Header with Close Button */}
      <div className="flex items-center justify-between pb-1 border-b border-border/70">
        <div>
          <h3 className="font-bold text-sm text-foreground tracking-tight">Text Properties</h3>
          <p className="text-[10px] text-muted-foreground">
            {selectedItemId ? 'Editing selected item' : 'Default text settings'}
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            title="Close inspector"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 2. System Installed Font Family Selector */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-muted-foreground block">
          Font Family ({availableFonts.length} Available)
        </label>
        <select
          value={fontFamily}
          onChange={(e) => handleFontChange(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs font-semibold text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
        >
          {availableFonts.map((f) => (
            <option key={f} value={f} style={{ fontFamily: f }}>
              {f}
            </option>
          ))}
        </select>
      </div>

      {/* 3. Weight & Font Size Counter */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Weight
          </label>
          <select
            value={fontWeight}
            onChange={(e) => setFontWeight(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs font-semibold text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
          >
            <option value="Regular">Regular</option>
            <option value="Medium">Medium</option>
            <option value="Semi Bold">Semi Bold</option>
            <option value="Bold">Bold</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Size (px)
          </label>
          <div className="flex items-center border border-border rounded-lg bg-secondary/40 px-1 py-0.5">
            <button
              onClick={() => handleFontSizeChange(Math.max(8, fontSize - 2))}
              className="p-1 text-muted-foreground hover:text-foreground rounded cursor-pointer"
              title="Decrease size"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="flex-1 text-center font-mono text-xs font-bold text-foreground">
              {fontSize}
            </span>
            <button
              onClick={() => handleFontSizeChange(Math.min(96, fontSize + 2))}
              className="p-1 text-muted-foreground hover:text-foreground rounded cursor-pointer"
              title="Increase size"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Text Styles & Alignment Toggles */}
      <div className="space-y-2">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-secondary/60 border border-border/80">
          <button
            onClick={handleToggleBold}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              isBold ? 'bg-card text-foreground font-bold shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsItalic(!isItalic)}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              isItalic ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsUnderline(!isUnderline)}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              isUnderline ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Underline"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsStrikethrough(!isStrikethrough)}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              isStrikethrough ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Strikethrough"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-secondary/60 border border-border/80">
          <button
            onClick={() => setTextAlign('left')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              textAlign === 'left' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Left"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTextAlign('center')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              textAlign === 'center' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Center"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTextAlign('right')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              textAlign === 'right' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Right"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTextAlign('justify')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              textAlign === 'justify' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Justify"
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 5. Text Color & Background Swatches */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Text Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={textColor}
              onChange={(e) => handleTextColorChange(e.target.value)}
              className="w-8 h-8 rounded-full border border-border cursor-pointer bg-transparent p-0 overflow-hidden shadow-2xs"
            />
            <span className="font-mono text-[11px] text-foreground font-semibold">
              {textColor.toUpperCase()}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Cover Raster (Mask)
          </label>
          <div
            onClick={handleToggleBg}
            className="flex items-center gap-2 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg border border-border bg-card flex items-center justify-center relative overflow-hidden shadow-2xs">
              {isBgTransparent ? (
                <div className="w-full h-0.5 bg-red-400 rotate-45 transform" />
              ) : (
                <div className="w-5 h-5 rounded bg-white border border-border" />
              )}
            </div>
            <span className="text-[11px] text-muted-foreground group-hover:text-foreground font-medium">
              {isBgTransparent ? 'None' : 'Solid White'}
            </span>
          </div>
        </div>
      </div>

      {/* 6. Quick Action Shortcuts */}
      <div className="space-y-2 pt-2 border-t border-border/70">
        <label className="text-[11px] font-semibold text-muted-foreground block">
          Document Actions
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setActiveTool('text')}
            className="px-2.5 py-2 rounded-lg border border-border hover:border-primary/50 bg-secondary/40 hover:bg-card text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          >
            <PenLine className="w-3.5 h-3.5 text-primary" />
            <span className="truncate">Add Text</span>
          </button>

          {onRedactClick && (
            <button
              onClick={onRedactClick}
              className="px-2.5 py-2 rounded-lg border border-border hover:border-destructive/50 bg-secondary/40 hover:bg-card text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5 text-red-500" />
              <span className="truncate">Redact Area</span>
            </button>
          )}

          {onAddWatermarkClick && (
            <button
              onClick={onAddWatermarkClick}
              className="px-2.5 py-2 rounded-lg border border-border hover:border-blue-500/50 bg-secondary/40 hover:bg-card text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer col-span-2"
            >
              <LinkIcon className="w-3.5 h-3.5 text-blue-500" />
              <span className="truncate">Quick Watermark</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
