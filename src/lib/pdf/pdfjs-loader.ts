/**
 * Dynamic loader for PDF.js ensuring worker initialization in the browser.
 */
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { readPreferences } from '@/lib/preferences';

const activeRenders = new WeakMap<HTMLCanvasElement, RenderTask>();
let pdfjsLibCache: any = null;

export async function getPdfjs(): Promise<any> {
  if (pdfjsLibCache) {
    return pdfjsLibCache;
  }

  if (typeof window === 'undefined') {
    try {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdfjsLibCache = pdfjs;
      return pdfjs;
    } catch (_) {
      return null;
    }
  }

  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = '/engines/pdf.worker.min.mjs';
  }

  pdfjsLibCache = pdfjs;
  return pdfjs;
}

export function pdfSource(bytes: Uint8Array) {
  return {
    data: new Uint8Array(bytes),
    verbosity: 0, // PDF.js errors only. Recoverable font warnings can repeat per glyph.
    ...(typeof window === 'undefined' ? { useSystemFonts: true } : {
      cMapUrl: '/engines/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/engines/standard_fonts/',
      wasmUrl: '/engines/wasm/',
      iccUrl: '/engines/iccs/',
    }),
  };
}

export interface RenderPageOptions {
  scale?: number;
  rotation?: number;
  pixelRatio?: number;
}

/**
 * Renders a PDF page to a canvas element at high DPI.
 */
export async function renderPdfPageToCanvas(
  pdfBytes: Uint8Array,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  options: RenderPageOptions = {},
  documentProxy?: PDFDocumentProxy
): Promise<{ width: number; height: number }> {
  const pdfjs = await getPdfjs();
  if (!pdfjs) throw new Error('PDF.js only available in browser');

  if (!pdfBytes || pdfBytes.byteLength === 0 || pdfBytes.buffer.byteLength === 0) {
    return { width: 595, height: 842 };
  }

  // Cancel any active rendering on this canvas to prevent conflicts
  activeRenders.get(canvas)?.cancel();

  // Clone bytes so PDF.js Web Worker postMessage transferable does NOT detach the caller's ArrayBuffer!
  const loadingTask = documentProxy ? null : pdfjs.getDocument(pdfSource(pdfBytes));
  try {
    const pdfDoc = documentProxy ?? await loadingTask.promise;
    const page = await pdfDoc.getPage(pageIndex + 1);

    const scale = options.scale || 1.5;
    const rotation = (page.rotate + (options.rotation ?? 0)) % 360;

    // Retina / High-DPI Crisp Rendering (2x pixel density on Mac)
    const base = page.getViewport({ scale, rotation });
    const dpr = Math.min(options.pixelRatio ?? (readPreferences().highDpi ? 2 : 1), Math.sqrt(16_000_000 / (base.width * base.height)), 8192 / Math.max(base.width, base.height));
    const viewport = page.getViewport({ scale: scale * dpr, rotation });
    const cssViewport = page.getViewport({ scale, rotation });

    // Render onto an isolated offscreen canvas with 2x resolution
    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = Math.floor(viewport.width);
    offscreenCanvas.height = Math.floor(viewport.height);
    const offscreenCtx = offscreenCanvas.getContext('2d');
    if (!offscreenCtx) throw new Error('Could not get 2D canvas context');

    const renderContext = {
      canvasContext: offscreenCtx,
      viewport,
    };

    const renderTask = page.render(renderContext);
    activeRenders.set(canvas, renderTask);

    try {
      await renderTask.promise;
    } catch (renderErr) {
      if (renderErr instanceof Error && renderErr.name === 'RenderingCancelledException') {
        return { width: Math.floor(cssViewport.width), height: Math.floor(cssViewport.height) };
      }
      throw renderErr;
    } finally {
      if (activeRenders.get(canvas) === renderTask) {
        activeRenders.delete(canvas);
      }
    }

    // Transfer rendered pixels to visible canvas (internal resolution = 2x, display style = 100%)
    const ctx = canvas.getContext('2d', { willReadFrequently: !!documentProxy });
    if (ctx) {
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      ctx.drawImage(offscreenCanvas, 0, 0);
    }

    return { width: Math.floor(cssViewport.width), height: Math.floor(cssViewport.height) };
  } finally {
    try {
      await loadingTask?.destroy();
    } catch (_) {}
  }
}

/**
 * Pre-renders thumbnails for all pages of a PDF document at small scale.
 */
export async function generateAllThumbnails(
  pdfBytes: Uint8Array,
  pageCount: number
): Promise<string[]> {
  const pdfjs = await getPdfjs();
  if (!pdfjs || !pdfBytes || pdfBytes.byteLength === 0) return new Array(pageCount).fill('');

  const loadingTask = pdfjs.getDocument(pdfSource(pdfBytes));

  const pdfDoc = await loadingTask.promise;
  const thumbnails: string[] = [];

  try {
    for (let i = 1; i <= pageCount; i++) {
      try {
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: 0.28 });
        const offscreen = document.createElement('canvas');
        offscreen.width = Math.floor(viewport.width);
        offscreen.height = Math.floor(viewport.height);
        const ctx = offscreen.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
          thumbnails.push(offscreen.toDataURL('image/jpeg', 0.6));
        } else {
          thumbnails.push('');
        }
      } catch {
        thumbnails.push('');
      }
    }
  } finally {
    try {
      await loadingTask.destroy();
    } catch (_) {}
  }

  return thumbnails;
}

export interface ExtractTextOptions {
  includePageHeaders?: boolean;
}

/**
 * Extracts structured plain text from all pages of a PDF document using PDF.js.
 * Preserves true line breaks, paragraph spacing, and column tabs based on element coordinates.
 */
export async function extractTextFromPdf(
  pdfBytes: Uint8Array,
  options: ExtractTextOptions = {}
): Promise<string> {
  const pdfjs = await getPdfjs();
  if (!pdfjs) throw new Error('PDF.js is required for text extraction');

  if (!pdfBytes || pdfBytes.byteLength === 0 || pdfBytes.buffer.byteLength === 0) {
    return '';
  }

  // Clone bytes to prevent worker detachment
  const loadingTask = pdfjs.getDocument(pdfSource(pdfBytes));

  const pdfDoc = await loadingTask.promise;
  try {
    const pageCount = pdfDoc.numPages;
    const pageOutputs: string[] = [];

    for (let i = 1; i <= pageCount; i++) {
      const page = await pdfDoc.getPage(i);
      const textContent = await page.getTextContent();

      interface TextEntry {
        str: string;
        x: number;
        y: number;
        width: number;
        fontSize: number;
      }

      const rawItems: TextEntry[] = [];
      for (const item of textContent.items) {
        if ('str' in item && typeof item.str === 'string') {
          const str = item.str;
          if (str.length === 0) continue;
          const transform = item.transform || [1, 0, 0, 1, 0, 0];
          const x = transform[4];
          const y = transform[5];
          const fontSize = Math.abs(transform[0] || item.height || 10);
          rawItems.push({
            str,
            x,
            y,
            width: item.width || 0,
            fontSize,
          });
        }
      }

      if (rawItems.length === 0) {
        continue;
      }

      // Sort items: Y descending (top of page first), then X ascending (left to right)
      rawItems.sort((a, b) => {
        const yDiff = b.y - a.y;
        if (Math.abs(yDiff) > 3) return yDiff;
        return a.x - b.x;
      });

      // Group into lines by Y coordinate tolerance
      interface LineGroup {
        y: number;
        fontSize: number;
        items: TextEntry[];
      }

      const lines: LineGroup[] = [];
      for (const it of rawItems) {
        let placed = false;
        for (const line of lines) {
          const tol = Math.max(3, Math.min(line.fontSize, it.fontSize) * 0.4);
          if (Math.abs(line.y - it.y) <= tol) {
            line.items.push(it);
            line.fontSize = Math.max(line.fontSize, it.fontSize);
            placed = true;
            break;
          }
        }
        if (!placed) {
          lines.push({
            y: it.y,
            fontSize: it.fontSize,
            items: [it],
          });
        }
      }

      // Re-sort lines from top to bottom
      lines.sort((a, b) => b.y - a.y);

      // Reconstruct text for each line with proper horizontal spacing
      const lineStrings: string[] = [];
      let prevY = lines[0]?.y || 0;

      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        // Sort items inside line by X ascending
        line.items.sort((a, b) => a.x - b.x);

        // Check if there was a large vertical gap indicating paragraph break
        if (li > 0) {
          const verticalGap = prevY - line.y;
          if (verticalGap > line.fontSize * 1.8) {
            lineStrings.push(''); // Blank line for paragraph separation
          }
        }
        prevY = line.y;

        let lineText = '';
        for (let j = 0; j < line.items.length; j++) {
          const curr = line.items[j];
          if (j === 0) {
            lineText = curr.str;
          } else {
            const prev = line.items[j - 1];
            const gap = curr.x - (prev.x + prev.width);
            if (gap > 45) {
              // Large gap indicates tab / column
              lineText += '\t' + curr.str;
            } else if (gap > 1.5) {
              lineText += ' ' + curr.str;
            } else {
              lineText += curr.str;
            }
          }
        }

        const trimmed = lineText.trim();
        if (trimmed) {
          lineStrings.push(trimmed);
        }
      }

      let pageOutput = lineStrings.join('\n');
      if (options.includePageHeaders) {
        pageOutput = `--- Page ${i} ---\n` + pageOutput;
      }
      pageOutputs.push(pageOutput);
    }

    return pageOutputs.join('\n\n');
  } finally {
    try {
      await loadingTask.destroy();
    } catch (_) {}
  }
}

import { editorFace, pageGlyphs, pdfFontFamily, type EditorFace } from './editor-fonts';
import { bindNativeLines } from './native-text';
import { textSections } from './text-sections';
import { DetectedTextItem } from '@/types/pdf';
export type { DetectedTextItem };

/**
 * Extracts all rendered text items with exact canvas viewport coordinates
 * for in-place text detection, highlighting, and direct editing.
 */
export async function extractPageTextItems(
  pdfBytes: Uint8Array,
  pageIndex: number,
  scale: number = 1.5,
  rotation: number = 0,
  documentProxy?: PDFDocumentProxy,
  strict = false
): Promise<DetectedTextItem[]> {
  const pdfjs = await getPdfjs();
  if (!pdfjs || !pdfBytes || pdfBytes.byteLength === 0) return [];

  const loadingTask = documentProxy ? null : pdfjs.getDocument(pdfSource(pdfBytes));
  try {
    const pdfDoc = documentProxy ?? await loadingTask.promise;
    const page = await pdfDoc.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale, rotation: (page.rotate + rotation) % 360 });
    const textContent = await page.getTextContent();

    const rawItems: DetectedTextItem[] = [];
    const faces = new Map<string, EditorFace | undefined>();
    const analysis = documentProxy ? await pageGlyphs(page, pdfjs.OPS) : null;
    textContent.items.forEach((item: any, idx: number) => {
      if (!item.str || !item.str.trim() || analysis?.hidden.has(item.fontName)) return;
      const tx = item.transform;
      const [vx, vy] = viewport.convertToViewportPoint(tx[4], tx[5]);
      const fontSize = Math.hypot(tx[2], tx[3]) * scale || Math.hypot(tx[0], tx[1]) * scale;
      const itemWidth = item.width * scale;
      if (!fontSize || !itemWidth) return;
      const style = textContent.styles?.[item.fontName];
      // PDF.js assigns synthetic IDs such as g_d0_f1. Read the actual font
      // descriptor populated by rendering before using generic family hints.
      const font = page.commonObjs?.has(item.fontName) ? page.commonObjs.get(item.fontName) : null;
      const name = (font?.name || '').replace(/^[A-Z]{6}\+/, '');
      const family = style?.fontFamily || '';
      const detectedFamily = pdfFontFamily(name, family);
      const isBold = font?.bold || /bold|black|heavy|demi/i.test(name);
      const isItalic = font?.italic || /italic|oblique/i.test(name);
      const baseline = fontSize * (style?.ascent || .8);
      const boxY = vy - baseline;
      const boxHeight = baseline + fontSize * Math.abs(style?.descent || -.2);

      const chars = analysis?.glyphs.get(item.fontName);
      if (chars && font?.data && !font.missingFile && !faces.has(item.fontName)) {
        faces.set(item.fontName, editorFace(item.fontName, font.data, chars, detectedFamily,
          isBold ? 'bold' : 'normal', isItalic ? 'italic' : 'normal'));
      }
      rawItems.push({
        sourceFont: faces.get(item.fontName),
        id: `txt_${pageIndex}_${idx}`,
        text: item.str,
        x: vx,
        baseline,
        y: boxY,
        width: itemWidth,
        height: boxHeight,
        fontSize,
        fontFamily: detectedFamily,
        fontWeight: isBold ? 'bold' : 'normal',
        fontStyle: isItalic ? 'italic' : 'normal',
      });
    });

    const items = scale === 1 && !rotation
      ? await bindNativeLines(pdfBytes, pageIndex, rawItems, viewport.width) : rawItems;
    return textSections(items);
  } catch (err) {
    if (strict) throw err;
    return [];
  } finally {
    try {
      await loadingTask?.destroy();
    } catch (_) {}
  }
}

