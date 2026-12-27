import type { Annotation, DetectedTextItem } from '@/types/pdf';
import type { PDFPageProxy } from 'pdfjs-dist';

// PDF font names often use a six-letter subset tag and a PostScript style
// suffix. Keep the family available for new glyphs absent from that subset.
export function pdfFontFamily(raw: string, generic: string) {
  const name = raw.replace(/^[A-Z]{6}\+/, '').replace(/MT$/, '')
    .replace(/[-, ]?(?:regular|bolditalic|boldoblique|italic|oblique|bold|roman|medium|semibold)$/i, '')
    .replace(/PS$/, '');
  if (/^Times(?:New(?:Roman)?)?$/i.test(name)) return 'Times New Roman';
  if (/^Courier(?:New)?$/i.test(name)) return 'Courier New';
  if (/^Arial$/i.test(name)) return 'Arial';
  if (/^HelveticaNeue$/i.test(name)) return 'Helvetica Neue';
  if (/^Liberation(Sans|Serif|Mono)$/i.test(name)) return name.replace('Liberation', 'Liberation ');
  if (name && !/^g_d\d+_f\d+$/.test(name)) return name;
  return generic === 'serif' ? 'Times New Roman' : /mono/i.test(generic) ? 'Courier New' : 'Arial';
}

export interface EditorFace {
  face: FontFace;
  glyphs: Map<string, string>;
  family: string;
  weight: string;
  style: string;
}

interface PdfGlyph {
  fontChar: string;
  unicode: string;
  isInFont: boolean;
}

// PDF.js may encode embedded subsets in the private-use area. Only map
// characters actually observed in this font's text operators.
export async function pageGlyphs(page: PDFPageProxy, ops: typeof import('pdfjs-dist').OPS) {
  const result = new Map<string, Map<string, string>>();
  const list = await page.getOperatorList();
  const hidden = new Set<string>();
  const visible = new Set<string>();
  const stack: { id: string; alpha: number; mode: number }[] = [];
  let id = '', alpha = 1, mode = 0;
  for (let i = 0; i < list.fnArray.length; i++) {
    const op = list.fnArray[i];
    if (op === ops.save) stack.push({ id, alpha, mode });
    if (op === ops.restore && stack.length) ({ id, alpha, mode } = stack.pop()!);
    if (op === ops.setTextRenderingMode) mode = list.argsArray[i][0];
    if (op === ops.setGState) {
      for (const [key, value] of list.argsArray[i][0]) if (key === 'ca') alpha = value;
    }
    if (op === ops.setFont) id = list.argsArray[i][0];
    if (op !== ops.showText || !id) continue;
    // A searchable scan can contain an invisible proxy font with completely
    // different metrics from the ink. Never treat it as the visible font.
    if ((mode & 3) === 3 || ((mode & 3) === 0 && alpha === 0)) {
      hidden.add(id);
      continue;
    }
    visible.add(id);
    const chars = result.get(id) ?? new Map<string, string>();
    for (const glyph of list.argsArray[i][0] as (PdfGlyph | number)[]) {
      if (typeof glyph === 'number' || !glyph.isInFont || !glyph.fontChar ||
          !glyph.unicode || Array.from(glyph.unicode).length !== 1) continue;
      chars.set(glyph.unicode, glyph.fontChar);
    }
    result.set(id, chars);
  }
  for (const font of visible) hidden.delete(font);
  return { glyphs: result, hidden };
}

export function editorFace(id: string, data: Uint8Array, glyphs: Map<string, string>,
  family: string, weight: string, style: string): EditorFace | undefined {
  if (typeof FontFace === 'undefined' || !glyphs.size) return;
  try {
    const face = new FontFace('Folix_' + id, new Uint8Array(data), { weight, style });
    if (face.status === 'error') return;
    return { face, glyphs, family, weight, style };
  } catch {
    return;
  }
}

export function activeFace(ann: Annotation | DetectedTextItem) {
  const source = ann.sourceFont;
  if (source && source.family === ann.fontFamily && source.weight === ann.fontWeight &&
      source.style === ann.fontStyle && source.face.status === 'loaded') return source;
}

export function previewText(ann: Annotation | DetectedTextItem, text: string) {
  const face = activeFace(ann);
  return face ? Array.from(text, char => face.glyphs.get(char) ?? char).join('') : text;
}

export function previewFamily(ann: Annotation | DetectedTextItem) {
  const source = activeFace(ann);
  const family = JSON.stringify(ann.fontFamily || 'Arial');
  const fallback = /Serif|Times|Garamond|Cambria|Georgia/i.test(family) ? '"Times New Roman", serif'
    : /Mono|Courier/i.test(family) ? '"Courier New", monospace' : 'Arial, sans-serif';
  return (source ? source.face.family + ', ' : '') + family + ', ' + fallback;
}

let measurement: CanvasRenderingContext2D | null;
export function measureEditedText(item: Annotation | DetectedTextItem, text: string) {
  if (typeof document === 'undefined') return;
  measurement ??= document.createElement('canvas').getContext('2d');
  if (!measurement) return;
  measurement.font = `${item.fontStyle || 'normal'} ${item.fontWeight || 'normal'} ${item.fontSize}px ${previewFamily(item)}`;
  return measurement.measureText(previewText(item, text)).width;
}

// Calibrate the browser's advances to the actual width of the PDF run.
// Only split where the rendered source has a clear gap.
export function sourceBreaks(row: DetectedTextItem, ctx: CanvasRenderingContext2D, ratio: number) {
  const width = measureEditedText(row, row.text);
  if (!width || row.text.length > 2048 || !/\S\s+\S/.test(row.text) || /[\u0590-\u08ff]/.test(row.text)) return;
  const start = Math.floor(row.x * ratio);
  const count = Math.ceil(row.width * ratio);
  if (count < 1 || count > ctx.canvas.width) return;
  const pixels = ctx.getImageData(start, Math.floor(row.y * ratio), count, Math.max(1, Math.floor(row.height * ratio)));
  const stops = [];
  for (const match of row.text.matchAll(/\s+(?=\S)/g)) {
    const index = match.index + match[0].length;
    const x = (measureEditedText(row, row.text.slice(0, index)) ?? 0) * row.width / width;
    const space = (measureEditedText(row, match[0]) ?? 0) * row.width / width;
    const mid = Math.round((row.x + x - space / 2) * ratio) - start;
    if (mid <= 0 || mid >= count) continue;
    let clear = true;
    for (let y = 1; y < pixels.height && clear; y++) {
      for (let c = 0; c < 3; c++) {
        if (Math.abs(pixels.data[(y * count + mid) * 4 + c] - pixels.data[mid * 4 + c]) > 24) clear = false;
      }
    }
    if (clear) stops.push({ index, x, gap: (start + mid) / ratio - row.x });
  }
  return stops;
}
