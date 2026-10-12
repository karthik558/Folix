'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Highlighter,
  ShieldAlert,
  Copy,
  Check,
  Volume2,
  VolumeX,
  MessageSquare,
  X,
} from 'lucide-react';

export interface SelectionData {
  text: string;
  rect: DOMRect;
  range: Range;
}

interface SelectionIslandProps {
  containerRef?: React.RefObject<HTMLElement | null>;
  onHighlight?: (data: SelectionData) => void;
  onRedact?: (data: SelectionData) => void;
  onComment?: (data: SelectionData) => void;
}

export function SelectionIsland({
  containerRef,
  onHighlight,
  onRedact,
  onComment,
}: SelectionIslandProps) {
  const [selectionData, setSelectionData] = useState<SelectionData | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const islandRef = useRef<HTMLDivElement>(null);

  // Stop TTS if speaking
  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, []);

  const handleSelectionChange = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      setSelectionData(null);
      setPosition(null);
      stopSpeech();
      return;
    }

    const text = sel.toString().trim();
    if (!text || text.length < 2) {
      setSelectionData(null);
      setPosition(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const container = containerRef?.current;

    // If containerRef specified, ensure selection is within it
    if (container && !container.contains(range.commonAncestorContainer)) {
      setSelectionData(null);
      setPosition(null);
      return;
    }

    // Don't show inside inputs or textareas
    const activeEl = document.activeElement;
    if (activeEl?.tagName === 'INPUT' || (activeEl?.tagName === 'TEXTAREA' && !container)) {
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Calculate clamped floating position centered directly above selection
    const islandWidth = 240;
    const islandHeight = 38;
    let top = rect.top - islandHeight - 8;
    let left = rect.left + rect.width / 2;

    // Flip below if too close to viewport top
    if (top < 50) {
      top = rect.bottom + 8;
    }

    // Clamp horizontal position within viewport
    const minLeft = islandWidth / 2 + 12;
    const maxLeft = window.innerWidth - islandWidth / 2 - 12;
    left = Math.max(minLeft, Math.min(maxLeft, left));

    setSelectionData({ text, rect, range });
    setPosition({ top, left });
  }, [containerRef, stopSpeech]);

  useEffect(() => {
    const target = containerRef?.current || document;

    const onMouseUp = () => {
      setTimeout(handleSelectionChange, 10);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        setTimeout(handleSelectionChange, 10);
      }
    };

    target.addEventListener('mouseup', onMouseUp as EventListener);
    target.addEventListener('keyup', onKeyUp as EventListener);

    return () => {
      target.removeEventListener('mouseup', onMouseUp as EventListener);
      target.removeEventListener('keyup', onKeyUp as EventListener);
      stopSpeech();
    };
  }, [containerRef, handleSelectionChange, stopSpeech]);

  // Copy selected text
  const handleCopy = () => {
    if (!selectionData) return;
    navigator.clipboard.writeText(selectionData.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // Text-to-Speech Read Aloud
  const handleReadAloud = () => {
    if (!selectionData || typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    if (isSpeaking) {
      stopSpeech();
      return;
    }

    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(selectionData.text);
    utterance.rate = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  };

  // Highlight Action
  const handleHighlight = () => {
    if (!selectionData) return;
    if (onHighlight) {
      onHighlight(selectionData);
    } else {
      window.dispatchEvent(
        new CustomEvent('folix-selection-highlight', { detail: selectionData })
      );
    }
  };

  // Redact Action
  const handleRedact = () => {
    if (!selectionData) return;
    if (onRedact) {
      onRedact(selectionData);
    } else {
      window.dispatchEvent(
        new CustomEvent('folix-selection-redact', { detail: selectionData })
      );
    }
  };

  // Comment Action
  const handleComment = () => {
    if (!selectionData) return;
    if (onComment) {
      onComment(selectionData);
    } else {
      window.dispatchEvent(
        new CustomEvent('folix-selection-comment', { detail: selectionData })
      );
    }
  };

  const dismiss = () => {
    setSelectionData(null);
    setPosition(null);
    stopSpeech();
  };

  if (!selectionData || !position) return null;

  return (
    <div
      ref={islandRef}
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        transform: 'translateX(-50%)',
      }}
      className="fixed z-50 rounded-lg bg-card/95 backdrop-blur-md border border-border shadow-2xl px-1.5 py-1 flex items-center gap-0.5 text-xs animate-in fade-in zoom-in-95 duration-100 text-foreground ring-1 ring-black/5 dark:ring-white/10 select-none"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* 1. Highlight Button */}
      <button
        onClick={handleHighlight}
        className="p-1.5 rounded-md hover:bg-secondary text-amber-500 hover:text-amber-600 transition-colors cursor-pointer flex items-center gap-1"
        title="Highlight selection"
      >
        <Highlighter className="w-3.5 h-3.5 stroke-2" />
        <span className="text-[11px] font-medium hidden sm:inline">Highlight</span>
      </button>

      {/* 2. Redact / Strikethrough Button */}
      <button
        onClick={handleRedact}
        className="p-1.5 rounded-md hover:bg-secondary text-rose-500 hover:text-rose-600 transition-colors cursor-pointer flex items-center gap-1"
        title="Redact or Blackout selection"
      >
        <ShieldAlert className="w-3.5 h-3.5 stroke-2" />
        <span className="text-[11px] font-medium hidden sm:inline">Redact</span>
      </button>

      {/* 3. Add Note / Comment Button */}
      <button
        onClick={handleComment}
        className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center gap-1"
        title="Add sticky comment at selection"
      >
        <MessageSquare className="w-3.5 h-3.5 stroke-2" />
      </button>

      {/* 4. Text-to-Speech Read Aloud */}
      <button
        onClick={handleReadAloud}
        className={`p-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1 ${
          isSpeaking
            ? 'bg-primary text-white'
            : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
        }`}
        title={isSpeaking ? 'Stop Reading' : 'Read Selection Aloud'}
      >
        {isSpeaking ? (
          <VolumeX className="w-3.5 h-3.5 stroke-2" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 stroke-2" />
        )}
      </button>

      {/* 5. Copy with Checkmark feedback */}
      <button
        onClick={handleCopy}
        className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center gap-1"
        title="Copy selected text"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-500 stroke-2" />
        ) : (
          <Copy className="w-3.5 h-3.5 stroke-2" />
        )}
      </button>

      <div className="w-px h-4 bg-border/60 mx-0.5" />

      {/* Dismiss button */}
      <button
        onClick={dismiss}
        className="p-1 rounded text-muted-foreground/60 hover:text-foreground cursor-pointer"
        title="Dismiss"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}
