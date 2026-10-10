import { PDFDocument, degrees } from 'pdf-lib';

/**
 * Merge multiple PDF documents into a single document preserving dimensions and properties.
 */
export async function mergePdfs(pdfBuffers: Uint8Array[]): Promise<Uint8Array> {
  if (pdfBuffers.length === 0) {
    throw new Error('At least one PDF file must be provided for merging');
  }

  const mergedDoc = await PDFDocument.create();

  for (const buffer of pdfBuffers) {
    const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const pageIndices = srcDoc.getPageIndices();
    const copiedPages = await mergedDoc.copyPages(srcDoc, pageIndices);
    copiedPages.forEach((page) => mergedDoc.addPage(page));
  }

  mergedDoc.setCreator('OpenPDF Studio');
  mergedDoc.setProducer('OpenPDF Studio Merge Engine');
  return await mergedDoc.save();
}

/**
 * Parses user input like "1-3, 5, 7-10" into 0-indexed page numbers.
 */
export function parsePageRangeString(rangeStr: string, totalPages: number): number[] {
  const indices = new Set<number>();
  const parts = rangeStr.split(',').map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => parseInt(s.trim(), 10));
      if (!isNaN(startStr) && !isNaN(endStr)) {
        const start = Math.max(1, Math.min(startStr, endStr));
        const end = Math.min(totalPages, Math.max(startStr, endStr));
        for (let i = start; i <= end; i++) {
          indices.add(i - 1);
        }
      }
    } else {
      const pageNum = parseInt(part, 10);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        indices.add(pageNum - 1);
      }
    }
  }

  return Array.from(indices).sort((a, b) => a - b);
}

/**
 * Split a PDF into multiple individual PDFs or range files.
 */
export async function splitPdf(
  pdfBytes: Uint8Array,
  ranges: string | number[][]
): Promise<{ filename: string; bytes: Uint8Array }[]> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const results: { filename: string; bytes: Uint8Array }[] = [];

  let parsedRanges: number[][];

  if (typeof ranges === 'string') {
    if (ranges.trim() === 'all' || ranges.trim() === '') {
      // Split each page into its own file
      parsedRanges = Array.from({ length: totalPages }, (_, i) => [i]);
    } else {
      // Split by comma groups: each comma separated group is a separate file
      const parts = ranges.split(';').map((s) => s.trim()).filter(Boolean);
      parsedRanges = parts.map((part) => parsePageRangeString(part, totalPages));
    }
  } else {
    parsedRanges = ranges;
  }

  for (let idx = 0; idx < parsedRanges.length; idx++) {
    const pageGroup = parsedRanges[idx];
    if (pageGroup.length === 0) continue;

    const newDoc = await PDFDocument.create();
    const copiedPages = await newDoc.copyPages(srcDoc, pageGroup);
    copiedPages.forEach((page) => newDoc.addPage(page));
    
    newDoc.setCreator('OpenPDF Studio');
    const bytes = await newDoc.save();
    const rangeLabel = pageGroup.length === 1 
      ? `page_${pageGroup[0] + 1}` 
      : `pages_${pageGroup[0] + 1}-${pageGroup[pageGroup.length - 1] + 1}`;
    
    results.push({
      filename: `split_${idx + 1}_${rangeLabel}.pdf`,
      bytes,
    });
  }

  return results;
}

/**
 * Reorder pages according to a new index array (0-indexed).
 */
export async function reorderPages(
  pdfBytes: Uint8Array,
  newOrder: number[]
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const newDoc = await PDFDocument.create();

  const copiedPages = await newDoc.copyPages(srcDoc, newOrder);
  copiedPages.forEach((page) => newDoc.addPage(page));

  newDoc.setCreator('OpenPDF Studio');
  return await newDoc.save();
}

/**
 * Rotate pages. pageRotations is a map of 0-based page index to additional degrees (e.g. 90, 180, 270).
 */
export async function rotatePages(
  pdfBytes: Uint8Array,
  pageRotations: Record<number, number>
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = pdfDoc.getPageCount();

  for (let i = 0; i < totalPages; i++) {
    const rotationToAdd = pageRotations[i];
    if (rotationToAdd && rotationToAdd !== 0) {
      const page = pdfDoc.getPage(i);
      const currentRotation = page.getRotation().angle;
      const newRotation = (currentRotation + rotationToAdd + 360) % 360;
      page.setRotation(degrees(newRotation));
    }
  }

  return await pdfDoc.save();
}

/**
 * Delete specified pages (0-indexed).
 */
export async function deletePages(
  pdfBytes: Uint8Array,
  pagesToDelete: number[]
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const deleteSet = new Set(pagesToDelete);
  const keepIndices = Array.from({ length: totalPages }, (_, i) => i).filter(
    (i) => !deleteSet.has(i)
  );

  if (keepIndices.length === 0) {
    throw new Error('Cannot delete all pages from document. At least one page must remain.');
  }

  const newDoc = await PDFDocument.create();
  const copiedPages = await newDoc.copyPages(srcDoc, keepIndices);
  copiedPages.forEach((page) => newDoc.addPage(page));

  return await newDoc.save();
}

/**
 * Extract specified pages into a new document.
 */
export async function extractPages(
  pdfBytes: Uint8Array,
  pageIndices: number[]
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const newDoc = await PDFDocument.create();

  const copiedPages = await newDoc.copyPages(srcDoc, pageIndices);
  copiedPages.forEach((page) => newDoc.addPage(page));

  return await newDoc.save();
}

/**
 * Duplicate specified pages.
 */
export async function duplicatePages(
  pdfBytes: Uint8Array,
  pageIndicesToDuplicate: number[]
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const duplicateSet = new Set(pageIndicesToDuplicate);

  const order: number[] = [];
  for (let i = 0; i < totalPages; i++) {
    order.push(i);
    if (duplicateSet.has(i)) {
      order.push(i); // duplicate right after
    }
  }

  const newDoc = await PDFDocument.create();
  const copiedPages = await newDoc.copyPages(srcDoc, order);
  copiedPages.forEach((page) => newDoc.addPage(page));

  return await newDoc.save();
}

/**
 * Insert blank pages at a specific position.
 */
export async function insertBlankPages(
  pdfBytes: Uint8Array,
  insertAfterIndex: number,
  count: number = 1
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const refPage = srcDoc.getPage(Math.min(Math.max(0, insertAfterIndex), totalPages - 1));
  const { width, height } = refPage.getSize();

  const newDoc = await PDFDocument.create();

  for (let i = 0; i < totalPages; i++) {
    const [copied] = await newDoc.copyPages(srcDoc, [i]);
    newDoc.addPage(copied);

    if (i === insertAfterIndex) {
      for (let c = 0; c < count; c++) {
        newDoc.addPage([width, height]);
      }
    }
  }

  if (insertAfterIndex >= totalPages) {
    for (let c = 0; c < count; c++) {
      newDoc.addPage([width, height]);
    }
  }

  return await newDoc.save();
}
