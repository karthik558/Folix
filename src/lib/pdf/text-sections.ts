import type { DetectedTextItem } from '@/types/pdf';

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
    if (prev && sameStyle(prev, item) && Math.abs(prev.y - item.y) < 2 &&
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

// Keep untouched lines as the original PDF glyphs, including embedded fonts.
export function keepsSourceLine(ann: import('@/types/pdf').Annotation, index: number, text: string | undefined) {
  const box = ann.originalBox;
  const original = box?.lines?.[index];
  return !!original && !!box && !ann.hidden && !!text?.startsWith(original.text) &&
    ann.x === box.x && ann.y === box.y && ann.fontSize === original.fontSize &&
    ann.fontFamily === original.fontFamily && ann.fontWeight === original.fontWeight &&
    ann.fontStyle === original.fontStyle && (!ann.textAlign || ann.textAlign === 'left') &&
    (!ann.textDecoration || ann.textDecoration === 'none') && ann.color === box.sourceColor &&
    (!ann.backgroundColor || ann.backgroundColor === 'transparent');
}

// Appending text should leave the original prefix exactly where it was.
export function replacement(ann: import('@/types/pdf').Annotation, index: number, text: string) {
  const source = ann.originalBox?.lines?.[index];
  if (source && keepsSourceLine(ann, index, text)) {
    return { text: text.slice(source.text.length), offset: source.x - ann.x + source.width };
  }
  return { text, offset: 0 };
}
