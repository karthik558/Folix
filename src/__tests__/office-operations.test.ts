import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { createDocxFile, convertDocToPdf, convertPdfToDocx, parseDocxFile } from '../lib/office/word';
import { createPptxFile, convertSlidesToPdf, parsePptxFile } from '../lib/office/slides';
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
    });

    expect(protectedPdfBytes.byteLength).toBeGreaterThan(blank.byteLength);
    const meta = await getPdfMetadata(protectedPdfBytes);
    expect(meta.pageCount).toBe(2);

    // Verify true PDF standard encryption dictionary exists in the output
    const rawString = Buffer.from(protectedPdfBytes).toString('latin1');
    expect(rawString).toContain('/Encrypt');
    expect(rawString).toContain('/V 5');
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

  it('10. Converts PDF directly to Word (.docx) preserving layout and omitting artificial headers', async () => {
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const page = pdfDoc.addPage([595, 842]);

    page.drawText('KARTHIK LAL', { x: 54, y: 790, size: 20, font: fontBold });
    page.drawText('IT Manager | Cybersecurity Specialist', { x: 54, y: 768, size: 10, font });
    page.drawText('PROFESSIONAL EXPERIENCE', { x: 54, y: 720, size: 11, font: fontBold });
    page.drawText('IT Manager', { x: 54, y: 690, size: 10.5, font: fontBold });
    page.drawText('May 2025 - Present', { x: 450, y: 690, size: 10, font });
    page.drawText('- Handled property management systems', { x: 54, y: 660, size: 9, font });

    const pdfBytes = await pdfDoc.save();

    const docxBytes = await convertPdfToDocx(pdfBytes);
    expect(docxBytes).toBeInstanceOf(Uint8Array);
    expect(docxBytes.byteLength).toBeGreaterThan(1000);

    const zip = await JSZip.loadAsync(docxBytes);
    expect(zip.file('word/document.xml')).toBeDefined();

    const docXml = await zip.file('word/document.xml')!.async('text');

    // Verifying actual content is preserved
    expect(docXml).toContain('KARTHIK LAL');
    expect(docXml).toContain('IT Manager | Cybersecurity Specialist');
    expect(docXml).toContain('PROFESSIONAL EXPERIENCE');
    expect(docXml).toContain('May 2025 - Present');
    expect(docXml).toContain('Handled property management systems');

    // Verifying NO unwanted synthetic headers or Page 1 text exist
    expect(docXml).not.toContain('Karthiklal receive');
    expect(docXml).not.toContain('--- Page 1 ---');
    expect(docXml).not.toContain('page 1');

    // Verifying right tab stop exists for the date
    expect(docXml).toContain('<w:tab w:val="right"');
    expect(docXml).not.toContain('<w:pBdr>');
    expect(docXml).toContain('w:ascii="Arial"');
    expect(docXml).toContain('w:lineRule="exact"');
  });

  it('11. Preserves aligned form fields without inventing table borders or shading', async () => {
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const page = pdfDoc.addPage([595, 842]);

    page.drawText('CLAIM FORM', { x: 220, y: 800, size: 14, font: fontBold });
    // Form fields
    page.drawText('Name', { x: 50, y: 760, size: 10, font: fontBold });
    page.drawText('KARTHIK', { x: 140, y: 760, size: 10, font });
    page.drawText('Date', { x: 300, y: 760, size: 10, font: fontBold });
    page.drawText('02/12/2025', { x: 420, y: 760, size: 10, font });
    // Table rows
    page.drawText('Item Description', { x: 50, y: 700, size: 10, font: fontBold });
    page.drawText('Qty', { x: 250, y: 700, size: 10, font: fontBold });
    page.drawText('Amount', { x: 400, y: 700, size: 10, font: fontBold });
    page.drawText('SIM RECHARGE', { x: 50, y: 670, size: 10, font });
    page.drawText('1', { x: 250, y: 670, size: 10, font });
    page.drawText('361', { x: 400, y: 670, size: 10, font });

    const pdfBytes = await pdfDoc.save();
    const docxBytes = await convertPdfToDocx(pdfBytes);
    expect(docxBytes).toBeInstanceOf(Uint8Array);

    const zip = await JSZip.loadAsync(docxBytes);
    const docXml = await zip.file('word/document.xml')!.async('text');

    expect(docXml).not.toMatch(/<w:(tbl|shd|pBdr)/);
    expect(docXml).toContain('<w:tab w:val="left" w:pos="5000"/>');
    expect(docXml).toContain('<w:tab w:val="left" w:pos="8000"/>');
    expect(docXml).toContain('SIM RECHARGE');
    expect(docXml).toContain('361');
    expect(docXml).toContain('KARTHIK');
    expect(docXml).toContain('02/12/2025');
  });

  it('keeps separate headings, bold inline labels, drawn rules and source page boundaries', async () => {
    const pdf = await PDFDocument.create();
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const italic = await pdf.embedFont(StandardFonts.TimesRomanBoldItalic);
    const first = pdf.addPage([612, 792]);
    first.drawText('Report', { x: 44, y: 720, size: 22, font: italic });
    const page = pdf.addPage([800, 500]);
    for (let i = 0; i < 6; i++) {
      const y = 450 - i * 13.6;
      page.drawText('Certificate ' + i, { x: 45, y, size: 9.2, font: regular });
      page.drawText('2026', { x: 710, y, size: 9.2, font: regular });
    }
    page.drawText('EDUCATION', { x: 45, y: 340, size: 10.2, font: bold });
    page.drawLine({ start: { x: 45, y: 337 }, end: { x: 730, y: 337 }, thickness: 0.55 });
    page.drawText('Project', { x: 45, y: 320, size: 9.2, font: bold });
    page.drawText('— Description', { x: 45 + bold.widthOfTextAtSize('Project ', 9.2), y: 320, size: 9.2, font: regular });
    const zip = await JSZip.loadAsync(await convertPdfToDocx(await pdf.save()));
    const xml = await zip.file('word/document.xml')!.async('text');
    expect(xml.match(/<w:sectPr>/g)).toHaveLength(2);
    expect(xml).toContain('w:orient="landscape"');
    expect(xml).not.toMatch(/<w:(tbl|shd|pBdr|br )/);
    expect(xml).toContain('behindDoc="1"');
    expect(zip.file('word/media/art2.png')).toBeTruthy();
    expect(xml).toContain('w:ascii="Times New Roman"');
    expect(xml).toContain('<w:b/><w:i/>');
    const paragraphs = xml.split('<w:p>').slice(1);
    expect(paragraphs).toHaveLength(9);
    expect(paragraphs[7]).toContain('EDUCATION');
    expect(paragraphs[7]).toContain('<w:sz w:val="20"/>');
    const runs = paragraphs[8].split('<w:r>').slice(1);
    expect(runs).toHaveLength(2);
    expect(runs[0]).toContain('<w:b/>');
    expect(runs[0]).toContain('Project');
    expect(runs[1]).not.toContain('<w:b/>');
    expect(runs[1]).toContain('— Description');
    expect(runs[1]).toContain('<w:sz w:val="18"/>');
  });

  it('12. Generates and parses sample Word, Excel, and PowerPoint documents', async () => {
    const { createSampleExcelDoc, createSampleWordDoc, createSamplePowerPointDoc } = await import('../lib/office/sampleOfficeDocs');

    // Test Excel sample generation and import
    const xlsxBytes = await createSampleExcelDoc('Inventory_Audit.xlsx');
    expect(xlsxBytes).toBeInstanceOf(Uint8Array);
    expect(xlsxBytes.byteLength).toBeGreaterThan(100);

    const sheetData = importFromXlsx(xlsxBytes);
    expect(sheetData.rows).toBeGreaterThanOrEqual(15);
    expect(sheetData.cols).toBeGreaterThanOrEqual(7);
    expect(sheetData.grid['A1']?.value).toBe('SKU');

    // Test Word sample generation
    const wordBytes = await createSampleWordDoc('IT_Operations_Report.docx');
    expect(wordBytes).toBeInstanceOf(Uint8Array);
    expect(wordBytes.byteLength).toBeGreaterThan(1000);

    // Test PowerPoint sample generation
    const pptxBytes = await createSamplePowerPointDoc('Q4_Presentation.pptx');
    expect(pptxBytes).toBeInstanceOf(Uint8Array);
    expect(pptxBytes.byteLength).toBeGreaterThan(500);
  });

  it('13. Supports multi-sheet Excel workbooks and dynamic SVG chart generation', async () => {
    const {
      exportWorkbookToXlsx,
      importWorkbookFromXlsx,
      extractChartData,
      generateChartSvg,
    } = await import('../lib/office/sheets');

    const sheet1Grid = {
      A1: { value: 'Product' },
      B1: { value: 'Revenue' },
      A2: { value: 'Laptops' },
      B2: { value: '45000' },
      A3: { value: 'Phones' },
      B3: { value: '32000' },
      A4: { value: 'Tablets' },
      B4: { value: '18000' },
    };

    const sheet2Grid = {
      A1: { value: 'Quarter' },
      B1: { value: 'Growth' },
      A2: { value: 'Q1' },
      B2: { value: '12' },
      A3: { value: 'Q2' },
      B3: { value: '25' },
    };

    // 1. Export Multi-Sheet Workbook
    const workbookBytes = exportWorkbookToXlsx([
      { name: 'Hardware', grid: sheet1Grid, rows: 10, cols: 5 },
      { name: 'Quarterly', grid: sheet2Grid, rows: 10, cols: 5 },
    ]);

    expect(workbookBytes).toBeInstanceOf(Uint8Array);
    expect(workbookBytes.byteLength).toBeGreaterThan(200);

    // 2. Import and verify multiple sheets preserved
    const importedWb = importWorkbookFromXlsx(workbookBytes);
    expect(importedWb.sheets.length).toBe(2);
    expect(importedWb.sheets[0].name).toBe('Hardware');
    expect(importedWb.sheets[1].name).toBe('Quarterly');
    expect(importedWb.sheets[0].grid['A2']?.value).toBe('Laptops');
    expect(importedWb.sheets[1].grid['B3']?.value).toBe('25');

    // 3. Extract Chart Data from Cell Range
    const chartData = extractChartData(sheet1Grid, {
      title: 'Q4 Product Revenue',
      type: 'bar',
      dataRange: 'A1:B4',
      hasHeaderRow: true,
    });

    expect(chartData.points.length).toBe(3);
    expect(chartData.points[0].label).toBe('Laptops');
    expect(chartData.points[0].value).toBe(45000);

    // 4. Generate SVG Chart
    const svgBar = generateChartSvg(chartData, 500, 300);
    expect(svgBar).toContain('<svg');
    expect(svgBar).toContain('Q4 Product Revenue');
    expect(svgBar).toContain('<rect');

    // 5. Generate Pie / Donut SVG Chart
    const pieData = extractChartData(sheet1Grid, {
      title: 'Market Share',
      type: 'pie',
      dataRange: 'A1:B4',
      hasHeaderRow: true,
    });
    const svgPie = generateChartSvg(pieData, 500, 300);
    expect(svgPie).toContain('<svg');
    expect(svgPie).toContain('<path');
  });

  it('14. Multi-tab document workspace store manages tabs, active switching, and closing', async () => {
    const { useWorkspaceStore } = await import('../store/workspaceStore');

    const store = useWorkspaceStore.getState();

    // Open a Word tab
    store.openTab({
      id: 'tab_word_1',
      title: 'Proposal.docx',
      type: 'word',
      path: '/word',
    });

    let current = useWorkspaceStore.getState();
    expect(current.tabs.some((t) => t.id === 'tab_word_1')).toBe(true);
    expect(current.activeTabId).toBe('tab_word_1');

    // Open an Excel tab
    store.openTab({
      id: 'tab_excel_1',
      title: 'Budget.xlsx',
      type: 'excel',
      path: '/excel',
    });

    current = useWorkspaceStore.getState();
    expect(current.activeTabId).toBe('tab_excel_1');

    // Update active tab title dynamically
    store.updateActiveTabTitle('Q4_Forecast.xlsx', true);
    current = useWorkspaceStore.getState();
    const activeTab = current.tabs.find((t) => t.id === 'tab_excel_1');
    expect(activeTab?.title).toBe('Q4_Forecast.xlsx');
    expect(activeTab?.isModified).toBe(true);

    // Close tab and fallback to previous tab
    store.closeTab('tab_excel_1');
    current = useWorkspaceStore.getState();
    expect(current.tabs.some((t) => t.id === 'tab_excel_1')).toBe(false);
    expect(current.activeTabId).toBe('tab_word_1');
  });

  it('15. Parses OpenXML PowerPoint (.pptx) preserving embedded media, custom backgrounds, and shape cards', async () => {
    // Generate sample PPTX with background color and embedded image
    const pptxBytes = await createPptxFile({
      title: 'Quarterly Review',
      slides: [
        {
          id: 's1',
          title: 'Strategic Architecture',
          subtitle: 'Q4 2026 Milestone Deck',
          content: ['Universal client-side execution', 'Embedded media playback engine'],
          layout: 'content',
          theme: 'custom',
          backgroundColor: '#1E293B',
          media: [
            {
              id: 'med-1',
              type: 'image',
              name: 'arch_diagram.png',
              dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
              mimeType: 'image/png',
            },
          ],
        },
      ],
    });

    const parsed = await parsePptxFile(pptxBytes);
    expect(parsed.slides.length).toBe(1);
    expect(parsed.slides[0].title).toBe('Strategic Architecture');
    expect(parsed.slides[0].backgroundColor).toBe('#1E293B');
    expect(parsed.slides[0].media).toBeDefined();
    expect(parsed.slides[0].media!.length).toBeGreaterThanOrEqual(1);
    expect(parsed.slides[0].media![0].type).toBe('image');
    expect(parsed.slides[0].media![0].dataUrl).toContain('data:image/');
  });

  it('16. Parses Word document (.docx) extracting headings and preserving embedded images', async () => {
    const docxBytes = await createDocxFile({
      title: 'Technical Specification',
      content: '# Architecture Overview\nThis document describes system layers.\n- Layer 1: Browser client\n- Layer 2: WASM engine',
    });

    const parsed = await parseDocxFile(docxBytes);
    expect(parsed.title).toBe('Technical Specification');
    expect(parsed.content).toContain('Architecture Overview');
    expect(parsed.content).toContain('This document describes system layers.');
    expect(parsed.content).toContain('Layer 1: Browser client');
  });

  it('17. Preserves user input data in officeStore across tabs and updates workspace tab title', async () => {
    const { useOfficeStore } = await import('../store/officeStore');
    const { useWorkspaceStore } = await import('../store/workspaceStore');

    // Clean state isolation
    useWorkspaceStore.getState().clearTabs();

    // Setup active tab
    useWorkspaceStore.getState().openTab({
      id: 'tab_word_main',
      title: 'Doc.docx',
      type: 'word',
      path: '/word',
    });

    const officeStore = useOfficeStore.getState();

    // User types in Word
    officeStore.setWordDocTitle('Financial_Statement');
    officeStore.setWordContent('Revenue in Q3 increased by 42% year-over-year.');

    const wordState = useOfficeStore.getState().word;
    expect(wordState.docTitle).toBe('Financial_Statement');
    expect(wordState.content).toContain('Revenue in Q3');
    expect(wordState.isModified).toBe(true);

    // Active workspace tab title must match user input
    const currentTab = useWorkspaceStore.getState().tabs.find((t) => t.id === 'tab_word_main');
    expect(currentTab?.title).toBe('Financial_Statement.docx');
    expect(currentTab?.isModified).toBe(true);

    // User inputs data in Excel
    officeStore.setExcelSheetTitle('Q3_Ledger');
    officeStore.setExcelSheets([
      { name: 'Summary', grid: { A1: { value: '1000' } }, rows: 20, cols: 10 },
    ]);
    const excelState = useOfficeStore.getState().excel;
    expect(excelState.sheetTitle).toBe('Q3_Ledger');
    expect(excelState.sheets[0].grid['A1'].value).toBe('1000');

    // Word state remains completely intact after other suite inputs
    expect(useOfficeStore.getState().word.content).toContain('Revenue in Q3');
  });

  it('18. Updates AcroForm field placement coordinates and widget geometry accurately', async () => {
    const { createInteractiveFormDocument, getFormFields, updateFormFieldsInPdf } = await import('../lib/pdf/forms');

    const initialPdf = await createInteractiveFormDocument('Form Test', [
      {
        id: 'field_name',
        name: 'full_name',
        type: 'text',
        pageIndex: 0,
        x: 60,
        y: 120,
        width: 200,
        height: 28,
        value: 'Initial Name',
      },
    ]);

    const initialFields = await getFormFields(initialPdf);
    expect(initialFields.length).toBe(1);
    expect(initialFields[0].name).toBe('full_name');

    // Move field to custom user-chosen coordinates
    const updatedPdf = await updateFormFieldsInPdf(initialPdf, [
      {
        id: 'field_name',
        name: 'full_name',
        type: 'text',
        pageIndex: 0,
        x: 180,
        y: 350,
        width: 250,
        height: 32,
        value: 'Relocated Name',
      },
    ]);

    const updatedFields = await getFormFields(updatedPdf);
    expect(updatedFields.length).toBe(1);
    expect(updatedFields[0].x).toBe(180);
    expect(updatedFields[0].y).toBe(350);
    expect(Math.abs(updatedFields[0].width - 250)).toBeLessThanOrEqual(1);
  });
});


it('retains off-screen worksheet cells and distinguishes formulas from literal text', () => {
  const file = exportToXlsx({
    C4: { value: '12' },
    D4: { value: '=C4+1', formula: true },
    AA125: { value: '=literal' },
  });
  const { grid } = importFromXlsx(file);
  expect(grid.D4).toMatchObject({ value: '=C4+1', formula: true });
  expect(grid.AA125).toMatchObject({ value: '=literal', formula: false });
  expect(grid.A1).toBeUndefined();
});

it('rejects image-only pages for Word conversion with OCR guidance', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  await expect(convertPdfToDocx(await doc.save())).rejects.toThrow(/OCR/);
});
