import { PDFDocument, StandardFonts, rgb, PageSizes } from 'pdf-lib';
import { PdfMetadata, PageDimension } from '@/types/pdf';

export async function loadPdfDocument(bytes: Uint8Array): Promise<PDFDocument> {
  return await PDFDocument.load(bytes, { ignoreEncryption: true });
}

export async function getPdfMetadata(bytes: Uint8Array): Promise<PdfMetadata> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pageCount = pdfDoc.getPageCount();
  const firstPage = pageCount > 0 ? pdfDoc.getPage(0) : null;
  const pageSize = firstPage ? { width: firstPage.getWidth(), height: firstPage.getHeight() } : undefined;

  return {
    title: pdfDoc.getTitle(),
    author: pdfDoc.getAuthor(),
    subject: pdfDoc.getSubject(),
    keywords: pdfDoc.getKeywords() ? pdfDoc.getKeywords()!.split(';') : undefined,
    creator: pdfDoc.getCreator(),
    producer: pdfDoc.getProducer(),
    creationDate: pdfDoc.getCreationDate(),
    modificationDate: pdfDoc.getModificationDate(),
    pageCount,
    fileSize: bytes.byteLength,
    pageSize,
  };
}

export async function getPageDimensions(bytes: Uint8Array): Promise<PageDimension[]> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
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
  pdfDoc.setCreator('OpenPDF Studio');
  pdfDoc.setProducer('OpenPDF Studio Engine');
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
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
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
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  pdfDoc.setTitle('');
  pdfDoc.setAuthor('');
  pdfDoc.setSubject('');
  pdfDoc.setKeywords([]);
  pdfDoc.setCreator('OpenPDF Studio (Sanitized)');
  pdfDoc.setProducer('OpenPDF Studio');
  return await pdfDoc.save();
}
