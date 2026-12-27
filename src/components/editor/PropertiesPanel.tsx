'use client';

import { Dropdown } from '@/components/common/Dropdown';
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
  Image as ImageIcon,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Trash2,
  Download,
  RefreshCw,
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
    annotations: committed,
    draft,
    updateAnnotation,
    deleteAnnotation,
    selectedItemId,
  } = usePdfStore();
  const annotations = React.useMemo(() => draft ? [...committed, draft] : committed, [committed, draft]);

  const selectedAnnotation = annotations.find((a) => a.id === selectedItemId);
  const isImageSelected =
    selectedAnnotation &&
    (selectedAnnotation.type === 'image' || selectedAnnotation.type === 'stamp');

  const replaceImageInputRef = React.useRef<HTMLInputElement>(null);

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

  // Opening the inspector should never trigger a system permission prompt.
  useEffect(() => {
    const browser = window as Window & { queryLocalFonts?: () => Promise<{ family: string }[]> };
    if (!browser.queryLocalFonts || !navigator.permissions) return;
    void navigator.permissions.query({ name: 'local-fonts' as PermissionName }).then(async permission => {
      if (permission.state !== 'granted') return;
      const fonts = await browser.queryLocalFonts?.();
      if (fonts) setAvailableFonts([...new Set([...DEFAULT_SYSTEM_FONTS, ...fonts.map(f => f.family).sort()])]);
    }).catch(() => { /* Font access is optional. */ });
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
      setTextAlign(selected.textAlign || 'left');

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
      updateAnnotation(selectedItemId, {
        fontSize: newSize, baseline: newSize * .9, lineHeight: newSize * 1.2,
        height: newSize * 1.2 * (selectedAnnotation?.text?.split('\n').length || 1),
      });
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

  // DocumentCanvas owns text shortcuts even when this panel is open.

  // Replace Image file selection
  const handleReplaceImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0 || !selectedItemId) return;
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateAnnotation(selectedItemId, { imageDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Download / Extract Selected Image
  const handleDownloadImage = () => {
    if (!selectedAnnotation?.imageDataUrl) return;
    const link = document.createElement('a');
    link.href = selectedAnnotation.imageDataUrl;
    link.download = `extracted_image_${selectedAnnotation.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // RENDER: IMAGE INSPECTOR (When an Image is selected)
  if (isImageSelected && selectedAnnotation) {
    const currentOpacity = Math.round((selectedAnnotation.opacity ?? 1) * 100);
    const currentRotation = selectedAnnotation.rotation || 0;
    const currentFilter = selectedAnnotation.filter || 'none';

    return (
      <aside className="w-64 sm:w-72 shrink-0 border-l border-border bg-card flex flex-col h-full overflow-y-auto select-none p-4 space-y-4 transition-colors">
        {/* Hidden File Input for Replace Image */}
        <input
          ref={replaceImageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleReplaceImageFile}
        />

        {/* 1. Header with Close Button */}
        <div className="flex items-center justify-between pb-2 border-b border-border/70">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-foreground tracking-tight">Image Properties</h3>
              <p className="text-[10px] text-muted-foreground">
                {Math.round(selectedAnnotation.width)} × {Math.round(selectedAnnotation.height)} px
              </p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Close inspector"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 2. Image Thumbnail & Quick Replacement */}
        <div className="p-2.5 rounded-lg border border-border bg-secondary/30 flex items-center gap-3">
          <div className="w-14 h-14 rounded-md border border-border bg-background overflow-hidden shrink-0 flex items-center justify-center">
            {selectedAnnotation.imageDataUrl ? (
              <img
                src={selectedAnnotation.imageDataUrl}
                alt="Selected"
                className="w-full h-full object-contain"
                style={{
                  filter:
                    currentFilter === 'grayscale'
                      ? 'grayscale(100%)'
                      : currentFilter === 'sepia'
                      ? 'sepia(100%)'
                      : currentFilter === 'contrast'
                      ? 'contrast(160%)'
                      : currentFilter === 'invert'
                      ? 'invert(100%)'
                      : 'none',
                }}
              />
            ) : (
              <ImageIcon className="w-6 h-6 text-muted-foreground" />
            )}
          </div>
          <div className="flex flex-col gap-1.5 flex-1 min-w-0">
            <button
              onClick={() => replaceImageInputRef.current?.click()}
              className="w-full px-2 py-1 rounded-md bg-card border border-border hover:bg-secondary text-foreground text-xs font-semibold transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3 text-primary" />
              <span>Replace</span>
            </button>
            <button
              onClick={handleDownloadImage}
              className="w-full px-2 py-1 rounded-md bg-card border border-border hover:bg-secondary text-foreground text-xs font-semibold transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3 h-3 text-primary" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* 3. Opacity Slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-muted-foreground">Opacity</span>
            <span className="text-foreground font-mono">{currentOpacity}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={currentOpacity}
            onChange={(e) => {
              const val = Number(e.target.value) / 100;
              updateAnnotation(selectedAnnotation.id, { opacity: val });
            }}
            className="w-full accent-primary cursor-pointer"
          />
        </div>

        {/* 4. Rotation & Orientation Controls */}
        <div className="space-y-2">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Rotate & Orientation
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              onClick={() => {
                const next = (currentRotation + 90) % 360;
                updateAnnotation(selectedAnnotation.id, { rotation: next });
              }}
              className="p-2 rounded-lg border border-border bg-card hover:bg-secondary text-foreground flex flex-col items-center gap-1 text-[10px] font-medium transition-colors shadow-2xs cursor-pointer"
              title="Rotate 90° Clockwise"
            >
              <RotateCw className="w-3.5 h-3.5 text-primary" />
              <span>+90°</span>
            </button>
            <button
              onClick={() => {
                const next = (currentRotation - 90 + 360) % 360;
                updateAnnotation(selectedAnnotation.id, { rotation: next });
              }}
              className="p-2 rounded-lg border border-border bg-card hover:bg-secondary text-foreground flex flex-col items-center gap-1 text-[10px] font-medium transition-colors shadow-2xs cursor-pointer"
              title="Rotate 90° Counter-Clockwise"
            >
              <RotateCcw className="w-3.5 h-3.5 text-primary" />
              <span>-90°</span>
            </button>
            <button
              onClick={() => {
                updateAnnotation(selectedAnnotation.id, { flipX: !selectedAnnotation.flipX });
              }}
              className={`p-2 rounded-lg border text-foreground flex flex-col items-center gap-1 text-[10px] font-medium transition-colors shadow-2xs cursor-pointer ${
                selectedAnnotation.flipX
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card hover:bg-secondary'
              }`}
              title="Flip Horizontally"
            >
              <FlipHorizontal className="w-3.5 h-3.5" />
              <span>Flip H</span>
            </button>
            <button
              onClick={() => {
                updateAnnotation(selectedAnnotation.id, { flipY: !selectedAnnotation.flipY });
              }}
              className={`p-2 rounded-lg border text-foreground flex flex-col items-center gap-1 text-[10px] font-medium transition-colors shadow-2xs cursor-pointer ${
                selectedAnnotation.flipY
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card hover:bg-secondary'
              }`}
              title="Flip Vertically"
            >
              <FlipVertical className="w-3.5 h-3.5" />
              <span>Flip V</span>
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <span className="text-[10px] text-muted-foreground w-12 font-medium">Angle:</span>
            <input
              type="range"
              min={-180}
              max={180}
              value={currentRotation > 180 ? currentRotation - 360 : currentRotation}
              onChange={(e) => {
                const angle = Number(e.target.value);
                const normalized = (angle + 360) % 360;
                updateAnnotation(selectedAnnotation.id, { rotation: normalized });
              }}
              className="flex-1 accent-primary cursor-pointer"
            />
            <span className="text-[11px] font-mono text-foreground w-10 text-right">
              {currentRotation}°
            </span>
          </div>
        </div>

        {/* 5. Visual Filters */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Visual Filter
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'none', label: 'Normal' },
                { id: 'grayscale', label: 'Grayscale' },
                { id: 'sepia', label: 'Sepia' },
                { id: 'contrast', label: 'Contrast' },
                { id: 'invert', label: 'Invert' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => updateAnnotation(selectedAnnotation.id, { filter: f.id })}
                className={`px-2 py-1.5 rounded-md text-[11px] font-medium border transition-colors shadow-2xs cursor-pointer ${
                  currentFilter === f.id
                    ? 'border-primary bg-primary/10 text-primary font-semibold'
                    : 'border-border bg-card hover:bg-secondary text-foreground'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* 6. Delete Action */}
        <div className="pt-2 border-t border-border/70">
          <button
            onClick={() => {
              deleteAnnotation(selectedAnnotation.id);
            }}
            className="w-full px-3 py-2 rounded-lg border border-destructive/30 hover:border-destructive hover:bg-destructive/10 text-destructive text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove Image</span>
          </button>
        </div>
      </aside>
    );
  }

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
          Font family
        </label>
        {(() => {
          const displayFonts = availableFonts.includes(fontFamily)
            ? availableFonts
            : [fontFamily, ...availableFonts];
          return (
            <Dropdown
              label="Font family"
              value={fontFamily}
              onValueChange={(value) => handleFontChange(value)}
              className="w-full px-3 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs font-semibold text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
              options={displayFonts.map(font => ({ value: font, label: font, fontFamily: font }))}
            />
          );
        })()}
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {selectedAnnotation?.id.startsWith('ocr_') ? 'Estimated from the scan. Adjust the font or size if needed.'
          : selectedAnnotation?.sourceFont && selectedAnnotation.sourceFont.family === fontFamily
            ? 'Embedded PDF font. Missing characters may use a substitute.'
            : 'Missing fonts use a substitute. Custom fonts and unsupported characters export as images on edited lines.'}
      </p>
      {/* 3. Weight & Font Size Counter */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Weight
          </label>
          <Dropdown
            label="Font weight"
            value={fontWeight}
            onValueChange={(value) => {
              setFontWeight(value);
              const nextBold = value === 'Bold';
              setIsBold(nextBold);
              if (selectedItemId) {
                updateAnnotation(selectedItemId, { fontWeight: nextBold ? 'bold' : 'normal' });
              }
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs font-semibold text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
            options={[
              { value: "Regular", label: "Regular" },
              { value: "Bold", label: "Bold" },
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Size (pt)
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
              {Number(fontSize.toFixed(2))}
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
            <div className="w-8 h-8 rounded-md border border-border bg-card flex items-center justify-center relative overflow-hidden shadow-2xs">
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
              className="px-2.5 py-2 rounded-lg border border-border hover:border-primary/50 bg-secondary/40 hover:bg-card text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer col-span-2"
            >
              <LinkIcon className="w-3.5 h-3.5 text-primary" />
              <span className="truncate">Quick Watermark</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
