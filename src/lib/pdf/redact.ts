import { renderPdfPageToCanvas } from './pdfjs-loader';
import { PDFDocument } from 'pdf-lib';
import { RedactionArea } from '@/types/pdf';

export interface RedactionResult {
  outputBytes: Uint8Array;
  redactedPagesCount: number;
  totalRedactionsApplied: number;
  isIrreversible: boolean;
  securityAssurance: string;
}

/**
 * True Irreversible Redaction:
 * Replaces redacted pages with sanitized rasterized bitmaps where the redacted
 * bounding boxes are permanently burned into the pixel data, purging all underlying
 * text streams, fonts, and object references so text cannot be extracted or recovered.
 */
export async function applyTrueRedactions(
  pdfBytes: Uint8Array,
  redactions: RedactionArea[],
  renderPageToImageDataUrl?: (pageIndex: number, redactionsOnPage: RedactionArea[]) => Promise<string>
): Promise<RedactionResult> {
  if (redactions.length === 0) {
    return {
      outputBytes: pdfBytes,
      redactedPagesCount: 0,
      totalRedactionsApplied: 0,
      isIrreversible: true,
      securityAssurance: 'No redaction marks provided.',
    };
  }

  // Group redactions by page index
  const byPage = new Map<number, RedactionArea[]>();
  for (const r of redactions) {
    const list = byPage.get(r.pageIndex) || [];
    list.push(r);
    byPage.set(r.pageIndex, list);
  }

  const srcDoc = await PDFDocument.load(pdfBytes);
  const totalPages = srcDoc.getPageCount();
  for (const r of redactions) {
    if (!Number.isInteger(r.pageIndex) || r.pageIndex < 0 || r.pageIndex >= totalPages ||
        ![r.x, r.y, r.width, r.height].every(Number.isFinite) || r.width <= 0 || r.height <= 0) {
      throw new Error('Invalid redaction area.');
    }
  }
  const newDoc = await PDFDocument.create();

  // Strip all document-level metadata to prevent metadata leaks of redacted content
  newDoc.setTitle('');
  newDoc.setAuthor('');
  newDoc.setSubject('');
  newDoc.setKeywords([]);
  newDoc.setProducer('Folix Secure Sanitizer');
  newDoc.setCreator('Folix');

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const pageRedactions = byPage.get(pageIdx);
    const originalPage = srcDoc.getPage(pageIdx);
    const crop = originalPage.getCropBox();
    const rotated = originalPage.getRotation().angle % 180 !== 0;
    const width = rotated ? crop.height : crop.width;
    const height = rotated ? crop.width : crop.height;

    if (pageRedactions?.length) {
      for (const r of pageRedactions) {
        if (r.x >= width || r.y >= height || r.x + r.width <= 0 || r.y + r.height <= 0) {
          throw new Error('Redaction falls outside the visible page.');
        }
      }
      let url: string;
      if (renderPageToImageDataUrl) {
        url = await renderPageToImageDataUrl(pageIdx, pageRedactions);
      } else {
        if (typeof document === 'undefined') throw new Error('Redaction requires a page renderer.');
        const canvas = document.createElement('canvas');
        await renderPdfPageToCanvas(pdfBytes, pageIdx, canvas, { scale: 1.5 });
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Unable to render the redacted page.');
        const sx = canvas.width / width, sy = canvas.height / height;
        ctx.fillStyle = '#000';
        for (const r of pageRedactions) {
          ctx.fillRect(Math.floor(r.x * sx), Math.floor(r.y * sy),
            Math.ceil(r.width * sx) + 1, Math.ceil(r.height * sy) + 1);
        }
        url = canvas.toDataURL('image/png');
      }
      // Never fall back to copying sensitive content on rendering failure.
      const image = url.startsWith('data:image/png') ? await newDoc.embedPng(url) : await newDoc.embedJpg(url);
      newDoc.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    } else {
      // Non-redacted page: preserve original vector/text fidelity
      const [copied] = await newDoc.copyPages(srcDoc, [pageIdx]);
      newDoc.addPage(copied);
    }
  }

  const outputBytes = await newDoc.save();

  return {
    outputBytes,
    redactedPagesCount: byPage.size,
    totalRedactionsApplied: redactions.length,
    isIrreversible: true,
    securityAssurance:
      'Target page text streams and font glyphs were permanently purged and replaced with sanitized visual raster data. Underlying text cannot be recovered via copy-paste or object inspection.',
  };
}
