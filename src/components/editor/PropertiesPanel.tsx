'use client';

import React, { useState, useEffect, useCallback } from 'react';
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
      if (selected.fontFamily && selected.fontFamily !== 'bold') {
        setFontFamily(selected.fontFamily);
      }
      if (selected.color) setTextColor(selected.color);
      
      const boldActive = selected.fontWeight === 'bold' || selected.fontFamily === 'bold';
      setIsBold(Boolean(boldActive));
      setFontWeight(boldActive ? 'Bold' : 'Regular');

      setIsItalic(selected.fontStyle === 'italic');
      setIsUnderline(selected.textDecoration === 'underline');
      setIsStrikethrough(selected.textDecoration === 'line-through');
      if (selected.textAlign) setTextAlign(selected.textAlign);

      if (selected.backgroundColor === '#FFFFFF') {
        setIsBgTransparent(false);
      } else if (!selected.backgroundColor || selected.backgroundColor === 'transparent') {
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

  const handleToggleBold = useCallback(() => {
    const next = !isBold;
    setIsBold(next);
    setFontWeight(next ? 'Bold' : 'Regular');
    if (selectedItemId) {
      updateAnnotation(selectedItemId, {
        fontWeight: next ? 'bold' : 'normal',
        fontFamily: fontFamily === 'bold' ? 'Arial' : fontFamily,
      });
    }
  }, [isBold, selectedItemId, fontFamily, updateAnnotation]);

  const handleToggleItalic = useCallback(() => {
    const next = !isItalic;
    setIsItalic(next);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { fontStyle: next ? 'italic' : 'normal' });
    }
  }, [isItalic, selectedItemId, updateAnnotation]);

  const handleToggleUnderline = useCallback(() => {
    const next = !isUnderline;
    setIsUnderline(next);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { textDecoration: next ? 'underline' : 'none' });
    }
  }, [isUnderline, selectedItemId, updateAnnotation]);

  const handleToggleStrikethrough = () => {
    const next = !isStrikethrough;
    setIsStrikethrough(next);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { textDecoration: next ? 'line-through' : 'none' });
    }
  };

  const handleTextAlignChange = (align: 'left' | 'center' | 'right' | 'justify') => {
    setTextAlign(align);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { textAlign: align });
    }
  };

  const handleToggleBg = () => {
    const next = !isBgTransparent;
    setIsBgTransparent(next);
    if (selectedItemId) {
      updateAnnotation(selectedItemId, { backgroundColor: next ? undefined : '#FFFFFF' });
    }
  };

  // Keyboard Shortcuts: Ctrl+B / Cmd+B (Bold), Ctrl+I / Cmd+I (Italic), Ctrl+U / Cmd+U (Underline)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedItemId) return;
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      if (!isCmdOrCtrl) return;

      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        handleToggleBold();
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        handleToggleItalic();
      } else if (e.key === 'u' || e.key === 'U') {
        e.preventDefault();
        handleToggleUnderline();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemId, handleToggleBold, handleToggleItalic, handleToggleUnderline]);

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
        {(() => {
          const displayFonts = availableFonts.includes(fontFamily)
            ? availableFonts
            : [fontFamily, ...availableFonts];
          return (
            <select
              value={fontFamily}
              onChange={(e) => handleFontChange(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs font-semibold text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
            >
              {displayFonts.map((f) => (
                <option key={f} value={f} style={{ fontFamily: f }}>
                  {f}
                </option>
              ))}
            </select>
          );
        })()}
      </div>

      {/* 3. Weight & Font Size Counter */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Weight
          </label>
          <select
            value={fontWeight}
            onChange={(e) => {
              const val = e.target.value;
              setFontWeight(val);
              const nextBold = val === 'Bold';
              setIsBold(nextBold);
              if (selectedItemId) {
                updateAnnotation(selectedItemId, { fontWeight: nextBold ? 'bold' : 'normal' });
              }
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs font-semibold text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
          >
            <option value="Regular">Regular</option>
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
              isBold ? 'bg-primary text-white font-bold shadow-xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Bold (Ctrl+B / ⌘B)"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleToggleItalic}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              isItalic ? 'bg-primary text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Italic (Ctrl+I / ⌘I)"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleToggleUnderline}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              isUnderline ? 'bg-primary text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Underline (Ctrl+U / ⌘U)"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleToggleStrikethrough}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              isStrikethrough ? 'bg-primary text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Strikethrough"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-secondary/60 border border-border/80">
          <button
            onClick={() => handleTextAlignChange('left')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              textAlign === 'left' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Left"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleTextAlignChange('center')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              textAlign === 'center' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Center"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleTextAlignChange('right')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors cursor-pointer ${
              textAlign === 'right' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Right"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleTextAlignChange('justify')}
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
