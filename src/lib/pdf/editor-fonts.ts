import type { Annotation } from '@/types/pdf';
import type { PDFPageProxy } from 'pdfjs-dist';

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
  const stack: string[] = [];
  let id = '';
  for (let i = 0; i < list.fnArray.length; i++) {
    const op = list.fnArray[i];
    if (op === ops.save) stack.push(id);
    if (op === ops.restore) id = stack.pop() ?? '';
    if (op === ops.setFont) id = list.argsArray[i][0];
    if (op !== ops.showText || !id) continue;
    const chars = result.get(id) ?? new Map<string, string>();
    for (const glyph of list.argsArray[i][0] as (PdfGlyph | number)[]) {
      if (typeof glyph === 'number' || !glyph.isInFont || !glyph.fontChar ||
          !glyph.unicode || Array.from(glyph.unicode).length !== 1) continue;
      chars.set(glyph.unicode, glyph.fontChar);
    }
    result.set(id, chars);
  }
  return result;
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

export function activeFace(ann: Annotation) {
  const source = ann.sourceFont;
  if (source && source.family === ann.fontFamily && source.weight === ann.fontWeight &&
      source.style === ann.fontStyle && source.face.status === 'loaded') return source;
}

export function previewText(ann: Annotation, text: string) {
  const face = activeFace(ann);
  return face ? Array.from(text, char => face.glyphs.get(char) ?? char).join('') : text;
}

export function previewFamily(ann: Annotation) {
  const source = activeFace(ann);
  const family = JSON.stringify(ann.fontFamily || 'Arial');
  return (source ? source.face.family + ', ' : '') + family + ', sans-serif';
}
