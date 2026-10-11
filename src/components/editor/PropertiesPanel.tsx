'use client';

import React, { useState } from 'react';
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

export function PropertiesPanel({
  onClose,
  onAddWatermarkClick,
  onRedactClick,
}: PropertiesPanelProps) {
  const {
    activeTool,
    setActiveTool,
    annotations,
    deleteAnnotation,
  } = usePdfStore();

  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontWeight, setFontWeight] = useState('Semi Bold');
  const [fontSize, setFontSize] = useState(32);
  const [isBold, setIsBold] = useState(true);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isStrikethrough, setIsStrikethrough] = useState(false);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right' | 'justify'>('left');
  const [lineHeight, setLineHeight] = useState('1.2');
  const [letterSpacing, setLetterSpacing] = useState('0');
  const [textColor, setTextColor] = useState('#1E1D1A');
  const [isBgTransparent, setIsBgTransparent] = useState(true);

  return (
    <aside className="w-64 sm:w-72 shrink-0 border-l border-border bg-card flex flex-col h-full overflow-y-auto select-none p-4 space-y-5 transition-colors">
      {/* 1. Header with Close Button matching Screenshot */}
      <div className="flex items-center justify-between pb-1 border-b border-border/70">
        <h3 className="font-bold text-sm text-foreground tracking-tight">Text Properties</h3>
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

      {/* 2. Font Family */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-muted-foreground block">
          Font
        </label>
        <select
          value={fontFamily}
          onChange={(e) => setFontFamily(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg border border-border bg-secondary/40 text-xs font-semibold text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
        >
          <option value="Inter">Inter</option>
          <option value="Helvetica">Helvetica</option>
          <option value="Arial">Arial</option>
          <option value="Georgia">Georgia</option>
          <option value="Times New Roman">Times New Roman</option>
          <option value="Courier New">Courier New</option>
        </select>
      </div>

      {/* 3. Weight & Font Size Counter matching Screenshot */}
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
            Size
          </label>
          <div className="flex items-center border border-border rounded-lg bg-secondary/40 px-1 py-0.5">
            <button
              onClick={() => setFontSize(Math.max(8, fontSize - 2))}
              className="p-1 text-muted-foreground hover:text-foreground rounded"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="flex-1 text-center font-mono text-xs font-bold text-foreground">
              {fontSize}
            </span>
            <button
              onClick={() => setFontSize(Math.min(96, fontSize + 2))}
              className="p-1 text-muted-foreground hover:text-foreground rounded"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Text Styles & Alignment Toggles matching Screenshot */}
      <div className="space-y-2">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-secondary/60 border border-border/80">
          <button
            onClick={() => setIsBold(!isBold)}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors ${
              isBold ? 'bg-card text-foreground font-bold shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsItalic(!isItalic)}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors ${
              isItalic ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsUnderline(!isUnderline)}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors ${
              isUnderline ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Underline"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsStrikethrough(!isStrikethrough)}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors ${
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
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors ${
              textAlign === 'left' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Left"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTextAlign('center')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors ${
              textAlign === 'center' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Center"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTextAlign('right')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors ${
              textAlign === 'right' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Align Right"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTextAlign('justify')}
            className={`p-1.5 rounded text-xs flex items-center justify-center transition-colors ${
              textAlign === 'justify' ? 'bg-card text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Justify"
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 5. Text Color & Background Swatches matching Screenshot */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Text Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={textColor}
              onChange={(e) => setTextColor(e.target.value)}
              className="w-8 h-8 rounded-full border border-border cursor-pointer bg-transparent p-0 overflow-hidden shadow-2xs"
            />
            <span className="font-mono text-[11px] text-foreground font-semibold">
              {textColor.toUpperCase()}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Background
          </label>
          <div
            onClick={() => setIsBgTransparent(!isBgTransparent)}
            className="flex items-center gap-2 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg border border-border bg-card flex items-center justify-center relative overflow-hidden shadow-2xs">
              {isBgTransparent ? (
                <div className="w-full h-0.5 bg-red-400 rotate-45 transform" />
              ) : (
                <div className="w-4 h-4 rounded bg-primary" />
              )}
            </div>
            <span className="text-[11px] text-muted-foreground group-hover:text-foreground font-medium">
              {isBgTransparent ? 'None' : 'Solid'}
            </span>
          </div>
        </div>
      </div>

      {/* 6. Line Height & Letter Spacing Steppers matching Screenshot */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Line Height
          </label>
          <input
            type="number"
            step="0.1"
            value={lineHeight}
            onChange={(e) => setLineHeight(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 font-mono text-xs font-semibold text-foreground outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Letter Spacing
          </label>
          <input
            type="number"
            step="0.5"
            value={letterSpacing}
            onChange={(e) => setLetterSpacing(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-secondary/40 font-mono text-xs font-semibold text-foreground outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* 7. Arrange Buttons matching Screenshot */}
      <div className="space-y-1.5 pt-1">
        <label className="text-[11px] font-semibold text-muted-foreground block">
          Arrange
        </label>
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-secondary/60 border border-border/80 text-muted-foreground">
          <button
            className="p-1.5 rounded hover:bg-card hover:text-foreground flex items-center justify-center transition-colors"
            title="Bring Forward"
          >
            <BringToFront className="w-3.5 h-3.5" />
          </button>
          <button
            className="p-1.5 rounded hover:bg-card hover:text-foreground flex items-center justify-center transition-colors"
            title="Send Backward"
          >
            <SendToBack className="w-3.5 h-3.5" />
          </button>
          <button
            className="p-1.5 rounded hover:bg-card hover:text-foreground flex items-center justify-center transition-colors"
            title="Align Center"
          >
            <AlignHorizontalDistributeCenter className="w-3.5 h-3.5" />
          </button>
          <button
            className="p-1.5 rounded hover:bg-card hover:text-foreground flex items-center justify-center transition-colors"
            title="Distribute Vertical"
          >
            <AlignVerticalDistributeCenter className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 8. Quick Actions: 4 Buttons in 2x2 Grid matching Screenshot */}
      <div className="space-y-2 pt-2 border-t border-border/70">
        <label className="text-[11px] font-semibold text-muted-foreground block">
          Quick Actions
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setActiveTool('text')}
            className="px-2.5 py-2 rounded-lg border border-border hover:border-border-strong bg-secondary/40 hover:bg-card text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <PenLine className="w-3.5 h-3.5 text-primary" />
            <span className="truncate">Edit Text</span>
          </button>

          <button
            onClick={() => setActiveTool('text')}
            className="px-2.5 py-2 rounded-lg border border-border hover:border-border-strong bg-secondary/40 hover:bg-card text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Repeat className="w-3.5 h-3.5 text-orange-500" />
            <span className="truncate">Replace Text</span>
          </button>

          <button
            onClick={() => setActiveTool('form')}
            className="px-2.5 py-2 rounded-lg border border-border hover:border-border-strong bg-secondary/40 hover:bg-card text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <LinkIcon className="w-3.5 h-3.5 text-blue-500" />
            <span className="truncate">Add Link</span>
          </button>

          <button
            onClick={() => setActiveTool('form')}
            className="px-2.5 py-2 rounded-lg border border-border hover:border-border-strong bg-secondary/40 hover:bg-card text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <MessageSquare className="w-3.5 h-3.5 text-purple-500" />
            <span className="truncate">Add Comment</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
