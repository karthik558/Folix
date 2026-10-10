import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';

export interface WordDocumentData {
  title: string;
  author?: string;
  content: string; // HTML or markdown-like rich text
  pageSize?: 'A4' | 'Letter';
}

/**
 * Creates a standard Microsoft Word (.docx) file from rich document text.
 * Generates valid OpenXML Wordpackaging.
 */
export async function createDocxFile(
  docData: WordDocumentData
): Promise<Uint8Array> {
  const zip = new JSZip();

  // 1. [Content_Types].xml
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );

  // 2. _rels/.rels
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  // Strip HTML tags to extract paragraphs while preserving clean structure
  const tempDiv = typeof document !== 'undefined' ? document.createElement('div') : null;
  let rawText = docData.content;
  if (tempDiv) {
    tempDiv.innerHTML = docData.content;
    // Replace br and p with newlines
    rawText = tempDiv.innerText || tempDiv.textContent || '';
  }

  const lines = rawText.split('\n').filter((l) => l.trim() !== '');

  // Convert lines into Word paragraphs
  const paragraphsXml = lines
    .map((line) => {
      const isHeading = line.startsWith('# ') || line.startsWith('## ') || line.startsWith('### ');
      const cleanLine = line.replace(/^#{1,3}\s*/, '');
      const xmlEscaped = cleanLine
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      if (isHeading) {
        return `<w:p>
          <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
          <w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="1F2937"/></w:rPr><w:t>${xmlEscaped}</w:t></w:r>
        </w:p>`;
      }

      return `<w:p>
        <w:r><w:rPr><w:sz w:val="24"/><w:color w:val="374151"/></w:rPr><w:t xml:space="preserve">${xmlEscaped}</w:t></w:r>
      </w:p>`;
    })
    .join('');

  // 3. word/document.xml
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r><w:rPr><w:b/><w:sz w:val="40"/><w:color w:val="EA580C"/></w:rPr><w:t>${(docData.title || 'Untitled Document').replace(/&/g, '&amp;')}</w:t></w:r>
    </w:p>
    ${paragraphsXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  return await zip.generateAsync({ type: 'uint8array' });
}

/**
 * Converts rich document text into a clean letter-formatted PDF with exact typography and page margins.
 * Eliminates character overlap and wrapping errors.
 */
export async function convertDocToPdf(
  docData: WordDocumentData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4 standard
  const pageHeight = 841.89;
  const margin = 54;
  const contentWidth = pageWidth - margin * 2;

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let currentY = pageHeight - margin;

  // Title
  if (docData.title) {
    currentPage.drawText(docData.title, {
      x: margin,
      y: currentY - 24,
      size: 22,
      font: fontBold,
      color: rgb(0.12, 0.12, 0.14),
    });
    currentY -= 48;
  }

  // Parse lines
  const tempDiv = typeof document !== 'undefined' ? document.createElement('div') : null;
  let text = docData.content;
  if (tempDiv) {
    tempDiv.innerHTML = docData.content;
    text = tempDiv.innerText || tempDiv.textContent || '';
  }

  const paragraphs = text.split('\n');

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      currentY -= 12;
      continue;
    }

    const isH1 = trimmed.startsWith('# ');
    const isH2 = trimmed.startsWith('## ');
    const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('* ');

    const clean = trimmed.replace(/^#{1,2}\s*/, '').replace(/^[-*]\s*/, '');
    const fontSize = isH1 ? 16 : isH2 ? 14 : 11;
    const font = isH1 || isH2 ? fontBold : fontRegular;
    const lineHeight = fontSize * 1.4;

    // Word wrap into contentWidth
    const words = clean.split(' ');
    let currentLine = '';

    for (const w of words) {
      const testLine = currentLine ? `${currentLine} ${w}` : w;
      const textWidth = font.widthOfTextAtSize(testLine, fontSize);

      if (textWidth > contentWidth - (isBullet ? 15 : 0)) {
        // Draw line
        if (currentY - lineHeight < margin) {
          currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
          currentY = pageHeight - margin;
        }

        currentPage.drawText(isBullet && !currentLine ? `• ${currentLine}` : currentLine, {
          x: margin + (isBullet ? 12 : 0),
          y: currentY - fontSize,
          size: fontSize,
          font,
          color: isH1 || isH2 ? rgb(0.1, 0.1, 0.15) : rgb(0.2, 0.2, 0.22),
        });

        currentY -= lineHeight;
        currentLine = w;
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine) {
      if (currentY - lineHeight < margin) {
        currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
        currentY = pageHeight - margin;
      }

      currentPage.drawText(isBullet ? `• ${currentLine}` : currentLine, {
        x: margin + (isBullet ? 12 : 0),
        y: currentY - fontSize,
        size: fontSize,
        font,
        color: isH1 || isH2 ? rgb(0.1, 0.1, 0.15) : rgb(0.2, 0.2, 0.22),
      });

      currentY -= lineHeight + 6;
    }
  }

  return await pdfDoc.save();
}
