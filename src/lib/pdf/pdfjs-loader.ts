/**
 * Dynamic loader for PDF.js ensuring worker initialization in the browser.
 */
let pdfjsLibCache: any = null;

export async function getPdfjs(): Promise<any> {
  if (typeof window === 'undefined') {
    return null;
  }

  if (pdfjsLibCache) {
    return pdfjsLibCache;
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
    const viewport = page.getViewport({ scale, rotation });

    // Render onto an isolated offscreen canvas so PDF.js NEVER encounters multiple render operations on the same canvas!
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
        return { width: Math.floor(viewport.width), height: Math.floor(viewport.height) };
      }
      throw renderErr;
    } finally {
      if ((canvas as any)._activeRenderTask === renderTask) {
        (canvas as any)._activeRenderTask = null;
      }
    }

    // Transfer rendered pixels to visible canvas
    const ctx = canvas.getContext('2d');
    if (ctx) {
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      ctx.drawImage(offscreenCanvas, 0, 0);
    }

    return { width: Math.floor(viewport.width), height: Math.floor(viewport.height) };
  } finally {
    try {
      await pdfDoc.destroy();
    } catch (_) {}
  }
}

/**
 * Extracts plain text from all pages of a PDF document using PDF.js.
 */
export async function extractTextFromPdf(pdfBytes: Uint8Array): Promise<string> {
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
    let fullText = '';

    for (let i = 1; i <= pageCount; i++) {
      const page = await pdfDoc.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => ('str' in item ? item.str : ''))
        .join(' ');

      fullText += `--- Page ${i} ---\n${pageText}\n\n`;
    }

    return fullText;
  } finally {
    try {
      await pdfDoc.destroy();
    } catch (_) {}
  }
}
