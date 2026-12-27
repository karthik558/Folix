import { expect, it } from 'vitest';
import { textSections, keepsSourceLine } from '../lib/pdf/text-sections';
import { usePdfStore } from '../store/pdfStore';
import type { Annotation } from '../types/pdf';

const line = (text: string, x: number, y: number) => ({
  id: text, text, x, y, width: 120, height: 12, fontSize: 12, fontFamily: 'Times New Roman',
});

it('groups compatible text down each column without absorbing a heading or a new paragraph', () => {
  const blocks = textSections([
    { ...line('Title', 20, 6), fontWeight: 'bold' },
    line('First', 20, 22), line('Other', 210, 22),
    line('Second', 20, 37), line('Column', 210, 37),
    line('Next', 20, 70),
  ]);
  expect(blocks.map(block => block.text)).toEqual(['Title', 'First\nSecond', 'Other\nColumn', 'Next']);
  expect(blocks[1].lineHeight).toBe(15);
});

it('leaves source lines untouched until the section is changed and supports undo and close', () => {
  const [block] = textSections([line('First', 20, 22), line('Second', 20, 37)]);
  const draft: Annotation = {
    ...block, type: 'text', pageIndex: 0,
    originalBox: { ...block, pageIndex: 0 },
  };
  const store = usePdfStore;
  store.getState().reset();
  store.setState({ draft, selectedItemId: draft.id });
  expect(store.getState().annotations).toHaveLength(0);
  store.getState().updateAnnotation(draft.id, { text: 'New\nSecond' });
  const [edited] = store.getState().annotations;
  expect(keepsSourceLine(edited, 0, 'New')).toBe(false);
  expect(keepsSourceLine(edited, 1, 'Second')).toBe(true);
  store.getState().undo();
  expect(store.getState().annotations).toHaveLength(0);
  store.getState().reset();
  expect(store.getState()).toMatchObject({ selectedItemId: null, draft: null, historyIndex: 0 });
});

it('preserves the exact source prefix when more text is typed on a line', async () => {
  const { replacement } = await import('../lib/pdf/text-sections');
  const [block] = textSections([line('Invoice', 42, 22)]);
  const edited: Annotation = {
    ...block, type: 'text', pageIndex: 0, text: 'Invoice 123',
    originalBox: { ...block, pageIndex: 0 },
  };
  expect(replacement(edited, 0, edited.text!)).toEqual({ text: ' 123', offset: 120 });
  expect(replacement({ ...edited, fontWeight: 'bold' }, 0, edited.text!))
    .toEqual({ text: 'Invoice 123', offset: 0 });
});

it('covers only the changed surname and keeps the original first name in place', async () => {
  const { replacement, sourceMasks } = await import('../lib/pdf/text-sections');
  const [block] = textSections([line('FIRST LAST', 30, 25)]);
  block.lines![0].breaks = [{ index: 6, x: 70, gap: 67 }];
  const edited: Annotation = {
    ...block, type: 'text', pageIndex: 0, text: 'FIRST NEW',
    originalBox: { ...block, pageIndex: 0 },
  };
  expect(replacement(edited, 0, edited.text!)).toEqual({ text: 'NEW', offset: 70 });
  expect(sourceMasks(edited)).toMatchObject([{ x: 97, width: 54 }]);
  expect(sourceMasks({ ...edited, text: block.text })).toEqual([]);
  expect(sourceMasks({ ...edited, fontFamily: 'Georgia' })).toMatchObject([{ x: 29, width: 122 }]);
});

it('recognizes subset and PostScript family names without substituting Arial', async () => {
  const { pdfFontFamily } = await import('../lib/pdf/editor-fonts');
  expect(pdfFontFamily('ABCDEF+Montserrat-Bold', 'sans-serif')).toBe('Montserrat');
  expect(pdfFontFamily('TimesNewRomanPS-BoldItalicMT', 'serif')).toBe('Times New Roman');
  expect(pdfFontFamily('ABCDEF+LiberationSerif-Regular', 'serif')).toBe('Liberation Serif');
});
