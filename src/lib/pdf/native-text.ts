import {
  PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFString,
  StandardFontEmbedder, StandardFonts, decodePDFRawStream, type PDFPage,
} from 'pdf-lib';
import type { Annotation, DetectedTextItem } from '@/types/pdf';
import { sameLayout } from './text-sections';

// A source span is valid only for the original, unmodified page stream.
interface Run {
  start: number;
  end: number;
  original: string;
  font: StandardFonts;
  size: number;
  x: number;
  y: number;
  text: string;
  leading: string;
  trailing: string;
  spacing: number;
  scale: number;
}
export interface NativeLine extends Run {
  limit: number;
}
export interface NativePatch {
  run: NativeLine;
  command: string;
  width: number;
  spacing: number;
  scale: number;
}

const fonts = new Map<StandardFonts, StandardFontEmbedder>();
function face(name: StandardFonts) {
  if (!fonts.has(name)) fonts.set(name, StandardFontEmbedder.for(String(name) as Parameters<typeof StandardFontEmbedder.for>[0]));
  return fonts.get(name)!;
}

// Tj advances glyphs individually, without the pair kerning applied by
// widthOfTextAtSize(string). Use the actual WinAnsi advances.
function advance(font: StandardFonts, size: number, text: string) {
  const f = face(font);
  let total = 0;
  for (const char of text) total += f.widthOfTextAtSize(char, size);
  return total;
}

function contents(page: PDFPage) {
  const source = page.node.Contents();
  const stream = source instanceof PDFArray && source.size() === 1 ? source.lookup(0) : source;
  if (!(stream instanceof PDFRawStream)) return;
  const bytes = decodePDFRawStream(stream).decode();
  if (bytes.length > 4_000_000) return;
  let result = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return result;
}

function fontResources(page: PDFPage) {
  const dict = page.node.Resources()?.lookup(PDFName.of('Font'));
  const result = new Map<string, StandardFonts>();
  if (!(dict instanceof PDFDict)) return result;
  for (const [key, ref] of dict.entries()) {
    const f = page.doc.context.lookup(ref);
    if (!(f instanceof PDFDict) || f.get(PDFName.of('Subtype'))?.toString() !== '/Type1' ||
        f.get(PDFName.of('Encoding'))?.toString() !== '/WinAnsiEncoding' ||
        ['Widths', 'ToUnicode', 'FontDescriptor'].some(k => f.has(PDFName.of(k)))) continue;
    const name = f.get(PDFName.of('BaseFont'))?.toString().slice(1) as StandardFonts;
    if (Object.values(StandardFonts).includes(name) && /^(Helvetica|Times|Courier)/.test(name)) {
      result.set(key.toString(), name);
    }
  }
  return result;
}

// Lex complete tokens so a parenthesis, a comment, or text that looks like
// an operator cannot redirect an edit. Decline complex graphics/text states.
function indexPage(page: PDFPage): Run[] {
  const fonts = fontResources(page);
  const crop = page.getCropBox();
  if (!fonts.size || page.getRotation().angle || crop.x || crop.y) return [];
  const data = contents(page);
  if (!data) return [];
  const runs: Run[] = [];
  const decoder = new TextDecoder('windows-1252');
  const token = /\s+|%[^\r\n]*|\((?:\\[\s\S]|[^()\\])*\)|\[[\d.\s+-]*\]|<[\da-fA-F\s]*>|\/[\w.+-]+|[+-]?(?:\d+\.?\d*|\.\d+)|[a-zA-Z]+\*?/y;
  const args: string[] = [];
  let operandStart = 0;
  let font: StandardFonts | undefined, size = 0, spacing = 0, scale = 100, inText = false;
  let matrix: number[] | undefined;
  const stack: { font?: StandardFonts; size: number; spacing: number; scale: number }[] = [];
  while (token.lastIndex < data.length) {
    const match = token.exec(data);
    if (!match) return [];
    const t = match[0];
    if (/^[\s%]/.test(t)) continue;
    if (!/^[a-zA-Z]/.test(t)) {
      if (!args.length) operandStart = match.index;
      args.push(t);
      continue;
    }
    if (t === 'q') stack.push({ font, size, spacing, scale });
    else if (t === 'Q') {
      if (!stack.length) return [];
      ({ font, size, spacing, scale } = stack.pop()!);
    } else if (t === 'BT' || t === 'ET') {
      inText = t === 'BT';
      matrix = undefined;
    } else if (t === 'Tf') {
      font = fonts.get(args[0]);
      size = Number(args[1]);
    } else if (t === 'Tm') matrix = args.map(Number);
    else if (t === 'Tc') spacing = Number(args[0]);
    else if (t === 'Tz') scale = Number(args[0]);
    else if (t === 'T*' || t === 'Td' || t === 'TD') matrix = undefined;
    else if (t === 'Tj') {
      const raw = args[0];
      if (inText && font && size > 0 && scale > 0 && matrix?.length === 6 && matrix.slice(0, 4).join() === '1,0,0,1' &&
          args.length === 1 && /^[<(]/.test(raw) && /^\s*(?:[-.\d]+\s+T[cz]\s*)*(?:T\*\s*)?ET\b/.test(data.slice(token.lastIndex, token.lastIndex + 64))) {
        const value = raw.slice(1, -1);
        const bytes = raw[0] === '(' ? PDFString.of(value).asBytes() : PDFHexString.of(value.replace(/\s/g, '')).asBytes();
        const decoded = decoder.decode(bytes);
        const text = decoded.trim();
        const start = operandStart;
        if (text && start >= 0) runs.push({
          start, end: token.lastIndex, original: data.slice(start, token.lastIndex),
          x: matrix[4], y: crop.height - matrix[5], font, size, text, spacing, scale,
          leading: decoded.slice(0, decoded.indexOf(text)), trailing: decoded.slice(decoded.indexOf(text) + text.length),
        });
      }
      matrix = undefined;
    } else if (t === 'cm' && args.map(Number).join() === '1,0,0,1,0,0') {
      // Identity transform.
    } else if (!/^(TL|rg|RG|g|G|k|K|w|d|J|j|M|m|l|c|h|re|S|s|n|f|F|f\*|B|B\*|Do)$/.test(t)) return [];
    args.length = 0;
  }
  return runs;
}

const indices = new WeakMap<Uint8Array, Promise<PDFDocument>>();
export async function bindNativeLines(bytes: Uint8Array, page: number, items: DetectedTextItem[], pageWidth: number) {
  try {
    if (!indices.has(bytes)) indices.set(bytes, PDFDocument.load(bytes, { updateMetadata: false }));
    const doc = await indices.get(bytes)!;
    const runs = indexPage(doc.getPage(page));
    if (!runs.length) return items;
    // PDF.js can join separately positioned list markers to the following
    // phrase. Recover both origins before grouping the paragraph.
    const lines = items.flatMap(row => {
      const bullet = /^([•▪–—-])\s+(.+)$/.exec(row.text);
      if (!bullet) return [row];
      const baseline = row.y + (row.baseline ?? 0);
      const near = runs.filter(run => Math.abs(run.y - baseline) < .01 && Math.abs(run.size - row.fontSize) < .001);
      const marker = near.find(run => run.text === bullet[1] && Math.abs(run.x - row.x) < .01);
      const body = near.find(run => run.text === bullet[2] && run.x > row.x && run.x < row.x + row.width);
      if (!marker || !body || marker.font !== body.font) return [row];
      return [
        { ...row, id: row.id + '_marker', text: marker.text, width: advance(marker.font, marker.size, marker.text) },
        { ...row, x: body.x, text: body.text, width: row.width - (body.x - row.x) },
      ];
    });
    for (const row of lines) {
      const baseline = row.y + (row.baseline ?? 0);
      const matches = runs.filter(r => r.text === row.text && Math.abs(r.size - row.fontSize) < .001 &&
        Math.abs(r.y - baseline) < .01 &&
        Math.abs(r.x + (advance(r.font, r.size, r.leading) + r.leading.length * r.spacing) * r.scale / 100 - row.x) < .02);
      if (matches.length !== 1) continue;
      const run = matches[0];
      const next = lines.filter(other => other.x > row.x &&
        Math.abs(other.y + (other.baseline ?? 0) - baseline) < row.fontSize * .4);
      const right = Math.min(pageWidth, ...next.map(other => other.x - Math.min(row.fontSize * .28, other.x - row.x - row.width)));
      row.native = { ...run, limit: Math.max(row.width, right - row.x) };
    }
    return lines;
  } catch {
    // Unsupported streams continue through the visual editor.
    return items;
  }
}

export function nativeEdits(ann: Annotation): NativePatch[] | undefined {
  const rows = ann.originalBox?.lines;
  const values = ann.text?.split('\n');
  if (!rows || !values || values.length !== rows.length || ann.type !== 'text' || ann.href) return;
  const edits: NativePatch[] = [];
  for (const [i, row] of rows.entries()) {
    if (!sameLayout(ann, row)) return;
    const text = values[i];
    if (text === row.text) continue;
    const run = row.native;
    if (!run) return;
    const f = face(run.font);
    if (!Array.from(text).every(c => f.encoding.canEncodeUnicodeCodePoint(c.codePointAt(0)!))) return;
    const natural = advance(run.font, run.size, text);
    // Preserve the font size and glyph shapes. Tighten tracking only when
    // necessary to keep a neighboring run (e.g. a dash) fixed in place.
    const gaps = Math.max(0, text.length - 1);
    const spacing = gaps && natural > run.limit
      ? Math.max(-run.size * .04, (run.limit - natural) / gaps) : 0;
    // Beyond the tracking limit, scale horizontally instead of stacking
    // letters on top of each other. Restore the previous state before ET.
    const width = natural + spacing * gaps;
    const scale = width > run.limit + .0001 ? 100 * run.limit / width : 100;
    const encoded = f.encodeText(run.leading + text + run.trailing);
    let command = `${encoded} Tj`;
    if (spacing !== run.spacing) command = `${spacing.toFixed(6)} Tc ${command} ${run.spacing} Tc`;
    if (scale !== run.scale) command = `${scale.toFixed(6)} Tz ${command} ${run.scale} Tz`;
    edits.push({ run, command, width: width * scale / 100, spacing, scale });
  }
  return edits;
}

export function patchNativePage(page: PDFPage, patches: NativePatch[]) {
  let data = contents(page);
  if (data === undefined) throw new Error('Source page changed during editing.');
  for (const { run, command } of [...patches].sort((a, b) => b.run.start - a.run.start)) {
    if (data.slice(run.start, run.end) !== run.original) throw new Error('Text source changed during editing.');
    data = data.slice(0, run.start) + command + data.slice(run.end);
  }
  const context = page.doc.context;
  const stream = context.flateStream(Uint8Array.from(data, char => char.charCodeAt(0)));
  page.node.set(PDFName.of('Contents'), context.register(stream));
}

export async function previewPage(bytes: Uint8Array, index: number, patches: NativePatch[]) {
  const source = await indices.get(bytes) ?? await PDFDocument.load(bytes);
  const preview = await PDFDocument.create();
  const [page] = await preview.copyPages(source, [index]);
  preview.addPage(page);
  patchNativePage(page, patches);
  return preview.save();
}
