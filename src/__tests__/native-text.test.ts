import { expect, it } from 'vitest';
import { PDFDocument, PDFName, StandardFonts } from 'pdf-lib';
import { extractPageTextItems, getPdfjs, pdfSource } from '../lib/pdf/pdfjs-loader';
import { applyAnnotationsToPdf } from '../lib/pdf/annotations';
import { nativeEdits } from '../lib/pdf/native-text';
import type { Annotation, DetectedTextItem } from '../types/pdf';

async function fixture() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([500, 600]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  page.node.Resources()!.set(PDFName.of('Font'), doc.context.obj({ F1: regular.ref, F2: bold.ref }));
  // Separate Tf and Tm objects, escaped delimiters, a horizontal rule and
  // adjacent font changes are typical of typeset documents.
  const data = String.raw`BT /F1 8.5 Tf ET
BT 1 0 0 1 45 500 Tm (Info \(test\) | 123) Tj T* ET
BT /F2 10.2 Tf ET
BT 1 0 0 1 45 475 Tm (SUMMARY) Tj T* ET
.55 w 45 472 m 440 472 l S
BT /F2 9.2 Tf ET
BT 1 0 0 1 45 440 Tm (Setup Hack Environment) Tj T* ET
BT /F1 9.2 Tf ET
BT 1 0 0 1 153.8912 440 Tm ( \227 Details) Tj T* ET
BT 1 0 0 1 47 410 Tm (\226) Tj T* ET
BT 1 0 0 1 57 410 Tm (List item) Tj T* ET`;
  page.node.set(PDFName.of('Contents'), doc.context.register(doc.context.flateStream(data)));
  return doc.save();
}

async function extract(bytes: Uint8Array) {
  const pdf = await getPdfjs();
  const task = pdf.getDocument({ ...pdfSource(bytes), fontExtraProperties: true });
  try {
    return await extractPageTextItems(bytes, 0, 1, 0, await task.promise, true);
  } finally {
    await task.destroy();
  }
}

function edit(section: DetectedTextItem, text: string): Annotation {
  return { ...section, text, type: 'text', pageIndex: 0, originalBox: { ...section, pageIndex: 0 } };
}

it('round-trips editable runs in the same fonts and positions without duplicate source text', async () => {
  const bytes = await fixture();
  const before = await extract(bytes);
  expect(before.map(s => s.text)).toEqual(['Info (test) | 123', 'SUMMARY', 'Setup Hack Environment', '— Details', '–', 'List item']);
  const changes = [edit(before[0], 'Info (test) | 1234'), edit(before[1], 'SUMMMARY'), edit(before[2], 'Setup HXack Environment')];
  const saved = await applyAnnotationsToPdf(bytes, changes);
  const after = await extract(saved);
  expect(after.map(s => s.text)).toEqual([...changes.map(s => s.text), '— Details', '–', 'List item']);
  for (const [i, section] of after.entries()) {
    const { x, y, fontSize, fontFamily, fontWeight } = before[i];
    expect(section).toMatchObject({ x, y, fontSize, fontFamily, fontWeight });
    expect(section.lines![0].native).toBeDefined();
  }
  expect(after[2].width).toBeCloseTo(before[2].width, 4);
  expect(after[2].x + after[2].width).toBeLessThan(after[3].x);
  const restored = await extract(await applyAnnotationsToPdf(saved, [edit(after[2], before[2].text)]));
  expect(restored[2].text).toBe(before[2].text);
  expect(restored[2].width).toBeCloseTo(before[2].width, 4);
  expect(restored[2].lines![0].native).toBeDefined();
});

it('keeps unsupported characters, layout changes and ambiguous spans out of native replacement', async () => {
  const bytes = await fixture();
  const [line] = await extract(bytes);
  const unchanged = edit(line, line.text);
  expect(await applyAnnotationsToPdf(bytes, [unchanged])).toBe(bytes);
  expect(nativeEdits(edit(line, '中文'))).toBeUndefined();
  expect(nativeEdits({ ...unchanged, x: 99 })).toBeUndefined();
  expect(nativeEdits(edit(line, 'Two\nlines'))).toBeUndefined();
  const injection = 'Text ) Tj ET ( remains text';
  const saved = await applyAnnotationsToPdf(bytes, [edit(line, injection)]);
  expect((await extract(saved))[0].text).toBe(injection);
});
