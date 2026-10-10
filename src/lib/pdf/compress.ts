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
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });

  if (preset === 'extreme' || preset === 'balanced') {
    // Strip non-essential document info to save space
    pdfDoc.setAuthor('');
    pdfDoc.setKeywords([]);
    pdfDoc.setProducer('OpenPDF Studio');
  }

  // Re-encode document using object stream compression and minimal dictionary overhead
  const compressedBytes = await pdfDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
  });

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
