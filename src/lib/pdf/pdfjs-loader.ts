/**
 * Dynamic loader for PDF.js ensuring worker initialization in the browser.
 */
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
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }

  pdfjsLibCache = pdfjs;
  return pdfjs;
}

export interface RenderPageOptions {
  scale?: number;
  rotation?: number;
}

/**
 * Renders a PDF page to a canvas element at high DPI.
 */
export async function renderPdfPageToCanvas(
  pdfBytes: Uint8Array,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  options: RenderPageOptions = {}
): Promise<{ width: number; height: number }> {
  const pdfjs = await getPdfjs();
  if (!pdfjs) throw new Error('PDF.js only available in browser');

  if (!pdfBytes || pdfBytes.byteLength === 0 || pdfBytes.buffer.byteLength === 0) {
    return { width: 595, height: 842 };
  }

  // Cancel any active rendering on this canvas to prevent conflicts
  if ((canvas as any)._activeRenderTask) {
    try {
      (canvas as any)._activeRenderTask.cancel();
    } catch (_) {}
    (canvas as any)._activeRenderTask = null;
  }

  // Clone bytes so PDF.js Web Worker postMessage transferable does NOT detach the caller's ArrayBuffer!
  const dataCopy = new Uint8Array(
    pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength
    )
  );

  const loadingTask = pdfjs.getDocument({
    data: dataCopy,
    cMapUrl: '/cmaps/',
    cMapPacked: true,
  });

  const pdfDoc = await loadingTask.promise;
  try {
    const page = await pdfDoc.getPage(pageIndex + 1);

    const scale = options.scale || 1.5;
    const rotation = options.rotation !== undefined ? options.rotation : page.rotate;

    // Retina / High-DPI Crisp Rendering (2x pixel density on Mac)
    const dpr = typeof window !== 'undefined' ? Math.max(window.devicePixelRatio || 1, 2) : 2;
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
    (canvas as any)._activeRenderTask = renderTask;

    try {
      await renderTask.promise;
    } catch (renderErr: any) {
      if (renderErr?.name === 'RenderingCancelledException') {
        return { width: Math.floor(cssViewport.width), height: Math.floor(cssViewport.height) };
      }
      throw renderErr;
    } finally {
      if ((canvas as any)._activeRenderTask === renderTask) {
        (canvas as any)._activeRenderTask = null;
      }
    }

    // Transfer rendered pixels to visible canvas (internal resolution = 2x, display style = 100%)
    const ctx = canvas.getContext('2d');
    if (ctx) {
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      ctx.drawImage(offscreenCanvas, 0, 0);
    }

    return { width: Math.floor(cssViewport.width), height: Math.floor(cssViewport.height) };
  } finally {
    try {
      await pdfDoc.destroy();
    } catch (_) {}
  }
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
  const dataCopy = new Uint8Array(
    pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength
    )
  );

  const loadingTask = pdfjs.getDocument({
    data: dataCopy,
    cMapUrl: '/cmaps/',
    cMapPacked: true,
  });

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
        if ('str' in item && typeof (item as any).str === 'string') {
          const str = (item as any).str;
          if (str.length === 0) continue;
          const transform = (item as any).transform || [1, 0, 0, 1, 0, 0];
          const x = transform[4];
          const y = transform[5];
          const fontSize = Math.abs(transform[0] || (item as any).height || 10);
          rawItems.push({
            str,
            x,
            y,
            width: (item as any).width || 0,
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
      await pdfDoc.destroy();
    } catch (_) {}
  }
}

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
  rotation: number = 0
): Promise<DetectedTextItem[]> {
  const pdfjs = await getPdfjs();
  if (!pdfjs || !pdfBytes || pdfBytes.byteLength === 0) return [];

  const dataCopy = new Uint8Array(
    pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength
    )
  );

  const loadingTask = pdfjs.getDocument({
    data: dataCopy,
    cMapUrl: '/cmaps/',
    cMapPacked: true,
  });

  const pdfDoc = await loadingTask.promise;
  try {
    const page = await pdfDoc.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale, rotation });
    const textContent = await page.getTextContent();

    const rawItems: DetectedTextItem[] = [];
    textContent.items.forEach((item: any, idx: number) => {
      if (!item.str || !item.str.trim()) return;
      const tx = item.transform;
      const [vx, vy] = viewport.convertToViewportPoint(tx[4], tx[5]);
      const fontSize = Math.max(9, Math.hypot(tx[0], tx[1]) * scale);
      const itemWidth = Math.max(14, (item.width || 10) * scale);
      const itemHeight = Math.max(12, fontSize * 1.15);

      const fontName = (item.fontName || '').toLowerCase();
      const style = (textContent as any).styles ? (textContent as any).styles[item.fontName] : null;
      const isBold =
        fontName.includes('bold') ||
        fontName.includes('black') ||
        fontName.includes('heavy') ||
        Boolean(style && style.fontFamily && style.fontFamily.toLowerCase().includes('bold'));

      let detectedFamily = 'Inter, sans-serif';
      if (fontName.includes('times') || fontName.includes('serif')) {
        detectedFamily = 'Times New Roman, serif';
      } else if (fontName.includes('courier') || fontName.includes('mono')) {
        detectedFamily = 'Courier New, monospace';
      } else if (fontName.includes('arial') || fontName.includes('helvetica')) {
        detectedFamily = 'Helvetica, Arial, sans-serif';
      }

      rawItems.push({
        id: `txt_${pageIndex}_${idx}`,
        text: item.str,
        x: Math.round(vx),
        y: Math.round(vy - itemHeight),
        width: Math.round(itemWidth),
        height: Math.round(itemHeight),
        fontSize: Math.round(fontSize),
        fontFamily: detectedFamily,
        fontWeight: isBold ? 'bold' : 'normal',
      });
    });

    // Sort top-to-bottom, left-to-right
    rawItems.sort((a, b) => {
      const yDiff = a.y - b.y;
      if (Math.abs(yDiff) > 4) return yDiff;
      return a.x - b.x;
    });

    // Group adjacent items on the exact same line into coherent phrases
    const groupedLines: DetectedTextItem[] = [];
    for (const item of rawItems) {
      const prev = groupedLines[groupedLines.length - 1];
      if (
        prev &&
        Math.abs(prev.y - item.y) <= 4 &&
        item.x >= prev.x &&
        item.x - (prev.x + prev.width) <= item.fontSize * 1.5 &&
        prev.fontWeight === item.fontWeight
      ) {
        prev.text += ' ' + item.text;
        prev.width = Math.max(prev.width, item.x + item.width - prev.x);
        prev.height = Math.max(prev.height, item.height);
      } else {
        groupedLines.push({ ...item });
      }
    }

    return groupedLines;
  } catch (err) {
    console.warn('Failed to extract text items for editing:', err);
    return [];
  } finally {
    try {
      await pdfDoc.destroy();
    } catch (_) {}
  }
}

