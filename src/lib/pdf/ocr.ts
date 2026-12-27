import { createWorker } from 'tesseract.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { sanitizeTextForPdf } from './core';

export interface OcrWord {
  text: string;
  confidence: number;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
}

export interface OcrResult {
  text: string;
  confidence: number;
  words: OcrWord[];
  lines: OcrWord[][];
}

/**
 * Perform client-side Optical Character Recognition on an image data URL or canvas.
 */
export async function recognizeImageText(
  imageSource: string | HTMLCanvasElement,
  language: string = 'eng',
  onProgress?: (progress: number, status: string) => void
): Promise<OcrResult> {
  const engine = await openTextRecognizer(language, onProgress);
  try {
    return await engine.read(imageSource);
  } finally {
    await engine.close();
  }
}

// Reuse one local language model across a multi-page rebuild.
export async function openTextRecognizer(
  language: string,
  onProgress?: (progress: number, status: string) => void
) {
  const worker = await createWorker(language, 1, {
    workerPath: '/engines/ocr/worker.min.js',
    corePath: '/engines/ocr',
    langPath: '/engines/ocr',
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(Math.round(m.progress * 100), m.status);
      }
    },
  });

  return {
    close: () => worker.terminate(),
    async read(source: string | HTMLCanvasElement): Promise<OcrResult> {
      const { data } = await worker.recognize(source, {}, { text: true, blocks: true });
      const lines = (data.blocks ?? []).flatMap(block =>
        block.paragraphs.flatMap(paragraph => paragraph.lines.map(line =>
          line.words.map(({ text, confidence, bbox }) => ({ text, confidence, bbox }))
        ))
      );
      return { text: data.text, confidence: data.confidence, words: lines.flat(), lines };
    },
  };
}

/**
 * Embeds OCR recognized text as an invisible selectable text layer into a PDF page.
 * Creates a true Searchable PDF.
 */
export async function embedSearchableTextLayer(
  pdfBytes: Uint8Array,
  pageIndex: number,
  ocrWords: OcrWord[],
  canvasWidth: number,
  canvasHeight: number
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const page = pdfDoc.getPage(pageIndex);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const { width: pdfWidth, height: pdfHeight } = page.getSize();

  const scaleX = pdfWidth / canvasWidth;
  const scaleY = pdfHeight / canvasHeight;

  for (const word of ocrWords) {
    if (!word.text || word.text.trim() === '') continue;

    const x = word.bbox.x0 * scaleX;
    const yFromTop = word.bbox.y1 * scaleY;
    const pdfY = pdfHeight - yFromTop;
    const boxHeight = (word.bbox.y1 - word.bbox.y0) * scaleY;
    const fontSize = Math.max(6, Math.min(boxHeight * 0.9, 24));

    const cleanText = sanitizeTextForPdf(word.text, font).trim();
    if (!cleanText) continue;

    // Draw with opacity 0 (invisible selectable text layer)
    page.drawText(cleanText, {
      x,
      y: pdfY,
      size: fontSize,
      font,
      color: rgb(0, 0, 0),
      opacity: 0,
    });
  }

  return await pdfDoc.save();
}

/**
 * Creates a brand new searchable PDF directly from an image and OCR words.
 */
export async function createSearchablePdfFromImage(
  imageBytes: Uint8Array,
  mimeType: string,
  ocrWords: OcrWord[],
  canvasWidth: number,
  canvasHeight: number
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  let embeddedImage;

  if (mimeType.includes('png')) {
    try {
      embeddedImage = await pdfDoc.embedPng(imageBytes);
    } catch {
      embeddedImage = await pdfDoc.embedJpg(imageBytes);
    }
  } else {
    try {
      embeddedImage = await pdfDoc.embedJpg(imageBytes);
    } catch {
      embeddedImage = await pdfDoc.embedPng(imageBytes);
    }
  }

  const { width, height } = embeddedImage;
  const page = pdfDoc.addPage([width, height]);
  page.drawImage(embeddedImage, {
    x: 0,
    y: 0,
    width,
    height,
  });

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const scaleX = width / canvasWidth;
  const scaleY = height / canvasHeight;

  for (const word of ocrWords) {
    if (!word.text || word.text.trim() === '') continue;

    const x = word.bbox.x0 * scaleX;
    const yFromTop = word.bbox.y1 * scaleY;
    const pdfY = height - yFromTop;
    const boxHeight = (word.bbox.y1 - word.bbox.y0) * scaleY;
    const fontSize = Math.max(6, Math.min(boxHeight * 0.9, 24));

    const cleanText = sanitizeTextForPdf(word.text, font).trim();
    if (!cleanText) continue;

    page.drawText(cleanText, {
      x,
      y: pdfY,
      size: fontSize,
      font,
      color: rgb(0, 0, 0),
      opacity: 0,
    });
  }

  return await pdfDoc.save();
}

