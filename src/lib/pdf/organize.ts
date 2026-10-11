import { PDFDocument, PageSizes, degrees } from 'pdf-lib';

export interface CombineItemInput {
  name: string;
  type: 'pdf' | 'image';
  bytes: Uint8Array;
  mimeType?: string;
  dataUrl?: string;
}

export interface CombineOptions {
  imagePageSize?: 'A4' | 'Letter' | 'Fit';
  imageMargin?: number;
}

export interface CustomPageSelection {
  sourceDocIndex: number;
  pageIndex: number;
  rotation?: number;
}

function isPngBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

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

  mergedDoc.setCreator('Folix');
  mergedDoc.setProducer('Folix Merge Engine');
  return await mergedDoc.save();
}

/**
 * Combine multiple PDF documents and/or images into a single unified PDF in custom order.
 */
export async function combineFilesToPdf(
  items: CombineItemInput[],
  options: CombineOptions = {}
): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('At least one file must be provided for combining');
  }

  const { imagePageSize = 'A4', imageMargin = 20 } = options;
  const mergedDoc = await PDFDocument.create();

  for (const item of items) {
    if (item.type === 'pdf') {
      const srcDoc = await PDFDocument.load(item.bytes, { ignoreEncryption: true });
      const pageIndices = srcDoc.getPageIndices();
      const copiedPages = await mergedDoc.copyPages(srcDoc, pageIndices);
      copiedPages.forEach((page) => mergedDoc.addPage(page));
    } else {
      // Image item
      let embeddedImg;
      if (item.dataUrl) {
        if (item.dataUrl.startsWith('data:image/png')) {
          embeddedImg = await mergedDoc.embedPng(item.dataUrl);
        } else {
          embeddedImg = await mergedDoc.embedJpg(item.dataUrl);
        }
      } else if (isPngBytes(item.bytes) || item.mimeType === 'image/png') {
        embeddedImg = await mergedDoc.embedPng(item.bytes);
      } else {
        try {
          embeddedImg = await mergedDoc.embedJpg(item.bytes);
        } catch {
          embeddedImg = await mergedDoc.embedPng(item.bytes);
        }
      }

      const imgWidth = embeddedImg.width;
      const imgHeight = embeddedImg.height;

      let targetWidth: number;
      let targetHeight: number;

      if (imagePageSize === 'Fit') {
        targetWidth = imgWidth + imageMargin * 2;
        targetHeight = imgHeight + imageMargin * 2;
      } else if (imagePageSize === 'Letter') {
        [targetWidth, targetHeight] = PageSizes.Letter;
      } else {
        [targetWidth, targetHeight] = PageSizes.A4;
      }

      const page = mergedDoc.addPage([targetWidth, targetHeight]);
      const maxWidth = targetWidth - imageMargin * 2;
      const maxHeight = targetHeight - imageMargin * 2;
      const scale = Math.min(maxWidth / imgWidth, maxHeight / imgHeight, 1);

      const drawWidth = imgWidth * scale;
      const drawHeight = imgHeight * scale;

      const x = (targetWidth - drawWidth) / 2;
      const y = (targetHeight - drawHeight) / 2;

      page.drawImage(embeddedImg, {
        x,
        y,
        width: drawWidth,
        height: drawHeight,
      });
    }
  }

  mergedDoc.setCreator('Folix');
  mergedDoc.setProducer('Folix Combine Engine');
  return await mergedDoc.save();
}

/**
 * Combine specific pages across multiple documents in arbitrary sequence and rotation.
 */
export async function combinePagesFromDocs(
  sourceDocs: Uint8Array[],
  pageSelections: CustomPageSelection[]
): Promise<Uint8Array> {
  const mergedDoc = await PDFDocument.create();
  const loadedDocs = await Promise.all(
    sourceDocs.map((buf) => PDFDocument.load(buf, { ignoreEncryption: true }))
  );

  for (const sel of pageSelections) {
    const srcDoc = loadedDocs[sel.sourceDocIndex];
    if (srcDoc && sel.pageIndex >= 0 && sel.pageIndex < srcDoc.getPageCount()) {
      const [copiedPage] = await mergedDoc.copyPages(srcDoc, [sel.pageIndex]);
      if (sel.rotation && sel.rotation !== 0) {
        const curRot = copiedPage.getRotation().angle;
        copiedPage.setRotation(degrees((curRot + sel.rotation + 360) % 360));
      }
      mergedDoc.addPage(copiedPage);
    }
  }

  mergedDoc.setCreator('Folix');
  mergedDoc.setProducer('Folix Organize Engine');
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
    
    newDoc.setCreator('Folix');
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

  newDoc.setCreator('Folix');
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
