import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import { getPdfjs } from '../pdf/pdfjs-loader';
import { sanitizeTextForPdf } from '../pdf/core';

export interface WordDocumentData {
  title?: string;
  author?: string;
  content: string; // HTML or markdown-like rich text
  pageSize?: 'A4' | 'Letter';
  includeTitleHeader?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Creates a standard Microsoft Word (.docx) file from rich document text.
 * Generates valid OpenXML Word packaging without injecting synthetic titles.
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
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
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

  // 3. word/_rels/document.xml.rels
  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  // 4. word/styles.xml
  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:color w:val="1F2937"/>
        <w:lang w:val="en-US"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`
  );

  // Strip HTML tags to extract paragraphs while preserving clean structure
  const tempDiv = typeof document !== 'undefined' ? document.createElement('div') : null;
  let rawText = docData.content;
  if (tempDiv) {
    tempDiv.innerHTML = docData.content;
    rawText = tempDiv.innerText || tempDiv.textContent || '';
  }

  const lines = rawText.split('\n').filter((l) => l.trim() !== '');

  // Convert lines into Word paragraphs
  const paragraphsXml = lines
    .map((line) => {
      const isHeading1 = line.startsWith('# ');
      const isHeading2 = line.startsWith('## ');
      const isBullet = /^([•–\-\*\u2022\u2013\u2014]|\d+\.)\s*/.test(line);

      const cleanLine = line
        .replace(/^#{1,3}\s*/, '')
        .replace(/^([•–\-\*\u2022\u2013\u2014]|\d+\.)\s*/, '');
      const xmlEscaped = escapeXml(cleanLine);

      if (isHeading1) {
        return `<w:p>
          <w:pPr>
            <w:spacing w:before="160" w:after="60"/>
            <w:pBdr>
              <w:bottom w:val="single" w:sz="6" w:space="1" w:color="333333"/>
            </w:pBdr>
          </w:pPr>
          <w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="111827"/></w:rPr><w:t>${xmlEscaped}</w:t></w:r>
        </w:p>`;
      }

      if (isHeading2) {
        return `<w:p>
          <w:pPr><w:spacing w:before="120" w:after="40"/></w:pPr>
          <w:r><w:rPr><w:b/><w:sz w:val="26"/><w:color w:val="1F2937"/></w:rPr><w:t>${xmlEscaped}</w:t></w:r>
        </w:p>`;
      }

      if (isBullet) {
        return `<w:p>
          <w:pPr>
            <w:ind w:left="360" w:hanging="240"/>
            <w:spacing w:before="24" w:after="36" w:line="240" w:lineRule="auto"/>
          </w:pPr>
          <w:r><w:rPr><w:sz w:val="22"/><w:color w:val="1F2937"/></w:rPr><w:t>•</w:t></w:r>
          <w:r><w:tab/></w:r>
          <w:r><w:rPr><w:sz w:val="22"/><w:color w:val="374151"/></w:rPr><w:t xml:space="preserve">${xmlEscaped}</w:t></w:r>
        </w:p>`;
      }

      return `<w:p>
        <w:pPr><w:spacing w:before="20" w:after="30" w:line="240" w:lineRule="auto"/></w:pPr>
        <w:r><w:rPr><w:sz w:val="22"/><w:color w:val="374151"/></w:rPr><w:t xml:space="preserve">${xmlEscaped}</w:t></w:r>
      </w:p>`;
    })
    .join('');

  const titleXml =
    docData.title && docData.includeTitleHeader !== false
      ? `<w:p>
        <w:pPr><w:jc w:val="center"/><w:spacing w:before="60" w:after="80"/></w:pPr>
        <w:r><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="111827"/></w:rPr><w:t>${escapeXml(docData.title)}</w:t></w:r>
      </w:p>`
      : '';

  // 5. word/document.xml
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${titleXml}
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
 * Converts a PDF document into a high-fidelity Microsoft Word (.docx) file.
 * Preserves exact text layout, section headings with dividers, right-aligned dates/roles,
 * bullet lists with hanging indents, and multi-page integrity without adding synthetic titles.
 */
export async function convertPdfToDocx(pdfBytes: Uint8Array): Promise<Uint8Array> {
  const pdfjs = await getPdfjs();
  if (!pdfjs) throw new Error('PDF.js is required for PDF to Word conversion');

  const dataCopy = new Uint8Array(
    pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength
    )
  );

  const loadingTask = pdfjs.getDocument({
    data: dataCopy,
    cMapUrl: '/cmaps/',
    cMapPacked: true,
  });

  const pdfDoc = await loadingTask.promise;

  let bodyXml = '';

  try {
    const pageCount = pdfDoc.numPages;

    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();

      interface TextItemObj {
        str: string;
        x: number;
        y: number;
        width: number;
        fontSize: number;
        fontName: string;
        isBold: boolean;
      }

      const rawItems: TextItemObj[] = [];
      for (const item of textContent.items) {
        if ('str' in item && typeof (item as any).str === 'string') {
          const str = (item as any).str;
          if (str.trim().length === 0) continue;
          const transform = (item as any).transform || [1, 0, 0, 1, 0, 0];
          const x = transform[4];
          const y = transform[5];
          const fontSize = Math.abs(transform[0] || (item as any).height || 10);
          const fontName = ((item as any).fontName || '').toLowerCase();
          const isBold =
            fontName.includes('bold') ||
            fontName.includes('black') ||
            fontName.includes('heavy') ||
            fontName.includes('b');

          rawItems.push({
            str,
            x,
            y,
            width: (item as any).width || 0,
            fontSize,
            fontName,
            isBold,
          });
        }
      }

      if (rawItems.length === 0) {
        if (pageNum < pageCount) {
          bodyXml += `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
        }
        continue;
      }

      // Sort items: Y descending (top of page first), then X ascending (left to right)
      rawItems.sort((a, b) => {
        const yDiff = b.y - a.y;
        if (Math.abs(yDiff) > 3) return yDiff;
        return a.x - b.x;
      });

      // Group into lines by Y coordinate tolerance
      interface LineGroup {
        y: number;
        fontSize: number;
        items: TextItemObj[];
      }

      const lines: LineGroup[] = [];
      for (const it of rawItems) {
        let placed = false;
        for (const line of lines) {
          const tol = Math.max(3, Math.min(line.fontSize, it.fontSize) * 0.4);
          if (Math.abs(line.y - it.y) <= tol) {
            line.items.push(it);
            line.fontSize = Math.max(line.fontSize, it.fontSize);
            placed = true;
            break;
          }
        }
        if (!placed) {
          lines.push({
            y: it.y,
            fontSize: it.fontSize,
            items: [it],
          });
        }
      }

      // Re-sort lines from top to bottom
      lines.sort((a, b) => b.y - a.y);

      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        line.items.sort((a, b) => a.x - b.x);

        // Check if line has a two-part split (e.g. left role/company and right date/location)
        let splitIdx = -1;
        for (let j = 0; j < line.items.length - 1; j++) {
          const curr = line.items[j];
          const next = line.items[j + 1];
          const gap = next.x - (curr.x + curr.width);
          if ((gap > 45 || next.x - curr.x > 80) && next.x > 300) {
            splitIdx = j + 1;
            break;
          }
        }

        if (splitIdx > 0) {
          const leftItems = line.items.slice(0, splitIdx);
          const rightItems = line.items.slice(splitIdx);

          const leftText = leftItems.map((i) => i.str).join(' ').trim();
          const rightText = rightItems.map((i) => i.str).join(' ').trim();
          const leftFontSize = Math.max(...leftItems.map((i) => i.fontSize));
          const rightFontSize = Math.max(...rightItems.map((i) => i.fontSize));
          const isLeftBold = leftItems.some((i) => i.isBold);
          const isRightBold = rightItems.some((i) => i.isBold);

          bodyXml += `<w:p>
            <w:pPr>
              <w:tabs><w:tab w:val="right" w:pos="9360"/></w:tabs>
              <w:spacing w:before="60" w:after="30" w:line="240" w:lineRule="auto"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                ${isLeftBold ? '<w:b/>' : ''}
                <w:sz w:val="${Math.round(leftFontSize * 2)}"/>
                <w:color w:val="111827"/>
              </w:rPr>
              <w:t xml:space="preserve">${escapeXml(leftText)}</w:t>
            </w:r>
            <w:r><w:tab/></w:r>
            <w:r>
              <w:rPr>
                ${isRightBold ? '<w:b/>' : ''}
                <w:sz w:val="${Math.round(rightFontSize * 2)}"/>
                <w:color w:val="4B5563"/>
              </w:rPr>
              <w:t xml:space="preserve">${escapeXml(rightText)}</w:t>
            </w:r>
          </w:p>`;
          continue;
        }

        // Single continuous line
        let fullLineText = '';
        for (let j = 0; j < line.items.length; j++) {
          const curr = line.items[j];
          if (j === 0) {
            fullLineText = curr.str;
          } else {
            const prev = line.items[j - 1];
            const gap = curr.x - (prev.x + prev.width);
            fullLineText += (gap > 1.5 ? ' ' : '') + curr.str;
          }
        }
        const trimmed = fullLineText.trim();
        if (!trimmed) continue;

        const isBold = line.items.some((i) => i.isBold);
        const fontSize = line.fontSize;

        // 1. Main Document Header (Name / Title)
        if (fontSize >= 15) {
          bodyXml += `<w:p>
            <w:pPr>
              <w:spacing w:before="80" w:after="40" w:line="260" w:lineRule="auto"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:b/>
                <w:sz w:val="${Math.round(fontSize * 2)}"/>
                <w:color w:val="111827"/>
              </w:rPr>
              <w:t xml:space="preserve">${escapeXml(trimmed)}</w:t>
            </w:r>
          </w:p>`;
          continue;
        }

        // 2. Section Heading with clean bottom underline rule
        const isAllCaps = /^[A-Z0-9\s&|—–\-/]{4,}$/.test(trimmed) && trimmed.length < 50;
        const sectionKeywords = [
          'SUMMARY', 'EXPERIENCE', 'SKILLS', 'EDUCATION', 'CERTIFICATIONS',
          'PROJECTS', 'EMPLOYMENT', 'AWARDS', 'PUBLICATIONS', 'LANGUAGES',
          'PROFILE', 'ABOUT', 'CONTACT', 'REFERENCES'
        ];
        const matchesKeyword = sectionKeywords.some((kw) => trimmed.toUpperCase().includes(kw));
        const isSectionHeader =
          (isAllCaps && trimmed.length < 45) ||
          (matchesKeyword && trimmed.length < 40 && (fontSize >= 10.5 || isBold));

        if (isSectionHeader) {
          bodyXml += `<w:p>
            <w:pPr>
              <w:spacing w:before="160" w:after="70"/>
              <w:pBdr>
                <w:bottom w:val="single" w:sz="6" w:space="1" w:color="333333"/>
              </w:pBdr>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:b/>
                <w:sz w:val="${Math.max(22, Math.round(fontSize * 2))}"/>
                <w:color w:val="111827"/>
              </w:rPr>
              <w:t xml:space="preserve">${escapeXml(trimmed)}</w:t>
            </w:r>
          </w:p>`;
          continue;
        }

        // 3. Bullet Point with true hanging indent
        const isBullet = /^([•–\-\*\u2022\u2013\u2014]|\d+\.)\s*/.test(trimmed);
        if (isBullet) {
          const bulletContent = trimmed.replace(/^([•–\-\*\u2022\u2013\u2014]|\d+\.)\s*/, '');
          bodyXml += `<w:p>
            <w:pPr>
              <w:ind w:left="360" w:hanging="240"/>
              <w:spacing w:before="24" w:after="36" w:line="240" w:lineRule="auto"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:sz w:val="${Math.round(fontSize * 2)}"/>
                <w:color w:val="1F2937"/>
              </w:rPr>
              <w:t>•</w:t>
            </w:r>
            <w:r><w:tab/></w:r>
            <w:r>
              <w:rPr>
                <w:sz w:val="${Math.round(fontSize * 2)}"/>
                <w:color w:val="1F2937"/>
              </w:rPr>
              <w:t xml:space="preserve">${escapeXml(bulletContent)}</w:t>
            </w:r>
          </w:p>`;
          continue;
        }

        // 4. Subheadings / Roles / Organizations
        if (isBold && trimmed.length < 85) {
          bodyXml += `<w:p>
            <w:pPr>
              <w:spacing w:before="50" w:after="25" w:line="240" w:lineRule="auto"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:b/>
                <w:sz w:val="${Math.round(fontSize * 2)}"/>
                <w:color w:val="111827"/>
              </w:rPr>
              <w:t xml:space="preserve">${escapeXml(trimmed)}</w:t>
            </w:r>
          </w:p>`;
          continue;
        }

        // 5. Regular Body Paragraph
        bodyXml += `<w:p>
          <w:pPr>
            <w:spacing w:before="20" w:after="25" w:line="240" w:lineRule="auto"/>
          </w:pPr>
          <w:r>
            <w:rPr>
              <w:sz w:val="${Math.round(fontSize * 2)}"/>
              <w:color w:val="374151"/>
            </w:rPr>
            <w:t xml:space="preserve">${escapeXml(trimmed)}</w:t>
          </w:r>
        </w:p>`;
      }

      // Add page break if there are subsequent pages
      if (pageNum < pageCount) {
        bodyXml += `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
      }
    }
  } finally {
    try {
      await pdfDoc.destroy();
    } catch (_) {}
  }

  const zip = new JSZip();

  // 1. [Content_Types].xml
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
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

  // 3. word/_rels/document.xml.rels
  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  // 4. word/styles.xml
  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:color w:val="1F2937"/>
        <w:lang w:val="en-US"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`
  );

  // 5. word/document.xml
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyXml}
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

  // Title (only if explicit flag includeTitleHeader is set)
  if (docData.includeTitleHeader && docData.title) {
    const cleanTitle = sanitizeTextForPdf(docData.title, fontBold);
    currentPage.drawText(cleanTitle, {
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

    const rawClean = trimmed.replace(/^#{1,2}\s*/, '').replace(/^[-*]\s*/, '');
    const fontSize = isH1 ? 16 : isH2 ? 14 : 11;
    const font = isH1 || isH2 ? fontBold : fontRegular;
    const clean = sanitizeTextForPdf(rawClean, font);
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
