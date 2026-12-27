import { PDFDocument, StandardFonts, rgb, PageSizes } from 'pdf-lib';
import { PdfMetadata, PageDimension } from '@/types/pdf';

export async function loadPdfDocument(bytes: Uint8Array): Promise<PDFDocument> {
  return await PDFDocument.load(bytes);
}

export async function getPdfMetadata(bytes: Uint8Array): Promise<PdfMetadata> {
  // Inspect the page tree only. Editing paths require an opened document.
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  const pageCount = pdfDoc.getPageCount();
  const firstPage = pageCount > 0 ? pdfDoc.getPage(0) : null;
  const pageSize = firstPage ? { width: firstPage.getWidth(), height: firstPage.getHeight() } : undefined;

  let title: string | undefined;
  let author: string | undefined;
  let subject: string | undefined;
  let keywords: string[] | undefined;
  let creator: string | undefined;
  let producer: string | undefined;
  let creationDate: Date | undefined;
  let modificationDate: Date | undefined;

  try { title = pdfDoc.getTitle(); } catch (_) {}
  try { author = pdfDoc.getAuthor(); } catch (_) {}
  try { subject = pdfDoc.getSubject(); } catch (_) {}
  try { keywords = pdfDoc.getKeywords() ? pdfDoc.getKeywords()!.split(';') : undefined; } catch (_) {}
  try { creator = pdfDoc.getCreator(); } catch (_) {}
  try { producer = pdfDoc.getProducer(); } catch (_) {}
  try { creationDate = pdfDoc.getCreationDate(); } catch (_) {}
  try { modificationDate = pdfDoc.getModificationDate(); } catch (_) {}

  return {
    title,
    author,
    subject,
    keywords,
    creator,
    producer,
    creationDate,
    modificationDate,
    pageCount,
    isEncrypted: pdfDoc.isEncrypted,
    fileSize: bytes.byteLength,
    pageSize,
  };
}

export async function getPageDimensions(bytes: Uint8Array): Promise<PageDimension[]> {
  const pdfDoc = await PDFDocument.load(bytes);
  const pageCount = pdfDoc.getPageCount();
  const dimensions: PageDimension[] = [];

  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i);
    dimensions.push({
      pageNumber: i + 1,
      width: Math.round(page.getWidth()),
      height: Math.round(page.getHeight()),
      rotation: page.getRotation().angle,
    });
  }

  return dimensions;
}

export interface BlankPdfOptions {
  size?: 'A4' | 'Letter' | 'Legal' | 'A3';
  orientation?: 'portrait' | 'landscape';
  pageCount?: number;
  title?: string;
}

export async function createBlankPdf(options: BlankPdfOptions = {}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const {
    size = 'A4',
    orientation = 'portrait',
    pageCount = 1,
    title = 'Untitled Document',
  } = options;

  let baseDims: [number, number] = PageSizes.A4;
  if (size === 'Letter') baseDims = PageSizes.Letter;
  else if (size === 'Legal') baseDims = PageSizes.Legal;
  else if (size === 'A3') baseDims = [841.89, 1190.55]; // A3 points

  const width = orientation === 'landscape' ? baseDims[1] : baseDims[0];
  const height = orientation === 'landscape' ? baseDims[0] : baseDims[1];

  for (let i = 0; i < pageCount; i++) {
    pdfDoc.addPage([width, height]);
  }

  pdfDoc.setTitle(title);
  pdfDoc.setCreator('Folix');
  pdfDoc.setProducer('Folix Engine');
  pdfDoc.setCreationDate(new Date());

  return await pdfDoc.save();
}

export async function updateMetadata(
  bytes: Uint8Array,
  metadata: Partial<{
    title: string;
    author: string;
    subject: string;
    keywords: string[];
    creator: string;
    producer: string;
  }>
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes);
  if (metadata.title !== undefined) pdfDoc.setTitle(metadata.title);
  if (metadata.author !== undefined) pdfDoc.setAuthor(metadata.author);
  if (metadata.subject !== undefined) pdfDoc.setSubject(metadata.subject);
  if (metadata.keywords !== undefined) pdfDoc.setKeywords(metadata.keywords);
  if (metadata.creator !== undefined) pdfDoc.setCreator(metadata.creator);
  if (metadata.producer !== undefined) pdfDoc.setProducer(metadata.producer);
  pdfDoc.setModificationDate(new Date());

  return await pdfDoc.save();
}

export async function sanitizePdfMetadata(bytes: Uint8Array): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes);
  pdfDoc.setTitle('');
  pdfDoc.setAuthor('');
  pdfDoc.setSubject('');
  pdfDoc.setKeywords([]);
  pdfDoc.setCreator('Folix (Sanitized)');
  pdfDoc.setProducer('Folix');
  return await pdfDoc.save();
}

// Standard WinAnsi character code points supported by pdf-lib StandardFonts (Helvetica, Times, Courier)
const WINANSI_SUPPORTED_CHAR_CODES = new Set<number>([
  32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63,
  64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95,
  96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120,
  121, 122, 123, 124, 125, 126, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179,
  180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190, 191, 192, 193, 194, 195, 196, 197, 198, 199, 200, 201, 202, 203, 204, 205,
  206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226, 227, 228, 229, 230, 231,
  232, 233, 234, 235, 236, 237, 238, 239, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 251, 252, 253, 254, 255, 338, 339,
  352, 353, 376, 381, 382, 402, 710, 732, 8211, 8212, 8216, 8217, 8218, 8220, 8221, 8222, 8224, 8225, 8226, 8230, 8240, 8249, 8250,
  8364, 8482
]);

/**
 * Sanitizes and normalizes text for PDF standard fonts (WinAnsi encoding).
 * - Replaces tabs (\t) with 4 spaces to prevent WinAnsi encoding crashes.
 * - Standardizes carriage returns and newlines.
 * - Converts unusual bullets or quotation characters into safe equivalents.
 * - Validates each character against font.getCharacterSet() or standard WinAnsi set
 *   and replaces unencodable glyphs (such as emojis or unsupported unicode) with space
 *   so that pdf-lib widthOfTextAtSize and drawText never throw.
 */
export function sanitizeTextForPdf(text: string, font?: any): string {
  if (!text) return '';

  const normalized = text
    .replace(/\t/g, '    ')
    .replace(/\r\n|\r/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2023\u25E6\u2043\u2219]/g, '•');

  const supported = font && typeof font.getCharacterSet === 'function'
    ? new Set<number>(font.getCharacterSet())
    : WINANSI_SUPPORTED_CHAR_CODES;

  let clean = '';
  for (const char of normalized) {
    if (char === '\n') {
      clean += '\n';
      continue;
    }
    const code = char.codePointAt(0);
    if (code !== undefined && supported.has(code)) {
      clean += char;
    } else {
      clean += ' ';
    }
  }

  return clean;
}
