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
