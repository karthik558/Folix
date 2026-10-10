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

  const loadingTask = pdfjs.getDocument({ data: pdfBytes });
  const pdfDoc = await loadingTask.promise;
  const page = await pdfDoc.getPage(pageIndex + 1);

  const scale = options.scale || 1.5;
  const rotation = options.rotation !== undefined ? options.rotation : page.rotate;
  const viewport = page.getViewport({ scale, rotation });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D canvas context');

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  const renderContext = {
    canvasContext: ctx,
    viewport,
  };

  await page.render(renderContext).promise;
  return { width: viewport.width, height: viewport.height };
}

/**
 * Extracts plain text from all pages of a PDF document using PDF.js.
 */
export async function extractTextFromPdf(pdfBytes: Uint8Array): Promise<string> {
  const pdfjs = await getPdfjs();
  if (!pdfjs) throw new Error('PDF.js is required for text extraction');

  const loadingTask = pdfjs.getDocument({ data: pdfBytes });
  const pdfDoc = await loadingTask.promise;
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
}
