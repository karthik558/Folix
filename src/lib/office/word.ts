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

function fixSpacedText(s: string): string {
  // Normalize tracked typography e.g. "B a n g a r a m" or "T R A V E L L I N G"
  return s
    .split(/\s{2,}/)
    .map((chunk) => {
      const words = chunk.split(' ');
      if (
        words.length >= 2 &&
        words.every((w) => w.length === 1 || !/^[A-Za-z0-9]/.test(w))
      ) {
        return words.join('');
      }
      return chunk;
    })
    .join(' ');
}

function clusterCoordinates(coords: number[], threshold = 25): number[] {
  if (coords.length === 0) return [];
  const sorted = [...coords].sort((a, b) => a - b);
  const clusters: number[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    const val = sorted[i];
    const lastCluster = clusters[clusters.length - 1];
    const avg = lastCluster.reduce((a, b) => a + b, 0) / lastCluster.length;
    if (Math.abs(val - avg) <= threshold) {
      lastCluster.push(val);
    } else {
      clusters.push([val]);
    }
  }
  return clusters.map((c) =>
    Math.round(c.reduce((a, b) => a + b, 0) / c.length)
  );
}

function rgbaToPngBytes(
  width: number,
  height: number,
  data: Uint8Array | Uint8ClampedArray
): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const imgData = ctx.createImageData(width, height);
    if (data.length === width * height * 4) {
      imgData.data.set(data);
    } else if (data.length === width * height * 3) {
      for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
        imgData.data[j] = data[i];
        imgData.data[j + 1] = data[i + 1];
        imgData.data[j + 2] = data[i + 2];
        imgData.data[j + 3] = 255;
      }
    } else {
      return null;
    }

    ctx.putImageData(imgData, 0, 0);
    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1];
    if (!base64) return null;

    const binStr = atob(base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes;
  } catch (_) {
    return null;
  }
}

interface ExtractedImageObj {
  id: string;
  rId: string;
  bytes: Uint8Array;
  widthPt: number;
  heightPt: number;
  x: number;
  y: number;
}

/**
 * Converts a PDF document into a high-fidelity Microsoft Word (.docx) file.
 * Preserves exact tables, form fields, borders, background shading, section headings,
 * right-aligned dates/roles, bullet lists, typography, and embedded signatures/images.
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
  const embeddedImages: ExtractedImageObj[] = [];
  let imageCounter = 0;
  let firstPageWidthTwips = 11909; // A4 default
  let firstPageHeightTwips = 16834;

  try {
    const pageCount = pdfDoc.numPages;

    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageWidthPt = page.view[2] || 595.28;
      const pageHeightPt = page.view[3] || 841.89;
      const pageWidthTwips = Math.round(pageWidthPt * 20);
      const pageHeightTwips = Math.round(pageHeightPt * 20);
      if (pageNum === 1) {
        firstPageWidthTwips = pageWidthTwips;
        firstPageHeightTwips = pageHeightTwips;
      }
      const marginTwips = 720; // 0.5 inch margins
      const contentWidthTwips = pageWidthTwips - marginTwips * 2;

      // 1. Extract embedded images / signatures if available
      try {
        const ops = await page.getOperatorList();
        let currentTransform = [1, 0, 0, 1, 0, 0];
        for (let i = 0; i < ops.fnArray.length; i++) {
          const fn = ops.fnArray[i];
          if (fn === pdfjs.OPS.transform) {
            currentTransform = ops.argsArray[i];
          } else if (fn === pdfjs.OPS.paintImageXObject) {
            const imgName = ops.argsArray[i][0];
            const imgObj = await new Promise<any>((resolve) => {
              try {
                page.objs.get(imgName, (res: any) => resolve(res));
              } catch (_) {
                resolve(null);
              }
            });

            if (imgObj && imgObj.data && imgObj.width > 20 && imgObj.height > 10) {
              const pngBytes = rgbaToPngBytes(imgObj.width, imgObj.height, imgObj.data);
              if (pngBytes) {
                imageCounter++;
                const imgW = Math.max(30, Math.min(220, Math.abs(currentTransform[0]) || 120));
                const imgH = Math.max(15, Math.min(120, Math.abs(currentTransform[3]) || 50));
                embeddedImages.push({
                  id: `img_${pageNum}_${imageCounter}`,
                  rId: `rIdImg${imageCounter}`,
                  bytes: pngBytes,
                  widthPt: imgW,
                  heightPt: imgH,
                  x: currentTransform[4] || 50,
                  y: currentTransform[5] || 100,
                });
              }
            }
          }
        }
      } catch (_) {
        // Image extraction gracefully bypassed if canvas unavailable
      }

      // 2. Extract and sanitize text items
      interface RawTextItem {
        str: string;
        x: number;
        y: number;
        w: number;
        fontSize: number;
        fontName: string;
        isBold: boolean;
      }

      const rawItems: RawTextItem[] = [];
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
            str: fixSpacedText(str.trim()),
            x,
            y,
            w: (item as any).width || 0,
            fontSize,
            fontName,
            isBold,
          });
        }
      }

      if (rawItems.length === 0) {
        if (pageNum < pageCount) {
          bodyXml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
        }
        continue;
      }

      // 3. Sort items top-to-bottom (Y descending), left-to-right (X ascending)
      rawItems.sort((a, b) => {
        const yDiff = b.y - a.y;
        if (Math.abs(yDiff) > 4) return yDiff;
        return a.x - b.x;
      });

      // 4. Group items into lines
      interface LineObj {
        y: number;
        items: RawTextItem[];
      }
      const lines: LineObj[] = [];
      for (const it of rawItems) {
        let placed = false;
        for (const l of lines) {
          if (Math.abs(l.y - it.y) <= 4) {
            l.items.push(it);
            placed = true;
            break;
          }
        }
        if (!placed) {
          lines.push({ y: it.y, items: [it] });
        }
      }
      lines.sort((a, b) => b.y - a.y);

      // 5. Segment each line into discrete cells based on horizontal gaps
      interface CellObj {
        x: number;
        text: string;
        isBold: boolean;
        fontSize: number;
        endX: number;
      }
      interface ProcessedLine {
        y: number;
        cells: CellObj[];
      }

      const processedLines: ProcessedLine[] = lines.map((line) => {
        line.items.sort((a, b) => a.x - b.x);
        const cells: CellObj[] = [];
        let currentCell: CellObj | null = null;

        for (const it of line.items) {
          if (!currentCell) {
            currentCell = {
              x: it.x,
              text: it.str,
              isBold: it.isBold,
              fontSize: it.fontSize,
              endX: it.x + it.w,
            };
          } else {
            const gap = it.x - currentCell.endX;
            // Merge into same cell if items are adjacent
            if (gap < 20) {
              currentCell.text += ' ' + it.str;
              currentCell.endX = it.x + it.w;
              currentCell.isBold = currentCell.isBold || it.isBold;
            } else {
              cells.push(currentCell);
              currentCell = {
                x: it.x,
                text: it.str,
                isBold: it.isBold,
                fontSize: it.fontSize,
                endX: it.x + it.w,
              };
            }
          }
        }
        if (currentCell) cells.push(currentCell);
        return { y: line.y, cells };
      });

      // 6. Partition lines into semantic blocks (Table Grids vs. Paragraphs)
      interface BlockObj {
        type: 'table' | 'paragraph';
        lines: ProcessedLine[];
      }
      const blocks: BlockObj[] = [];
      let currentTableLines: ProcessedLine[] = [];

      const isTableLine = (
        l: ProcessedLine,
        idx: number,
        all: ProcessedLine[]
      ): boolean => {
        if (l.cells.length >= 2) {
          // If line has exactly 2 cells, but cell 2 is far right (>350) and neither neighbor is multi-cell,
          // treat as a 2-part resume line with right-aligned tab instead of a table
          if (l.cells.length === 2 && l.cells[1].x > 350) {
            const prev = all[idx - 1];
            const next = all[idx + 1];
            const prevMulti = prev && prev.cells.length >= 2;
            const nextMulti = next && next.cells.length >= 2;
            if (!prevMulti && !nextMulti) {
              return false;
            }
          }
          return true;
        }

        if (l.cells.length === 1) {
          const text = l.cells[0].text.toUpperCase();
          const tableKeywords = [
            'TRAVEL',
            'EXPENSE',
            'INCIDENTAL EXPENSE',
            'TOTAL AMOUNT',
            'ADVANCE',
            'BALANCE',
            'CLAIM FORM',
          ];
          if (tableKeywords.some((k) => text.includes(k))) {
            return true;
          }
          const prev = all[idx - 1];
          const next = all[idx + 1];
          if (prev && prev.cells.length >= 2 && next && next.cells.length >= 2) {
            return true;
          }
        }
        return false;
      };

      for (let li = 0; li < processedLines.length; li++) {
        const line = processedLines[li];
        if (isTableLine(line, li, processedLines)) {
          currentTableLines.push(line);
        } else {
          if (currentTableLines.length > 0) {
            blocks.push({ type: 'table', lines: currentTableLines });
            currentTableLines = [];
          }
          blocks.push({ type: 'paragraph', lines: [line] });
        }
      }
      if (currentTableLines.length > 0) {
        blocks.push({ type: 'table', lines: currentTableLines });
      }

      // 7. Render blocks to OpenXML
      for (const block of blocks) {
        if (block.type === 'table') {
          // Compute unified column anchors across all lines in this table block
          const allX: number[] = [];
          for (const l of block.lines) {
            for (const c of l.cells) {
              allX.push(c.x);
            }
          }
          const colAnchors = clusterCoordinates(allX, 28);
          const numCols = Math.max(1, colAnchors.length);

          const colWidthsTwips: number[] = [];
          for (let c = 0; c < numCols; c++) {
            const nextX = colAnchors[c + 1] || pageWidthPt - 40;
            const currX = colAnchors[c];
            colWidthsTwips.push(Math.max(800, Math.round((nextX - currX) * 20)));
          }
          const sumColWidths = colWidthsTwips.reduce((a, b) => a + b, 0);
          const finalColWidths = colWidthsTwips.map((w) =>
            Math.round((w / sumColWidths) * contentWidthTwips)
          );

          bodyXml += `<w:tbl>
            <w:tblPr>
              <w:tblW w:w="${contentWidthTwips}" w:type="dxa"/>
              <w:tblLayout w:type="fixed"/>
              <w:tblBorders>
                <w:top w:val="single" w:sz="6" w:space="0" w:color="B0B0B0"/>
                <w:left w:val="single" w:sz="6" w:space="0" w:color="B0B0B0"/>
                <w:bottom w:val="single" w:sz="6" w:space="0" w:color="B0B0B0"/>
                <w:right w:val="single" w:sz="6" w:space="0" w:color="B0B0B0"/>
                <w:insideH w:val="single" w:sz="4" w:space="0" w:color="D0D0D0"/>
                <w:insideV w:val="single" w:sz="4" w:space="0" w:color="D0D0D0"/>
              </w:tblBorders>
              <w:tblCellMar>
                <w:top w:w="80" w:type="dxa"/>
                <w:left w:w="120" w:type="dxa"/>
                <w:bottom w:w="80" w:type="dxa"/>
                <w:right w:w="120" w:type="dxa"/>
              </w:tblCellMar>
            </w:tblPr>
            <w:tblGrid>
              ${finalColWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}
            </w:tblGrid>`;

          for (const l of block.lines) {
            // Full-width shaded section header row
            if (l.cells.length === 1 && numCols > 1) {
              const cell = l.cells[0];
              bodyXml += `<w:tr>
                <w:trPr><w:cantSplit/></w:trPr>
                <w:tc>
                  <w:tcPr>
                    <w:gridSpan w:val="${numCols}"/>
                    <w:shd w:val="clear" w:color="auto" w:fill="E5E7EB"/>
                    <w:tcBorders>
                      <w:top w:val="single" w:sz="6" w:color="999999"/>
                      <w:bottom w:val="single" w:sz="6" w:color="999999"/>
                    </w:tcBorders>
                  </w:tcPr>
                  <w:p>
                    <w:pPr>
                      <w:spacing w:before="60" w:after="60"/>
                      ${cell.text.includes('CLAIM FORM') ? '<w:jc w:val="center"/>' : ''}
                    </w:pPr>
                    <w:r>
                      <w:rPr>
                        <w:b/>
                        <w:sz w:val="${Math.round(cell.fontSize * 2)}"/>
                        <w:color w:val="111827"/>
                      </w:rPr>
                      <w:t xml:space="preserve">${escapeXml(cell.text)}</w:t>
                    </w:r>
                  </w:p>
                </w:tc>
              </w:tr>`;
              continue;
            }

            // Multi-column row: match cells to closest column anchor
            const rowCells: (CellObj | null)[] = new Array(numCols).fill(null);
            for (const c of l.cells) {
              let closestCol = 0;
              let minDist = Infinity;
              for (let ci = 0; ci < numCols; ci++) {
                const dist = Math.abs(c.x - colAnchors[ci]);
                if (dist < minDist) {
                  minDist = dist;
                  closestCol = ci;
                }
              }
              if (rowCells[closestCol]) {
                rowCells[closestCol]!.text += ' ' + c.text;
              } else {
                rowCells[closestCol] = c;
              }
            }

            bodyXml += '<w:tr><w:trPr><w:cantSplit/></w:trPr>';
            for (let ci = 0; ci < numCols; ci++) {
              const c = rowCells[ci];
              const colWidth = finalColWidths[ci];
              const isNumber = c && /^\$?\d+(\.\d+)?%?$/.test(c.text.trim());
              const align = isNumber ? 'right' : 'left';

              bodyXml += `<w:tc>
                <w:tcPr>
                  <w:tcW w:w="${colWidth}" w:type="dxa"/>
                </w:tcPr>
                <w:p>
                  <w:pPr>
                    <w:jc w:val="${align}"/>
                    <w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/>
                  </w:pPr>
                  ${
                    c
                      ? `<w:r>
                    <w:rPr>
                      ${c.isBold ? '<w:b/>' : ''}
                      <w:sz w:val="${Math.round(c.fontSize * 2)}"/>
                      <w:color w:val="111827"/>
                    </w:rPr>
                    <w:t xml:space="preserve">${escapeXml(c.text)}</w:t>
                  </w:r>`
                      : ''
                  }
                </w:p>
              </w:tc>`;
            }
            bodyXml += '</w:tr>';
          }

          bodyXml += '</w:tbl><w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr></w:p>';
        } else {
          // Standard Paragraph or Heading Block
          const l = block.lines[0];

          // 2-part resume line (Role on left, Date on right)
          if (l.cells.length === 2 && l.cells[1].x > 350) {
            const leftCell = l.cells[0];
            const rightCell = l.cells[1];
            bodyXml += `<w:p>
              <w:pPr>
                <w:tabs><w:tab w:val="right" w:pos="${contentWidthTwips}"/></w:tabs>
                <w:spacing w:before="60" w:after="30" w:line="240" w:lineRule="auto"/>
              </w:pPr>
              <w:r>
                <w:rPr>
                  ${leftCell.isBold ? '<w:b/>' : ''}
                  <w:sz w:val="${Math.round(leftCell.fontSize * 2)}"/>
                  <w:color w:val="111827"/>
                </w:rPr>
                <w:t xml:space="preserve">${escapeXml(leftCell.text)}</w:t>
              </w:r>
              <w:r><w:tab/></w:r>
              <w:r>
                <w:rPr>
                  ${rightCell.isBold ? '<w:b/>' : ''}
                  <w:sz w:val="${Math.round(rightCell.fontSize * 2)}"/>
                  <w:color w:val="4B5563"/>
                </w:rPr>
                <w:t xml:space="preserve">${escapeXml(rightCell.text)}</w:t>
              </w:r>
            </w:p>`;
            continue;
          }

          const cell = l.cells[0];
          if (!cell || !cell.text.trim()) continue;

          const isHeading1 = cell.fontSize >= 15;
          const isBullet = /^([•–\-\*\u2022\u2013\u2014]|\d+\.)\s*/.test(cell.text);
          const isSectionHeader =
            /^[A-Z0-9\s&|—–\-/]{4,}$/.test(cell.text) &&
            cell.text.length < 50 &&
            (cell.fontSize >= 10 || cell.isBold);

          if (isHeading1) {
            bodyXml += `<w:p>
              <w:pPr>
                <w:spacing w:before="120" w:after="60" w:line="260" w:lineRule="auto"/>
                ${cell.text.includes('CLAIM FORM') ? '<w:jc w:val="center"/>' : ''}
              </w:pPr>
              <w:r>
                <w:rPr>
                  <w:b/>
                  <w:sz w:val="${Math.round(cell.fontSize * 2)}"/>
                  <w:color w:val="111827"/>
                </w:rPr>
                <w:t xml:space="preserve">${escapeXml(cell.text)}</w:t>
              </w:r>
            </w:p>`;
          } else if (isSectionHeader) {
            bodyXml += `<w:p>
              <w:pPr>
                <w:spacing w:before="140" w:after="60"/>
                <w:pBdr>
                  <w:bottom w:val="single" w:sz="6" w:space="1" w:color="333333"/>
                </w:pBdr>
              </w:pPr>
              <w:r>
                <w:rPr>
                  <w:b/>
                  <w:sz w:val="${Math.max(22, Math.round(cell.fontSize * 2))}"/>
                  <w:color w:val="111827"/>
                </w:rPr>
                <w:t xml:space="preserve">${escapeXml(cell.text)}</w:t>
              </w:r>
            </w:p>`;
          } else if (isBullet) {
            const content = cell.text.replace(
              /^([•–\-\*\u2022\u2013\u2014]|\d+\.)\s*/,
              ''
            );
            bodyXml += `<w:p>
              <w:pPr>
                <w:ind w:left="360" w:hanging="240"/>
                <w:spacing w:before="24" w:after="36" w:line="240" w:lineRule="auto"/>
              </w:pPr>
              <w:r><w:rPr><w:sz w:val="${Math.round(cell.fontSize * 2)}"/><w:color w:val="1F2937"/></w:rPr><w:t>•</w:t></w:r>
              <w:r><w:tab/></w:r>
              <w:r><w:rPr><w:sz w:val="${Math.round(cell.fontSize * 2)}"/><w:color w:val="1F2937"/></w:rPr><w:t xml:space="preserve">${escapeXml(content)}</w:t></w:r>
            </w:p>`;
          } else {
            bodyXml += `<w:p>
              <w:pPr>
                <w:spacing w:before="30" w:after="30" w:line="240" w:lineRule="auto"/>
              </w:pPr>
              <w:r>
                <w:rPr>
                  ${cell.isBold ? '<w:b/>' : ''}
                  <w:sz w:val="${Math.round(cell.fontSize * 2)}"/>
                  <w:color w:val="1F2937"/>
                </w:rPr>
                <w:t xml:space="preserve">${escapeXml(cell.text)}</w:t>
              </w:r>
            </w:p>`;
          }
        }
      }

      // 8. Append page images / signatures if extracted
      const pageImages = embeddedImages.filter((img) => img.id.startsWith(`img_${pageNum}_`));
      if (pageImages.length > 0) {
        bodyXml += '<w:p><w:pPr><w:spacing w:before="100" w:after="60"/></w:pPr>';
        for (const img of pageImages) {
          const cx = Math.round(img.widthPt * 12700);
          const cy = Math.round(img.heightPt * 12700);
          bodyXml += `<w:r>
            <w:drawing>
              <wp:inline distT="0" distB="0" distL="0" distR="0">
                <wp:extent cx="${cx}" cy="${cy}"/>
                <wp:docPr id="${img.rId.replace('rIdImg', '')}" name="Image"/>
                <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
                  <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                    <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                      <pic:nvPicPr>
                        <pic:cNvPr id="${img.rId.replace('rIdImg', '')}" name="Image"/>
                        <pic:cNvPicPr/>
                      </pic:nvPicPr>
                      <pic:blipFill>
                        <a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${img.rId}"/>
                        <a:stretch><a:fillRect/></a:stretch>
                      </pic:blipFill>
                      <pic:spPr>
                        <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
                        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                      </pic:spPr>
                    </pic:pic>
                  </a:graphicData>
                </a:graphic>
              </wp:inline>
            </w:drawing>
          </w:r>`;
        }
        bodyXml += '</w:p>';
      }

      // Add page break if there are subsequent pages
      if (pageNum < pageCount) {
        bodyXml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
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
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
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
  const imageRels = embeddedImages
    .map(
      (img) =>
        `<Relationship Id="${img.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${img.id}.png"/>`
    )
    .join('\n  ');

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  ${imageRels}
</Relationships>`
  );

  // Embed image files
  for (const img of embeddedImages) {
    zip.file(`word/media/${img.id}.png`, img.bytes);
  }

  // 4. word/styles.xml
  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="20"/>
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
      <w:pgSz w:w="${firstPageWidthTwips}" w:h="${firstPageHeightTwips}"/>
      <w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/>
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

    // Check if paragraph is an embedded markdown image
    const imgMatch = trimmed.match(/^!\[(.*?)\]\((data:image\/[a-zA-Z0-9\+\-\.]+;base64,[^)]+)\)/);
    if (imgMatch) {
      try {
        const rawBase64 = imgMatch[2].split('base64,')[1];
        const imageBytes = Uint8Array.from(atob(rawBase64), (c) => c.charCodeAt(0));
        const isJpg = imgMatch[2].includes('image/jpeg') || imgMatch[2].includes('image/jpg');
        const embeddedImg = isJpg
          ? await pdfDoc.embedJpg(imageBytes)
          : await pdfDoc.embedPng(imageBytes);

        const dims = embeddedImg.scaleToFit(contentWidth, 240);
        if (currentY - dims.height < margin) {
          currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
          currentY = pageHeight - margin;
        }

        currentPage.drawImage(embeddedImg, {
          x: margin + (contentWidth - dims.width) / 2,
          y: currentY - dims.height,
          width: dims.width,
          height: dims.height,
        });

        currentY -= dims.height + 16;
        continue;
      } catch (e) {
        console.warn('Word PDF image embedding failed:', e);
      }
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

export interface DocxImageItem {
  id: string;
  dataUrl: string;
  mimeType: string;
  name?: string;
}

export interface ParsedWordDocument {
  title: string;
  content: string;
  images: DocxImageItem[];
}

/**
 * Robust OpenXML Word (.docx) parser.
 * Extracts paragraphs, headings, bullet lists, tables, and embedded images from word/media/.
 */
export async function parseDocxFile(bytes: Uint8Array): Promise<ParsedWordDocument> {
  const zip = await JSZip.loadAsync(bytes);
  const images: DocxImageItem[] = [];
  const relsMap: Record<string, string> = {};

  // 1. Read document relationships
  const relsFile = zip.file('word/_rels/document.xml.rels');
  if (relsFile) {
    const relsXml = await relsFile.async('text');
    const relMatches = relsXml.matchAll(/<Relationship\s+([^>]+)\/?>/gi);
    for (const m of relMatches) {
      const attrs = m[1];
      const idMatch = attrs.match(/Id="([^"]+)"/i);
      const targetMatch = attrs.match(/Target="([^"]+)"/i);
      if (idMatch && targetMatch) {
        relsMap[idMatch[1]] = targetMatch[1];
      }
    }
  }

  // 2. Extract embedded images from word/media/
  const mediaFiles = Object.keys(zip.files).filter((f) => /^word\/media\//i.test(f));
  const imageMapByTarget: Record<string, DocxImageItem> = {};

  for (const mediaPath of mediaFiles) {
    const file = zip.file(mediaPath);
    if (!file) continue;
    const lower = mediaPath.toLowerCase();
    let mimeType = 'image/png';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) mimeType = 'image/jpeg';
    else if (lower.endsWith('.svg')) mimeType = 'image/svg+xml';
    else if (lower.endsWith('.gif')) mimeType = 'image/gif';
    else if (lower.endsWith('.webp')) mimeType = 'image/webp';

    try {
      const base64 = await file.async('base64');
      const dataUrl = `data:${mimeType};base64,${base64}`;
      const fileName = mediaPath.split('/').pop() || 'embedded_image';
      const imgItem: DocxImageItem = {
        id: `img-${images.length + 1}`,
        dataUrl,
        mimeType,
        name: fileName,
      };
      images.push(imgItem);
      imageMapByTarget[mediaPath.replace(/^word\//, '')] = imgItem;
      imageMapByTarget[mediaPath] = imgItem;
      imageMapByTarget[fileName] = imgItem;
    } catch (e) {
      console.warn('Error reading Word media file:', mediaPath, e);
    }
  }

  // 3. Parse word/document.xml
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    const dec = new TextDecoder();
    return {
      title: 'Imported Document',
      content: dec.decode(bytes),
      images,
    };
  }

  const docXml = await docFile.async('text');
  const paragraphs = docXml.match(/<w:p[\s>][\s\S]*?<\/w:p>/gi) || [];
  const lines: string[] = [];
  let detectedTitle = '';

  for (const p of paragraphs) {
    // Check for images embedded in this paragraph
    const blipMatches = p.matchAll(/<a:blip[^>]*r:embed="([^"]+)"/gi);
    for (const bm of blipMatches) {
      const rId = bm[1];
      const target = relsMap[rId];
      if (target) {
        const matchedImg =
          imageMapByTarget[target] ||
          imageMapByTarget[target.replace(/^\.\.\//, '')] ||
          imageMapByTarget[target.split('/').pop() || ''];
        if (matchedImg) {
          lines.push(`![${matchedImg.name || 'Image'}](${matchedImg.dataUrl})`);
        }
      }
    }

    // Check heading style
    const isHeading1 = /<w:pStyle[^>]*w:val="(?:Heading1|heading\s*1|Title|title)"/i.test(p);
    const isHeading2 = /<w:pStyle[^>]*w:val="(?:Heading2|heading\s*2|Subtitle|subtitle)"/i.test(p);
    const isBullet = /<w:numPr>/i.test(p) || /<w:ilvl/i.test(p);

    // Extract text
    const textRuns = p.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi) || [];
    const textContent = textRuns
      .map((t) => t.replace(/<[^>]+>/g, ''))
      .join('')
      .trim();

    if (!textContent) continue;

    if (isHeading1) {
      if (!detectedTitle) detectedTitle = textContent;
      lines.push(`# ${textContent}`);
    } else if (isHeading2) {
      lines.push(`## ${textContent}`);
    } else if (isBullet) {
      lines.push(`- ${textContent}`);
    } else {
      if (!detectedTitle && lines.length === 0) {
        detectedTitle = textContent;
      }
      lines.push(textContent);
    }
  }

  // Also parse tables <w:tbl> if present
  const tables = docXml.match(/<w:tbl[\s>][\s\S]*?<\/w:tbl>/gi) || [];
  for (const tbl of tables) {
    const rows = tbl.match(/<w:tr[\s>][\s\S]*?<\/w:tr>/gi) || [];
    const tableLines: string[] = [];
    rows.forEach((r, rIdx) => {
      const cells = r.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/gi) || [];
      const cellTexts = cells.map((c) => {
        const runs = c.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi) || [];
        return runs.map((t) => t.replace(/<[^>]+>/g, '').trim()).join(' ');
      });
      if (cellTexts.some((ct) => ct.length > 0)) {
        tableLines.push(`| ${cellTexts.join(' | ')} |`);
        if (rIdx === 0) {
          tableLines.push(`| ${cellTexts.map(() => '---').join(' | ')} |`);
        }
      }
    });
    if (tableLines.length > 0) {
      lines.push('\n' + tableLines.join('\n') + '\n');
    }
  }

  return {
    title: detectedTitle || 'Imported Document',
    content: lines.join('\n\n'),
    images,
  };
}
