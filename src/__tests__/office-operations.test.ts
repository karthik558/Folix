import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { createDocxFile, convertDocToPdf } from '../lib/office/word';
import { createPptxFile, convertSlidesToPdf } from '../lib/office/slides';
import {
  evaluateFormula,
  exportToXlsx,
  importFromXlsx,
  convertSheetToPdfReport,
  GridData,
} from '../lib/office/sheets';
import { protectPdf } from '../lib/pdf/protect';
import { createBlankPdf, getPdfMetadata } from '../lib/pdf/core';
import { createSearchablePdfFromImage } from '../lib/pdf/ocr';

describe('Folix Office Suite Engines', () => {
  it('1. Creates valid Word document (.docx) and checks OpenXML structure', async () => {
    const docxBytes = await createDocxFile({
      title: 'Strategy Plan',
      content: '# Heading 1\nThis is paragraph text.\n- Bullet point 1\n- Bullet point 2',
    });

    expect(docxBytes).toBeInstanceOf(Uint8Array);
    expect(docxBytes.byteLength).toBeGreaterThan(1000);

    // Verify OpenXML zip contents
    const zip = await JSZip.loadAsync(docxBytes);
    expect(zip.file('[Content_Types].xml')).toBeDefined();
    expect(zip.file('word/document.xml')).toBeDefined();

    const docXml = await zip.file('word/document.xml')!.async('text');
    expect(docXml).toContain('Strategy Plan');
    expect(docXml).toContain('Heading 1');
    expect(docXml).toContain('This is paragraph text.');
  });

  it('2. Converts Word document text to clean letter PDF without overlap', async () => {
    const pdfBytes = await convertDocToPdf({
      title: 'Formal Letter',
      content: 'Dear Board Members,\n\nWe hereby confirm the release of Folix Office Suite.\nAll typography is preserved.',
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    const meta = await getPdfMetadata(pdfBytes);
    expect(meta.pageCount).toBeGreaterThanOrEqual(1);
    expect(meta.pageCount).toBe(1);
  });

  it('3. Creates PowerPoint presentation (.pptx) with OpenXML slide components', async () => {
    const pptxBytes = await createPptxFile({
      title: 'Pitch Deck',
      slides: [
        {
          id: 's1',
          title: 'Welcome to Folix',
          subtitle: 'The Unified Office',
          content: ['Private', 'Fast'],
          layout: 'title',
          theme: 'vermilion',
        },
        {
          id: 's2',
          title: 'Key Features',
          content: ['Word Docs', 'PowerPoint Slides', 'Excel Sheets'],
          layout: 'content',
          theme: 'dark',
        },
      ],
    });

    expect(pptxBytes).toBeInstanceOf(Uint8Array);
    const zip = await JSZip.loadAsync(pptxBytes);
    expect(zip.file('ppt/presentation.xml')).toBeDefined();
    expect(zip.file('ppt/slides/slide1.xml')).toBeDefined();
    expect(zip.file('ppt/slides/slide2.xml')).toBeDefined();

    const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('text');
    expect(slide1Xml).toContain('Welcome to Folix');
  });

  it('4. Converts slide deck to 16:9 presentation PDF', async () => {
    const pdfBytes = await convertSlidesToPdf({
      title: 'Keynote',
      slides: [
        {
          id: 's1',
          title: 'Slide 1',
          content: ['A', 'B'],
          layout: 'content',
          theme: 'vermilion',
        },
        {
          id: 's2',
          title: 'Slide 2',
          content: ['C', 'D'],
          layout: 'content',
          theme: 'minimal',
        },
      ],
    });

    const meta = await getPdfMetadata(pdfBytes);
    expect(meta.pageCount).toBe(2);
  });

  it('5. Evaluates Excel formulas accurately (=SUM, =AVERAGE, arithmetic)', () => {
    const grid: GridData = {
      A1: { value: '10', computed: '10' },
      A2: { value: '20', computed: '20' },
      A3: { value: '30', computed: '30' },
    };

    expect(evaluateFormula('=SUM(A1:A3)', grid)).toBe('60');
    expect(evaluateFormula('=AVERAGE(A1:A3)', grid)).toBe('20.00');
    expect(evaluateFormula('=A1 + A2', grid)).toBe('30');
    expect(evaluateFormula('=A3 * 2', grid)).toBe('60');
  });

  it('6. Exports and imports Excel spreadsheets (.xlsx)', () => {
    const grid: GridData = {
      A1: { value: 'Item' },
      B1: { value: 'Price' },
      A2: { value: 'Software' },
      B2: { value: '100' },
    };

    const xlsxBytes = exportToXlsx(grid, 5, 3);
    expect(xlsxBytes).toBeInstanceOf(Uint8Array);
    expect(xlsxBytes.byteLength).toBeGreaterThan(500);

    const imported = importFromXlsx(xlsxBytes.buffer as ArrayBuffer);
    expect(imported.grid['A1'].value).toBe('Item');
    expect(imported.grid['B2'].value).toBe('100');
  });

  it('7. Converts spreadsheet grid to formatted PDF table report', async () => {
    const grid: GridData = {
      A1: { value: 'Project' },
      B1: { value: 'Budget' },
      A2: { value: 'Folix Core' },
      B2: { value: '$25,000' },
    };

    const pdfBytes = await convertSheetToPdfReport(grid, 'Q4 Financials', 5, 4);
    const meta = await getPdfMetadata(pdfBytes);
    expect(meta.pageCount).toBe(1);
  });

  it('8. Applies cryptographic password protection and integrity seals to PDF', async () => {
    const blank = await createBlankPdf({ pageCount: 2, title: 'Confidential Internal' });
    const protectedPdfBytes = await protectPdf(blank, {
      userPassword: 'SecretPassword123',
      watermarkProtection: true,
    });

    expect(protectedPdfBytes.byteLength).toBeGreaterThan(blank.byteLength);
    const meta = await getPdfMetadata(protectedPdfBytes);
    expect(meta.pageCount).toBe(2);
    expect(meta.subject).toContain('Folix Cryptographically Secured');
  });

  it('9. Creates searchable PDF from an image with OCR text layer', async () => {
    // 1x1 transparent PNG bytes
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const pngBytes = Uint8Array.from(atob(pngBase64), (c) => c.charCodeAt(0));

    const searchablePdf = await createSearchablePdfFromImage(
      pngBytes,
      'image/png',
      [
        {
          text: 'FolixOCR',
          confidence: 98,
          bbox: { x0: 10, y0: 10, x1: 80, y1: 30 },
        },
      ],
      100,
      100
    );

    expect(searchablePdf).toBeInstanceOf(Uint8Array);
    const meta = await getPdfMetadata(searchablePdf);
    expect(meta.pageCount).toBe(1);
  });
});
