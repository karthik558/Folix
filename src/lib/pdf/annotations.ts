import {
  PDFDocument,
  rgb,
  StandardFonts,
  degrees,
  RGB, PDFString, PDFName, PDFRef, PDFDict, pushGraphicsState, popGraphicsState, concatTransformationMatrix,
} from 'pdf-lib';
import { activeFace, previewFamily, previewText } from './editor-fonts';
import { nativeEdits, patchNativePage, type NativePatch } from './native-text';
import { sourceMasks, replacement } from './text-sections';
import { Annotation } from '@/types/pdf';
import { sanitizeTextForPdf } from './core';

function hexToRgb(hex: string): RGB {
  const cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    const r = parseInt(cleanHex[0] + cleanHex[0], 16) / 255;
    const g = parseInt(cleanHex[1] + cleanHex[1], 16) / 255;
    const b = parseInt(cleanHex[2] + cleanHex[2], 16) / 255;
    return rgb(r, g, b);
  }
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
  return rgb(r || 0, g || 0, b || 0);
}

export interface WatermarkOptions {
  text: string;
  fontSize?: number;
  opacity?: number;
  rotationDegrees?: number;
  colorHex?: string;
}

export async function addWatermark(
  pdfBytes: Uint8Array,
  options: WatermarkOptions
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  const {
    text,
    fontSize = 54,
    opacity = 0.25,
    rotationDegrees = 45,
    colorHex = '#ff0000',
  } = options;

  const color = hexToRgb(colorHex);

  for (const page of pages) {
    const { width, height } = page.getSize();
    const cleanText = sanitizeTextForPdf(text, font);
    const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
    const textHeight = font.heightAtSize(fontSize);

    // Center watermark on page
    const x = (width - textWidth * Math.cos((rotationDegrees * Math.PI) / 180)) / 2;
    const y = (height - textHeight * Math.sin((rotationDegrees * Math.PI) / 180)) / 2;

    page.drawText(cleanText, {
      x,
      y,
      size: fontSize,
      font,
      color,
      opacity,
      rotate: degrees(rotationDegrees),
    });
  }

  return await pdfDoc.save();
}

export interface PageNumberOptions {
  position?: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';
  format?: 'number' | 'page_of_total' | 'page_x';
  fontSize?: number;
  colorHex?: string;
  startPage?: number;
}

export async function addPageNumbers(
  pdfBytes: Uint8Array,
  options: PageNumberOptions = {}
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const total = pages.length;

  const {
    position = 'bottom-center',
    format = 'page_of_total',
    fontSize = 10,
    colorHex = '#64748b',
    startPage = 1,
  } = options;

  const color = hexToRgb(colorHex);
  const margin = 30;

  for (let i = 0; i < total; i++) {
    const pageNum = i + startPage;
    let label = `${pageNum}`;
    if (format === 'page_of_total') {
      label = `Page ${pageNum} of ${total}`;
    } else if (format === 'page_x') {
      label = `Page ${pageNum}`;
    }

    const page = pages[i];
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, fontSize);

    let x = (width - textWidth) / 2;
    let y = margin;

    if (position === 'bottom-left') x = margin;
    else if (position === 'bottom-right') x = width - textWidth - margin;
    else if (position === 'top-left') {
      x = margin;
      y = height - margin;
    } else if (position === 'top-center') {
      x = (width - textWidth) / 2;
      y = height - margin;
    } else if (position === 'top-right') {
      x = width - textWidth - margin;
      y = height - margin;
    }

    page.drawText(label, {
      x,
      y,
      size: fontSize,
      font,
      color,
    });
  }

  return await pdfDoc.save();
}

/**
 * Apply a list of user canvas annotations onto the PDF document.
 */
export async function applyAnnotationsToPdf(
  pdfBytes: Uint8Array,
  annotations: Annotation[]
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  // Incremental updates can leave an obsolete catalog with the same object
  // number as the active root. Serializing both corrupts pdf-lib's cross-reference
  // table. Keep the catalog selected by the trailer, including its attachments.
  const root = pdfDoc.context.trailerInfo.Root;
  if (root instanceof PDFRef && root.generationNumber > 0) {
    for (const [ref, object] of pdfDoc.context.enumerateIndirectObjects()) {
      if (ref.objectNumber === root.objectNumber && ref.generationNumber < root.generationNumber &&
          object instanceof PDFDict && object.get(PDFName.of('Type')) === PDFName.of('Catalog')) {
        pdfDoc.context.delete(ref);
      }
    }
  }
  const patches = new Map<number, NativePatch[]>();
  const overlays = annotations.filter(ann => {
    const edits = nativeEdits(ann);
    if (!edits) return true;
    if (edits.length) patches.set(ann.pageIndex, [...(patches.get(ann.pageIndex) ?? []), ...edits]);
    return false;
  });
  for (const [index, edits] of patches) patchNativePage(pdfDoc.getPage(index), edits);
  if (!overlays.length) return patches.size ? pdfDoc.save() : pdfBytes;

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const fontBoldItalic = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);

  const fontTimes = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontTimesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontTimesItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fontTimesBoldItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic);

  const fontCourier = await pdfDoc.embedFont(StandardFonts.Courier);
  const fontCourierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);
  const fontCourierItalic = await pdfDoc.embedFont(StandardFonts.CourierOblique);
  const fontCourierBoldItalic = await pdfDoc.embedFont(StandardFonts.CourierBoldOblique);

  const pages = pdfDoc.getPages();

  for (const ann of overlays) {
    if (ann.pageIndex < 0 || ann.pageIndex >= pages.length) continue;
    const page = pages[ann.pageIndex];
    const { x, y, width, height } = page.getCropBox();
    const angle = (page.getRotation().angle + 360) % 360;
    const pageHeight = angle % 180 ? width : height;
    // Invert PDF.js's displayed page rotation, accounting for the crop origin.
    const transform = angle === 90 ? [0, 1, -1, 0, x + width, y]
      : angle === 180 ? [-1, 0, 0, -1, x + width, y + height]
      : angle === 270 ? [0, -1, 1, 0, x, y + height] : [1, 0, 0, 1, x, y];
    const [a,b,c,d,e,f] = transform;
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(a,b,c,d,e,f));

    // Convert screen coordinates (top-left origin) to PDF coordinates (bottom-left origin)
    const pdfY = pageHeight - ann.y - ann.height;

    // Cover only the changed source spans. This is a visual edit, not redaction.
    const textLines = ann.text?.split('\n') ?? [];
    for (const box of sourceMasks(ann)) {
      page.drawRectangle({
        x: box.x, y: pageHeight - box.y - box.height - .65,
        width: box.width, height: box.height + 1.3,
        color: hexToRgb(box.backgroundColor || '#ffffff'),
      });
    }

    if (ann.href) {
      const url = new URL(ann.href);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Use a web URL.');
      const left = ann.x, right = left + ann.width, top = pdfY + ann.height;
      const xs = [a * left + c * pdfY + e, a * right + c * top + e];
      const ys = [b * left + d * pdfY + f, b * right + d * top + f];
      const link = pdfDoc.context.obj({
        Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0],
        Rect: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
        A: { S: PDFName.of('URI'), URI: PDFString.of(url.href) },
      });
      page.node.addAnnot(pdfDoc.context.register(link));
    }
    if (ann.type === 'text' && ann.text) {
      let font = fontRegular;
      const fam = (ann.fontFamily || '').toLowerCase();
      const isB = ann.fontWeight === 'bold' || ann.fontFamily === 'bold' || fam.includes('bold');
      const isI = ann.fontStyle === 'italic' || fam.includes('italic') || fam.includes('oblique');

      if (fam.includes('times') || fam.includes('georgia') || fam.includes('serif') || fam.includes('palatino') || fam.includes('garamond')) {
        if (isB && isI) font = fontTimesBoldItalic;
        else if (isB) font = fontTimesBold;
        else if (isI) font = fontTimesItalic;
        else font = fontTimes;
      } else if (fam.includes('courier') || fam.includes('mono') || fam.includes('menlo') || fam.includes('consolas')) {
        if (isB && isI) font = fontCourierBoldItalic;
        else if (isB) font = fontCourierBold;
        else if (isI) font = fontCourierItalic;
        else font = fontCourier;
      } else {
        if (isB && isI) font = fontBoldItalic;
        else if (isB) font = fontBold;
        else if (isI) font = fontItalic;
        else font = fontRegular;
      }

      const fontSize = ann.fontSize || 14;
      const color = hexToRgb(ann.color || '#000000');

      if (ann.fillColor || (ann.backgroundColor && ann.backgroundColor !== 'transparent')) {
        page.drawRectangle({
          x: ann.x,
          y: pdfY,
          width: ann.width,
          height: ann.height,
          color: hexToRgb(ann.fillColor || ann.backgroundColor || '#ffffff'),
          opacity: ann.opacity ?? 1,
        });
      }

      for (const [index, value] of textLines.entries()) {
        const { text: line, offset: prefixWidth } = replacement(ann, index, value);
        if (!line) continue;
        const textY = pageHeight - ann.y - (ann.baseline ?? fontSize * .9) - index * (ann.lineHeight || fontSize * 1.15);
        const standard = ['', 'arial', 'helvetica', 'times new roman', 'courier new', 'bold'].includes(fam);
        const supported = new Set(font.getCharacterSet());
        const canEncode = Array.from(line).every(char => supported.has(char.codePointAt(0)!));
        // Preserve browser-rendered faces and non-WinAnsi characters on the
        // changed line only. Never silently replace unsupported glyphs with spaces.
        if (typeof document !== 'undefined' && (activeFace(ann) || !standard || !canEncode)) {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Cannot render text with the chosen font.');
          const cssFont = `${isI ? 'italic' : 'normal'} ${isB ? 'bold' : 'normal'} ${fontSize}px ${previewFamily(ann)}`;
          ctx.font = cssFont;
          const display = previewText(ann, line);
          const measured = ctx.measureText(display);
          const width = measured.width + fontSize;
          const height = 2 * fontSize;
          const scale = Math.min(4, 8192 / Math.max(width, height));
          canvas.width = Math.ceil(width * scale);
          canvas.height = Math.ceil(height * scale);
          ctx.scale(scale, scale);
          ctx.font = cssFont;
          ctx.fillStyle = ann.color || '#000000';
          ctx.fillText(display, fontSize / 2, fontSize * 1.4);
          if (ann.textDecoration === 'underline' || ann.textDecoration === 'line-through') {
            ctx.fillRect(fontSize / 2, fontSize * (ann.textDecoration === 'underline' ? 1.5 : 1.1), measured.width, fontSize * .06);
          }
          const image = await pdfDoc.embedPng(canvas.toDataURL());
          const offset = ann.textAlign === 'center' ? .5 : ann.textAlign === 'right' ? 1 : 0;
          page.drawImage(image, {
            x: ann.x + prefixWidth - fontSize / 2 + (ann.width - measured.width) * offset,
            y: textY + 1.4 * fontSize - canvas.height / scale,
            width: canvas.width / scale, height: canvas.height / scale, opacity: ann.opacity ?? 1,
          });
          continue;
        }
        const cleanText = canEncode ? line : sanitizeTextForPdf(line, font);
        const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
        let textX = ann.x + prefixWidth;
        if (ann.textAlign === 'center') {
          textX = ann.x + Math.max(0, (ann.width - textWidth) / 2);
        } else if (ann.textAlign === 'right') {
          textX = ann.x + Math.max(0, ann.width - textWidth - 4);
        }

        page.drawText(cleanText, {
          x: textX,
          y: textY,
          size: fontSize,
          font,
          color,
          opacity: ann.opacity ?? 1,
        });

        // Render Underline
        if (ann.textDecoration === 'underline') {
          page.drawLine({
            start: { x: textX, y: textY - 2 },
            end: { x: textX + textWidth, y: textY - 2 },
            thickness: Math.max(1, fontSize * 0.07),
            color,
            opacity: ann.opacity ?? 1,
          });
        }

        // Render Strikethrough
        if (ann.textDecoration === 'line-through') {
          page.drawLine({
            start: { x: textX, y: textY + fontSize * 0.35 },
            end: { x: textX + textWidth, y: textY + fontSize * 0.35 },
            thickness: Math.max(1, fontSize * 0.07),
            color,
            opacity: ann.opacity ?? 1,
          });
        }
      }
    } else if (ann.type === 'draw' && ann.points && ann.points.length > 1) {
      const strokeColor = hexToRgb(ann.color || '#F05724');
      const thickness = ann.strokeWidth || 2;
      for (let i = 0; i < ann.points.length - 1; i++) {
        const p1 = ann.points[i];
        const p2 = ann.points[i + 1];
        page.drawLine({
          start: { x: p1.x, y: pageHeight - p1.y },
          end: { x: p2.x, y: pageHeight - p2.y },
          thickness,
          color: strokeColor,
          opacity: ann.opacity ?? 1,
        });
      }
    } else if (ann.type === 'highlight') {
      page.drawRectangle({
        x: ann.x,
        y: pdfY,
        width: ann.width,
        height: ann.height,
        color: hexToRgb(ann.color || '#fef08a'),
        opacity: ann.opacity ?? 0.45,
      });
    } else if (ann.type === 'rectangle') {
      page.drawRectangle({
        x: ann.x,
        y: pdfY,
        width: ann.width,
        height: ann.height,
        borderColor: hexToRgb(ann.color || '#2563eb'),
        borderWidth: ann.strokeWidth || 2,
        color: ann.fillColor ? hexToRgb(ann.fillColor) : undefined,
        opacity: ann.opacity ?? 1,
      });
    } else if (ann.type === 'image' && ann.imageDataUrl) {
      try {
        let finalDataUrl = ann.imageDataUrl;
        // If image has flip, filter, or is WebP, rasterize to PNG via canvas if in browser
        if (
          typeof document !== 'undefined' &&
          (ann.flipX ||
            ann.flipY ||
            (ann.filter && ann.filter !== 'none') ||
            ann.imageDataUrl.startsWith('data:image/webp'))
        ) {
          try {
            const tempImg = new Image();
            tempImg.src = ann.imageDataUrl;
            await new Promise((res, rej) => {
              tempImg.onload = res;
              tempImg.onerror = rej;
            });
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = tempImg.naturalWidth || tempImg.width;
            tempCanvas.height = tempImg.naturalHeight || tempImg.height;
            const tCtx = tempCanvas.getContext('2d');
            if (tCtx) {
              if (ann.filter === 'grayscale') tCtx.filter = 'grayscale(100%)';
              else if (ann.filter === 'sepia') tCtx.filter = 'sepia(100%)';
              else if (ann.filter === 'contrast') tCtx.filter = 'contrast(160%)';
              else if (ann.filter === 'invert') tCtx.filter = 'invert(100%)';

              if (ann.flipX || ann.flipY) {
                tCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
                tCtx.scale(ann.flipX ? -1 : 1, ann.flipY ? -1 : 1);
                tCtx.drawImage(tempImg, -tempCanvas.width / 2, -tempCanvas.height / 2);
              } else {
                tCtx.drawImage(tempImg, 0, 0);
              }
              finalDataUrl = tempCanvas.toDataURL('image/png');
            }
          } catch (_) {
            // fallback to original
          }
        }

        let embeddedImage;
        if (finalDataUrl.startsWith('data:image/png') || !finalDataUrl.startsWith('data:image/jpeg')) {
          embeddedImage = await pdfDoc.embedPng(finalDataUrl);
        } else {
          embeddedImage = await pdfDoc.embedJpg(finalDataUrl);
        }
        page.drawImage(embeddedImage, {
          x: ann.x,
          y: pdfY,
          width: ann.width,
          height: ann.height,
          opacity: ann.opacity ?? 1,
          rotate: degrees(ann.rotation || 0),
        });
      } catch (err) {
        throw new Error('Could not embed image.', { cause: err });
      }
    } else if (ann.type === 'signature' && ann.imageDataUrl) {
      try {
        const embeddedImage = await pdfDoc.embedPng(ann.imageDataUrl);
        page.drawImage(embeddedImage, {
          x: ann.x,
          y: pdfY,
          width: ann.width,
          height: ann.height,
        });
      } catch (err) {
        throw new Error('Could not embed signature.', { cause: err });
      }
    }
    page.pushOperators(popGraphicsState());
  }

  return await pdfDoc.save();
}
