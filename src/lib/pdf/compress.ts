import { PDFDocument } from 'pdf-lib';

export type CompressionPreset = 'light' | 'balanced' | 'extreme';

export interface CompressionResult {
  originalSize: number;
  compressedSize: number;
  reductionPercentage: number;
  isReduced: boolean;
  outputBytes: Uint8Array;
}

/**
 * Optimizes and compresses a PDF document.
 * Compresses stream objects, strips metadata if requested, and cleans structure.
 * Never claims a reduction when the resulting file is larger.
 */
export async function compressPdf(
  pdfBytes: Uint8Array,
  preset: CompressionPreset = 'balanced'
): Promise<CompressionResult> {
  const originalSize = pdfBytes.byteLength;

  // Load document without encryption
  const pdfDoc = await PDFDocument.load(pdfBytes);

  if (preset === 'extreme' || preset === 'balanced') {
    // Strip non-essential document info to save space
    pdfDoc.setAuthor('');
    pdfDoc.setKeywords([]);
  }

  // Re-encode document using object stream compression and minimal dictionary overhead
  let compressedBytes = await pdfDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
  });

  if (preset === 'extreme') {
    const { getPdfjs, pdfSource } = await import('./pdfjs-loader');
    const pdfjs = await getPdfjs();
    const task = pdfjs.getDocument(pdfSource(pdfBytes));
    try {
      const source = await task.promise;
      const flattened = await PDFDocument.create();
      const canvas = document.createElement('canvas');
      for (let n = 1; n <= source.numPages; n++) {
        const page = await source.getPage(n);
        const { width, height } = page.getViewport({ scale: 1 });
        const scale = Math.min(1.5, 2000 / Math.max(width, height));
        const viewport = page.getViewport({ scale });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const image = await flattened.embedJpg(canvas.toDataURL('image/jpeg', 0.65));
        flattened.addPage([width, height]).drawImage(image, { width, height });
        page.cleanup();
      }
      const raster = await flattened.save();
      if (raster.length < compressedBytes.length) compressedBytes = raster;
    } finally {
      await task.destroy();
    }
  }

  const compressedSize = compressedBytes.byteLength;
  const isReduced = compressedSize < originalSize;
  const reductionPercentage = isReduced
    ? Math.round(((originalSize - compressedSize) / originalSize) * 100)
    : 0;

  return {
    originalSize,
    compressedSize: isReduced ? compressedSize : originalSize,
    reductionPercentage,
    isReduced,
    outputBytes: isReduced ? compressedBytes : pdfBytes,
  };
}
