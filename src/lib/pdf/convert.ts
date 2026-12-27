import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import { sanitizeTextForPdf } from './core';

export interface ImageToPdfOptions {
  pageSize?: 'A4' | 'Letter' | 'Fit';
  margin?: number;
}

export async function imagesToPdf(
  images: { dataUrl: string }[],
  options: ImageToPdfOptions = {}
): Promise<Uint8Array> {
  const { pageSize = 'A4', margin = 20 } = options;
  const pdfDoc = await PDFDocument.create();

  for (const img of images) {
    let embeddedImg;
    if (img.dataUrl.startsWith('data:image/png')) {
      embeddedImg = await pdfDoc.embedPng(img.dataUrl);
    } else if (img.dataUrl.startsWith('data:image/webp')) {
      const image = new Image();
      image.src = img.dataUrl;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not decode WebP.');
      context.drawImage(image, 0, 0);
      embeddedImg = await pdfDoc.embedPng(canvas.toDataURL('image/png'));
    } else {
      embeddedImg = await pdfDoc.embedJpg(img.dataUrl);
    }

    const imgWidth = embeddedImg.width;
    const imgHeight = embeddedImg.height;

    let targetWidth: number;
    let targetHeight: number;

    if (pageSize === 'Fit') {
      targetWidth = imgWidth + margin * 2;
      targetHeight = imgHeight + margin * 2;
    } else if (pageSize === 'Letter') {
      [targetWidth, targetHeight] = PageSizes.Letter;
    } else {
      [targetWidth, targetHeight] = PageSizes.A4;
    }

    const page = pdfDoc.addPage([targetWidth, targetHeight]);

    // Calculate scaling to fit within margins while maintaining aspect ratio
    const maxWidth = targetWidth - margin * 2;
    const maxHeight = targetHeight - margin * 2;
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

  pdfDoc.setCreator('Folix');
  return await pdfDoc.save();
}

export async function textToPdf(
  textContent: string,
  options: { title?: string; fontSize?: number; includeTitleHeader?: boolean } = {}
): Promise<Uint8Array> {
  const { title, fontSize = 11, includeTitleHeader = false } = options;
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  if (title && title.trim()) {
    pdfDoc.setTitle(sanitizeTextForPdf(title.trim(), fontBold));
  }

  const [pageWidth, pageHeight] = PageSizes.A4;
  const margin = 50;
  const contentWidth = pageWidth - margin * 2;
  const lineHeight = fontSize * 1.45;

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let currentY = pageHeight - margin;

  // Visual Title Header (only if explicitly requested via includeTitleHeader: true)
  if (includeTitleHeader && title && title.trim() && title !== 'Document') {
    const cleanTitle = sanitizeTextForPdf(title.trim(), fontBold);
    currentPage.drawText(cleanTitle, {
      x: margin,
      y: currentY,
      size: 20,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.1),
    });
    currentY -= 35;
  }

  // Pre-sanitize the entire text content (tabs -> spaces, safe quotes, etc.)
  const cleanContent = sanitizeTextForPdf(textContent, font);
  const lines = cleanContent.split('\n');

  for (const rawLine of lines) {
    // Word wrapping
    const words = rawLine.split(' ');
    let currentLineText = '';

    for (let w = 0; w < words.length; w++) {
      const word = words[w];
      const testLine = currentLineText ? `${currentLineText} ${word}` : word;
      const testWidth = font.widthOfTextAtSize(testLine, fontSize);

      if (testWidth > contentWidth && currentLineText) {
        // Output wrapped line
        if (currentY < margin + lineHeight) {
          currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
          currentY = pageHeight - margin;
        }

        currentPage.drawText(currentLineText, {
          x: margin,
          y: currentY,
          size: fontSize,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });
        currentY -= lineHeight;
        currentLineText = word;
      } else {
        currentLineText = testLine;
      }
    }

    if (currentLineText || rawLine === '') {
      if (currentY < margin + lineHeight) {
        currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
        currentY = pageHeight - margin;
      }

      if (currentLineText) {
        currentPage.drawText(currentLineText, {
          x: margin,
          y: currentY,
          size: fontSize,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });
      }
      currentY -= lineHeight;
    }
  }

  pdfDoc.setCreator('Folix');
  return await pdfDoc.save();
}

export async function csvToPdf(csvContent: string, title?: string): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const [pageHeight, pageWidth] = PageSizes.A4; // Landscape orientation
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  const margin = 40;
  let currentY = pageHeight - margin;

  if (title && title.trim()) {
    const cleanTitle = sanitizeTextForPdf(title.trim(), fontBold);
    page.drawText(cleanTitle, {
      x: margin,
      y: currentY,
      size: 18,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.1),
    });
    currentY -= 30;
  }

  const rows = csvContent
    .split('\n')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.split(',').map((c) => c.replace(/^"|"$/g, '').trim()));

  if (rows.length === 0) {
    pdfDoc.setCreator('Folix');
    return await pdfDoc.save();
  }

  const colCount = Math.max(...rows.map((r) => r.length));
  const colWidth = (pageWidth - margin * 2) / colCount;
  const rowHeight = 22;

  rows.forEach((row, rowIdx) => {
    const isHeader = rowIdx === 0;

    // Draw row background for header or zebra stripes
    if (isHeader) {
      page.drawRectangle({
        x: margin,
        y: currentY - 5,
        width: pageWidth - margin * 2,
        height: rowHeight,
        color: rgb(0.92, 0.94, 0.98),
      });
    } else if (rowIdx % 2 === 0) {
      page.drawRectangle({
        x: margin,
        y: currentY - 5,
        width: pageWidth - margin * 2,
        height: rowHeight,
        color: rgb(0.98, 0.98, 0.99),
      });
    }

    row.forEach((cell, colIdx) => {
      const cellX = margin + colIdx * colWidth + 5;
      const cleanCell = sanitizeTextForPdf(cell, isHeader ? fontBold : font);
      const cellText = cleanCell.length > 25 ? cleanCell.substring(0, 22) + '...' : cleanCell;

      page.drawText(cellText, {
        x: cellX,
        y: currentY,
        size: isHeader ? 10 : 9,
        font: isHeader ? fontBold : font,
        color: isHeader ? rgb(0.1, 0.1, 0.1) : rgb(0.25, 0.25, 0.25),
      });
    });

    currentY -= rowHeight;
  });

  pdfDoc.setCreator('Folix');
  return await pdfDoc.save();
}
