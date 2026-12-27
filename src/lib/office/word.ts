import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import { getPdfjs, pdfSource } from '../pdf/pdfjs-loader';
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
  const { Document, Paragraph, TextRun, HeadingLevel, ImageRun, Packer, Table, TableRow, TableCell } = await import('docx');
  const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];
  if (docData.title && docData.includeTitleHeader !== false) {
    children.push(new Paragraph({ text: docData.title, heading: HeadingLevel.TITLE }));
  }
  const rows: InstanceType<typeof TableRow>[] = [];
  function finishTable() {
    if (rows.length) children.push(new Table({ rows: rows.splice(0) }));
  }
  for (const line of docData.content.split(/\r?\n/)) {
    if (/^\|.*\|$/.test(line)) {
      if (/^\|[| :\-]+\|$/.test(line)) continue;
      const cells = line.slice(1, -1).split('|').map(value =>
        new TableCell({ children: [new Paragraph(value.trim())] }));
      rows.push(new TableRow({ children: cells }));
      continue;
    }
    finishTable();
    const image = line.trim().match(/^!\[.*?\]\((data:image\/[^;]+;base64,[^)]+)\)$/);
    if (image) {
      const img = new Image();
      img.src = image[1];
      await img.decode();
      const factor = Math.min(600 / img.naturalWidth, 800 / img.naturalHeight, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * factor));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * factor));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to embed image.');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = Uint8Array.from(atob(canvas.toDataURL().split(',')[1]), c => c.charCodeAt(0));
      children.push(new Paragraph({ children: [new ImageRun({
        type: 'png', data, transformation: { width: canvas.width, height: canvas.height },
      })] }));
      continue;
    }
    const heading = line.startsWith('# ') ? HeadingLevel.HEADING_1
      : line.startsWith('## ') ? HeadingLevel.HEADING_2
      : line.startsWith('### ') ? HeadingLevel.HEADING_3 : undefined;
    const bullet = /^[-*•] /.test(line);
    const text = line.replace(/^(#{1,3}|[-*•]) /, '');
    children.push(new Paragraph({
      heading, bullet: bullet ? { level: 0 } : undefined,
      children: wordRuns(text).map(run => new TextRun({
        text: run.text, bold: run.bold, italics: run.italic, underline: run.underline ? {} : undefined,
      })),
    }));
  }
  finishTable();
  const doc = new Document({ title: docData.title, creator: docData.author || 'Folix', sections: [{ children }] });
  return new Uint8Array(await Packer.toArrayBuffer(doc));
}

export function wordRuns(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|<u>.*?<\/u>)/g).filter(Boolean).map(part => {
    const bold = /^\*\*[^*]+\*\*$/.test(part);
    const italic = /^\*[^*]+\*$/.test(part);
    const underline = part.startsWith('<u>') && part.endsWith('</u>');
    return {
      bold, italic, underline,
      text: bold ? part.slice(2, -2) : italic ? part.slice(1, -1) : underline ? part.slice(3, -4) : part,
    };
  });
}

interface WordRun {
  text: string;
  x: number;
  y: number;
  width: number;
  size: number;
  family: string;
  bold: boolean;
  italic: boolean;
  color: string;
}

function wordFont(font: { name?: string; bold?: boolean; italic?: boolean }, fallback: string) {
  const name = (font.name || fallback).replace(/^[A-Z]{6}\+/, '');
  const family = name.replace(/(?:[-, ]?(?:BoldItalic|BoldOblique|Bold|Italic|Oblique|Regular|Medium|Roman|PSMT|MT|PS))+$/i, '');
  const aliases: Record<string, string> = {
    helvetica: 'Arial', arial: 'Arial', 'sans-serif': 'Arial', times: 'Times New Roman',
    timesnew: 'Times New Roman', serif: 'Times New Roman', courier: 'Courier New', monospace: 'Courier New',
  };
  return {
    family: aliases[family.toLowerCase()] || family || 'Arial',
    bold: !!font.bold || /bold|black|heavy|demi/i.test(name),
    italic: !!font.italic || /italic|oblique/i.test(name),
  };
}

const twips = (pt: number) => Math.round(pt * 20);

function runProperties(run: WordRun) {
  const font = escapeXml(run.family);
  const size = Math.max(2, Math.round(run.size * 2));
  // Word sizes are in half points. Compensate for rounding in the horizontal advance.
  const spacing = twips((1 - size / (2 * run.size)) * run.width / run.text.length);
  return `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>${run.bold ? '<w:b/>' : ''}${run.italic ? '<w:i/>' : ''}
    <w:color w:val="${run.color}"/><w:spacing w:val="${spacing}"/><w:sz w:val="${size}"/>`;
}

// Keep a line editable as a paragraph. Large gaps are positional, not evidence
// of a grid. A shared right edge is a right tab, even for variable-width dates.
function wordLines(runs: WordRun[], background: string, top: number, section: string) {
  const lines: WordRun[][] = [];
  for (const run of runs.sort((a, b) => a.y - b.y)) {
    const last = lines.at(-1);
    if (last && run.y - last[0].y <= Math.min(2, run.size * 0.2)) last.push(run);
    else lines.push([run]);
  }
  if (!lines.length) return `<w:p><w:pPr>${section}</w:pPr><w:r>${background}</w:r></w:p>`;
  const edge = Math.max(...runs.map(r => r.x + r.width));
  let bottom = top;
  return lines.map((line, index) => {
    line.sort((a, b) => a.x - b.x);
    const largest = line.reduce((a, b) => a.size >= b.size ? a : b);
    const next = twips(largest.y + largest.size * 0.23);
    const advance = Math.max(1, next - bottom);
    const height = Math.min(advance, twips(largest.size * 1.18));
    const before = advance - height;
    let content = !index && background ? `<w:r>${background}</w:r>` : '';
    bottom = next;
    let tabs = '';
    for (const [i, run] of line.entries()) {
      const prev = line[i - 1];
      const gap = prev ? run.x - prev.x - prev.width : 0;
      let prefix = '';
      if (gap > run.size * 0.45) {
        const right = i === line.length - 1 && gap > run.size * 2 && Math.abs(run.x + run.width - edge) < 2;
        tabs += `<w:tab w:val="${right ? 'right' : 'left'}" w:pos="${twips(run.x + (right ? run.width : 0))}"/>`;
        prefix = '<w:tab/>';
      } else if (gap > run.size * 0.15 && !/\s$/.test(prev.text) && !/^\s/.test(run.text)) {
        prefix = '<w:t xml:space="preserve"> </w:t>';
      }
      content += `<w:r><w:rPr>${runProperties(run)}</w:rPr>${prefix}<w:t xml:space="preserve">${escapeXml(run.text)}</w:t></w:r>`;
    }
    return `<w:p><w:pPr><w:widowControl w:val="0"/>${tabs ? '<w:tabs>' + tabs + '</w:tabs>' : ''}
      <w:snapToGrid w:val="0"/><w:spacing w:before="${before}" w:after="0" w:line="${height}" w:lineRule="exact"/>
      <w:ind w:left="${twips(line[0].x)}"/><w:rPr>${runProperties(largest)}</w:rPr>${index === lines.length - 1 ? section : ''}</w:pPr>${content}</w:p>`;
  }).join('');
}

// Paint only the PDF artwork behind native Word text. This preserves rules,
// logos and actual table lines without adding inline objects to the text flow.
async function pageArtwork(page: import('pdfjs-dist').PDFPageProxy, factory: object,
  ops: number[], id: number, images: { id: string; rId: string; bytes: Uint8Array }[]) {
  const { OPS } = await getPdfjs();
  const text = new Set([OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText]);
  const paint = new Set([OPS.constructPath, OPS.paintImageXObject, OPS.paintInlineImageXObject,
    OPS.paintImageMaskXObject, OPS.shadingFill, OPS.paintImageXObjectRepeat]);
  if (!ops.some(op => paint.has(op))) return '';
  const { width, height } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, Math.sqrt(12_000_000 / (width * height))) });
  const canvasFactory = factory as {
    create(w: number, h: number): { canvas: HTMLCanvasElement };
    destroy(surface: { canvas: HTMLCanvasElement }): void;
  };
  const surface = canvasFactory.create(Math.ceil(viewport.width), Math.ceil(viewport.height));
  try {
    await page.render({ canvas: surface.canvas, viewport, operationsFilter: i => !text.has(ops[i]) }).promise;
    const bytes = Uint8Array.from(atob(surface.canvas.toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
    images.push({ id: 'art' + id, rId: 'art' + id, bytes });
  } finally {
    canvasFactory.destroy(surface);
  }
  const extent = `cx="${Math.round(width * 12700)}" cy="${Math.round(height * 12700)}"`;
  return `<w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1">
    <wp:simplePos x="0" y="0"/>
    <wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH>
    <wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV>
    <wp:extent ${extent}/><wp:wrapNone/><wp:docPr id="${id}" name="Page artwork ${id}"/>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
    <pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="art${id}.png"/><pic:cNvPicPr/></pic:nvPicPr>
    <pic:blipFill><a:blip r:embed="art${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
    <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${extent}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
    </pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing>`;
}

export async function convertPdfToDocx(pdfBytes: Uint8Array): Promise<Uint8Array> {
  const pdfjs: typeof import('pdfjs-dist') = await getPdfjs();
  const task = pdfjs.getDocument({ ...pdfSource(pdfBytes), fontExtraProperties: true });
  const embeddedImages: { id: string; rId: string; bytes: Uint8Array }[] = [];
  let bodyXml = '';
  let hasText = false;
  try {
    const doc = await task.promise;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      // Operator loading resolves PDF.js's opaque font IDs to real font metadata.
      const ops = await page.getOperatorList();
      // Match paint operations in reading order, ignoring synthesized whitespace.
      const colors: string[] = [];
      let glyphs = '';
      let fill = '000000';
      let cursor = 0;
      const stack: string[] = [];
      for (const [i, op] of ops.fnArray.entries()) {
        if (op === pdfjs.OPS.save) stack.push(fill);
        if (op === pdfjs.OPS.restore) fill = stack.pop() || '000000';
        if (op === pdfjs.OPS.setFillRGBColor) fill = ops.argsArray[i][0].slice(1);
        if (op !== pdfjs.OPS.showText) continue;
        for (const glyph of ops.argsArray[i][0]) {
          const str = glyph?.unicode?.replace(/\s/g, '');
          if (!str) continue;
          glyphs += str;
          for (let k = 0; k < str.length; k++) colors.push(fill);
        }
      }
      const runs: WordRun[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const font = page.commonObjs.has(item.fontName) ? page.commonObjs.get(item.fontName) : {};
        const [, , c, d, x, y] = pdfjs.Util.transform(viewport.transform, item.transform);
        const key = item.str.replace(/\s/g, '');
        const pos = glyphs.indexOf(key, cursor);
        if (pos >= 0) cursor = pos + key.length;
        runs.push({ text: item.str, x, y, size: Math.hypot(c, d), width: item.width * viewport.scale,
          color: colors[pos] || '000000',
          ...wordFont(font, content.styles[item.fontName]?.fontFamily || 'sans-serif') });
      }
      hasText ||= runs.length > 0;
      const art = await pageArtwork(page, doc.canvasFactory, ops.fnArray, n, embeddedImages);
      const top = runs.length ? Math.max(0, twips(Math.min(...runs.map(r => r.y - r.size * 0.95)))) : 0;
      const section = `<w:sectPr><w:type w:val="nextPage"/><w:pgSz w:w="${twips(viewport.width)}" w:h="${twips(viewport.height)}"${viewport.width > viewport.height ? ' w:orient="landscape"' : ''}/>
        <w:pgMar w:top="${top}" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
      // End sections on existing lines so a break never adds an extra paragraph.
      bodyXml += wordLines(runs, art, top, n === doc.numPages ? '' : section);
      if (n === doc.numPages) bodyXml += section;
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }

  if (!hasText) throw new Error('No selectable text. Run OCR and convert the searchable PDF.');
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
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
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
  <Relationship Id="settings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  ${imageRels}
</Relationships>`
  );

  // Embed image files
  for (const img of embeddedImages) {
    zip.file(`word/media/${img.id}.png`, img.bytes);
  }

  zip.file('word/settings.xml', `<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>
  </w:settings>`);

  // 4. word/styles.xml
  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>
        <w:sz w:val="20"/>
        <w:color w:val="000000"/>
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
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
 xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
 xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
 xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
 xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    ${bodyXml}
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
  if (!docFile) throw new Error('Missing Word document content.');
  const decodeXml = (value: string) => value.replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

  const docXml = await docFile.async('text');
  const paragraphs = docXml.replace(/<w:tbl[\s>][\s\S]*?<\/w:tbl>/gi, '').match(/<w:p[\s>][\s\S]*?<\/w:p>/gi) || [];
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
    const textRuns = p.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/gi) || [];
    const textContent = textRuns
      .map((t) => decodeXml(t.replace(/<[^>]+>/g, '')))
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
        const runs = c.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/gi) || [];
        return runs.map((t) => decodeXml(t.replace(/<[^>]+>/g, '')).trim()).join(' ');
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
