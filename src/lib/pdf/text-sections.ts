import { measureEditedText } from './editor-fonts';
import type { Annotation, DetectedTextItem, OriginalTextBox } from '@/types/pdf';

function sameStyle(a: DetectedTextItem, b: DetectedTextItem) {
  return a.sourceFont === b.sourceFont && a.fontFamily === b.fontFamily && a.fontStyle === b.fontStyle &&
    a.fontWeight === b.fontWeight && Math.abs(a.fontSize - b.fontSize) < 0.5;
}

// Join fragments on the same baseline, then follow aligned lines down the page.
// Searching by column avoids joining across a gutter in a two-column document.
export function textSections(items: DetectedTextItem[]) {
  const lines: DetectedTextItem[] = [];
  for (const source of [...items].sort((a, b) => Math.abs(a.y - b.y) < 2 ? a.x - b.x : a.y - b.y)) {
    const item = { ...source };
    const prev = lines.at(-1);
    const gap = prev ? item.x - prev.x - prev.width : Infinity;
    // List markers can be separate drawing operations with their own indent.
    if (prev && !prev.native && !item.native && !/^[•▪–—-]$/.test(prev.text) && sameStyle(prev, item) && Math.abs(prev.y - item.y) < 2 &&
        gap >= -1 && gap < item.fontSize * .85) {
      prev.text += (gap > item.fontSize * .14 && !/\s$/.test(prev.text) && !/^\s/.test(item.text) ? ' ' : '') + item.text;
      prev.width = item.x + item.width - prev.x;
    } else lines.push(item);
  }
  const sections: DetectedTextItem[] = [];
  for (const line of lines) {
    const section = sections.findLast(block => {
      const last = block.lines!.at(-1)!;
      const pitch = line.y - last.y;
      return sameStyle(block, line) && Math.abs(block.x - line.x) <= line.fontSize * .38 &&
        pitch >= line.fontSize * .92 && pitch <= line.fontSize * 1.58 &&
        (!block.lineHeight || Math.abs(block.lineHeight - pitch) < 1.2) &&
        !/^\s*(?:[•▪-]|\d+[.)])\s/.test(line.text) &&
        !lines.some(other => other !== line && Math.abs(other.y - line.y) < 2 &&
          other.x > line.x && other.x < line.x + Math.max(block.width, line.width));
    });
    if (!section) {
      sections.push({ ...line, lines: [line] });
      continue;
    }
    section.lines!.push(line);
    section.lineHeight = (line.y - section.y) / (section.lines!.length - 1);
    section.text += '\n' + line.text;
    section.width = Math.max(section.width, line.x + line.width - section.x);
    section.height = line.y + line.height - section.y;
  }
  return sections;
}

export function sameLayout(ann: Annotation, original: DetectedTextItem) {
  const box = ann.originalBox;
  return box && !ann.hidden && ann.x === box.x && ann.y === box.y &&
    ann.fontSize === original.fontSize && ann.fontFamily === original.fontFamily &&
    ann.fontWeight === original.fontWeight && ann.fontStyle === original.fontStyle &&
    (!ann.textAlign || ann.textAlign === 'left') &&
    (!ann.textDecoration || ann.textDecoration === 'none') && ann.color === box.sourceColor &&
    (!ann.backgroundColor || ann.backgroundColor === 'transparent');
}

export function keepsSourceLine(ann: Annotation, index: number, text: string | undefined) {
  const original = ann.originalBox?.lines?.[index];
  return !!original && !!text?.startsWith(original.text) && !!sameLayout(ann, original);
}

// Both the canvas and the exported PDF must cover exactly the same source span.
// Split in whitespace, never through the middle of a glyph or a ligature.
export function lineEdit(ann: Annotation, index: number, text: string | undefined) {
  const source = ann.originalBox?.lines?.[index];
  const full = { text: text ?? '', offset: 0, mask: source };
  if (!source || text === undefined || !sameLayout(ann, source)) return full;
  const origin = source.x - ann.x;
  if (text.startsWith(source.text)) {
    return { text: text.slice(source.text.length), offset: origin + source.width, mask: undefined };
  }
  let start = 0, left = 0, maskStart = 0;
  let end = text.length, right = source.width;
  const breaks = source.breaks ?? [];
  for (const stop of breaks) {
    if (!text.startsWith(source.text.slice(0, stop.index))) break;
    start = stop.index;
    left = stop.x;
    maskStart = stop.gap;
  }
  // Keep the trailing words in the PDF when the edit fits their original
  // spacing. Longer or shorter replacements must let the following words move.
  for (const stop of breaks) {
    if (stop.index <= start) continue;
    const suffix = source.text.slice(stop.index);
    if (text.length - suffix.length <= start || !text.endsWith(suffix)) continue;
    const candidate = text.slice(start, text.length - suffix.length);
    const width = measureEditedText(ann, candidate);
    if (width !== undefined && Math.abs(width - (stop.x - left)) < source.fontSize * .08) {
      end = text.length - suffix.length;
      right = stop.gap;
      break;
    }
  }
  return {
    text: text.slice(start, end), offset: origin + left,
    mask: { ...source, x: source.x + maskStart, width: right - maskStart },
  };
}

export function replacement(ann: Annotation, index: number, text: string) {
  const { text: value, offset } = lineEdit(ann, index, text);
  return { text: value, offset };
}

export function sourceMasks(ann: Annotation): OriginalTextBox[] {
  const box = ann.originalBox;
  if (!box) return [];
  if (!box.lines) return [box];
  const lines = ann.text?.split('\n') ?? [];
  return box.lines.flatMap((source, i) => {
    const { mask } = lineEdit(ann, i, lines[i]);
    if (!mask) return [];
    const left = mask.x === source.x ? 1 : 0;
    const right = mask.x + mask.width >= source.x + source.width - .01 ? 1 : 0;
    return [{ ...mask, x: mask.x - left, width: mask.width + left + right,
      pageIndex: box.pageIndex, backgroundColor: box.backgroundColor }];
  });
}
