'use client';

import React, { useState } from 'react';
import {
  ChevronRight,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Type,
  Image as ImageIcon,
  Link as LinkIcon,
  EyeOff,
  Stamp,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';

interface PropertiesPanelProps {
  onAddWatermarkClick?: () => void;
  onRedactClick?: () => void;
}

export function PropertiesPanel({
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
  const [lineHeight, setLineHeight] = useState('1.2');
  const [letterSpacing, setLetterSpacing] = useState('0');
  const [textColor, setTextColor] = useState('#000000');

  const selectedAnnotation = annotations[annotations.length - 1];

  const handleRemoveElement = () => {
    if (selectedAnnotation) {
      deleteAnnotation(selectedAnnotation.id);
    }
  };

  return (
    <aside className="w-64 flex-shrink-0 border-l border-border bg-card flex flex-col h-full overflow-y-auto select-none p-4 space-y-6 transition-colors">
      {/* Title */}
      <div>
        <h3 className="font-bold text-sm text-foreground">Text Properties</h3>
      </div>

      {/* Font Family */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
          Font
        </label>
        <select
          value={fontFamily}
          onChange={(e) => setFontFamily(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg border border-border bg-muted/60 text-xs font-medium text-foreground outline-none"
        >
          <option value="Inter">Inter</option>
          <option value="Helvetica">Helvetica</option>
          <option value="Arial">Arial</option>
          <option value="Times New Roman">Times New Roman</option>
          <option value="Courier">Courier</option>
        </select>
      </div>

      {/* Font Weight & Size */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Weight
          </label>
          <select
            value={fontWeight}
            onChange={(e) => setFontWeight(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-muted/60 text-xs font-medium text-foreground outline-none"
          >
            <option value="Regular">Regular</option>
            <option value="Medium">Medium</option>
            <option value="Semi Bold">Semi Bold</option>
            <option value="Bold">Bold</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Size
          </label>
          <input
            type="number"
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-muted/60 text-xs font-mono font-medium text-foreground outline-none"
          />
        </div>
      </div>

      {/* Style & Alignment Controls */}
      <div className="space-y-2">
        <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg border border-border">
          <button
            onClick={() => setIsBold(!isBold)}
            className={`p-1.5 rounded text-xs transition-colors ${
              isBold ? 'bg-[#C56848] text-white' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsItalic(!isItalic)}
            className={`p-1.5 rounded text-xs transition-colors ${
              isItalic ? 'bg-[#C56848] text-white' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsUnderline(!isUnderline)}
            className={`p-1.5 rounded text-xs transition-colors ${
              isUnderline ? 'bg-[#C56848] text-white' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Underline"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-border mx-1" />

          <button className="p-1.5 rounded text-xs text-muted-foreground hover:text-foreground" title="Align Left">
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button className="p-1.5 rounded text-xs text-muted-foreground hover:text-foreground" title="Align Center">
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button className="p-1.5 rounded text-xs text-muted-foreground hover:text-foreground" title="Align Right">
            <AlignRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Line Height & Letter Spacing */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Line Height
          </label>
          <input
            type="text"
            value={lineHeight}
            onChange={(e) => setLineHeight(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-muted/60 text-xs font-mono text-foreground outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
            Letter Spacing
          </label>
          <input
            type="text"
            value={letterSpacing}
            onChange={(e) => setLetterSpacing(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-muted/60 text-xs font-mono text-foreground outline-none"
          />
        </div>
      </div>

      {/* Quick Actions matching screenshot */}
      <div className="space-y-2 pt-2 border-t border-border">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
          Quick Actions
        </span>

        <div className="space-y-1">
          <button
            onClick={() => setActiveTool('text')}
            className="w-full p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs text-foreground font-medium flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <Type className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Edit Text</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          </button>

          <button
            onClick={() => setActiveTool('select')}
            className="w-full p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs text-foreground font-medium flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <ImageIcon className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Add Image</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          </button>

          <button
            onClick={() => setActiveTool('redact')}
            className="w-full p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs text-foreground font-medium flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Redact Content</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          </button>

          {onAddWatermarkClick && (
            <button
              onClick={onAddWatermarkClick}
              className="w-full p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs text-foreground font-medium flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <Stamp className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Add Watermark</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          )}
        </div>
      </div>

      {/* Remove Element Destructive Action */}
      <div className="pt-2">
        <button
          onClick={handleRemoveElement}
          className="w-full p-2.5 rounded-lg border border-destructive/30 bg-destructive/10 hover:bg-destructive/20 text-destructive text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Remove Element</span>
        </button>
      </div>
    </aside>
  );
}
