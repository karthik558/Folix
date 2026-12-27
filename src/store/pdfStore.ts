import { create } from 'zustand';
import { Annotation, FormFieldItem, RedactionArea, ElectronicSignature } from '@/types/pdf';
import { getPdfMetadata } from '@/lib/pdf/core';
import { useWorkspaceStore } from './workspaceStore';

export type EditorTool =
  | 'select'
  | 'link'
  | 'comment'
  | 'hand'
  | 'text'
  | 'draw'
  | 'highlight'
  | 'rectangle'
  | 'stamp'
  | 'signature'
  | 'redact'
  | 'form';

interface EditorHistorySnapshot {
  signatures: ElectronicSignature[];
  annotations: Annotation[];
  redactions: RedactionArea[];
}

interface PdfStoreState {
  pdfBytes: Uint8Array | null;
  fileName: string;
  fileSize: number;
  pageCount: number;
  currentPage: number;
  zoom: number;
  rotation: number;
  activeTool: EditorTool;
  annotations: Annotation[];
  formFields: FormFieldItem[];
  redactions: RedactionArea[];
  signatures: ElectronicSignature[];
  thumbnails: string[];
  isLoading: boolean;
  isSaving: boolean;
  selectedItemId: string | null;
  draft: Annotation | null;
  history: EditorHistorySnapshot[];
  historyIndex: number;

  // Actions
  remapPages: (order: (number | null)[]) => void;
  loadDocument: (bytes: Uint8Array, fileName: string, preserveState?: boolean) => Promise<void>;
  setSelectedItemId: (id: string | null) => void;
  setCurrentPage: (page: number) => void;
  setZoom: (zoom: number) => void;
  setRotation: (rotation: number) => void;
  setActiveTool: (tool: EditorTool) => void;
  setThumbnails: (thumbnails: string[]) => void;
  setThumbnailForPage: (index: number, dataUrl: string) => void;
  
  // Annotations
  addAnnotation: (annotation: Annotation) => void;
  updateAnnotation: (id: string, updates: Partial<Annotation>) => void;
  deleteAnnotation: (id: string) => void;

  // Redactions
  addRedaction: (redaction: RedactionArea) => void;
  updateRedaction: (id: string, updates: Partial<RedactionArea>) => void;
  deleteRedaction: (id: string) => void;
  clearRedactions: () => void;

  // Signatures
  addSignature: (signature: ElectronicSignature) => void;
  updateSignature: (id: string, updates: Partial<ElectronicSignature>) => void;
  deleteSignature: (id: string) => void;

  // Form Fields
  setFormFields: (fields: FormFieldItem[]) => void;
  updateFormFieldValue: (name: string, value: string | boolean) => void;

  // History
  undo: () => void;
  redo: () => void;
  pushHistory: () => void;

  reset: () => void;
}

export const usePdfStore = create<PdfStoreState>((set, get) => ({
  pdfBytes: null,
  fileName: 'Untitled.pdf',
  fileSize: 0,
  pageCount: 0,
  currentPage: 1,
  zoom: 1.0,
  rotation: 0,
  activeTool: 'select',
  selectedItemId: null, draft: null,
  annotations: [],
  formFields: [],
  redactions: [],
  signatures: [],
  thumbnails: [],
  isLoading: false,
  isSaving: false,
  history: [{ annotations: [], redactions: [], signatures: [] }],
  historyIndex: 0,

  setSelectedItemId: (id: string | null) => set(state => ({ selectedItemId: id, draft: state.draft?.id === id ? state.draft : null })),

  remapPages: (order) => {
    const remap = <T extends { id: string; pageIndex: number }>(items: T[]) =>
      order.flatMap((old, pageIndex) => items.filter(item => item.pageIndex === old).map(item => ({
        ...item, pageIndex,
        id: item.id.replace(/^txt_\d+_/, 'txt_' + pageIndex + '_') + (order.indexOf(old) === pageIndex || item.id.startsWith('txt_') ? '' : '_copy_' + pageIndex),
      })));
    const state = get();
    const snapshot = { annotations: remap(state.annotations), signatures: remap(state.signatures), redactions: remap(state.redactions) };
    set({ ...snapshot, selectedItemId: null, draft: null, history: [snapshot], historyIndex: 0 });
  },

  loadDocument: async (bytes: Uint8Array, fileName: string, preserveState = false) => {
    if (!bytes || bytes.byteLength === 0) {
      set({
        pdfBytes: null,
        fileName: '',
        fileSize: 0,
        pageCount: 0,
        currentPage: 1,
        selectedItemId: null, draft: null,
        annotations: [],
        redactions: [],
        signatures: [],
        thumbnails: [],
        history: [{ annotations: [], redactions: [], signatures: [] }],
        historyIndex: 0,
        isLoading: false,
      });
      return;
    }
    set({ isLoading: true });
    try {
      const safeBytes = new Uint8Array(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
      );
      const meta = await getPdfMetadata(safeBytes);
      if (meta.isEncrypted) throw new Error('Use Unlock PDF with the current password before editing.');
      const prevPage = get().currentPage || 1;
      set({
        pdfBytes: safeBytes,
        selectedItemId: null, draft: null,
        fileName,
        fileSize: safeBytes.byteLength,
        pageCount: meta.pageCount,
        currentPage: preserveState ? Math.min(prevPage, meta.pageCount) : 1,
        zoom: preserveState ? get().zoom : 1.0,
        rotation: preserveState ? get().rotation : 0,
        annotations: preserveState ? get().annotations : [],
        redactions: preserveState ? get().redactions : [],
        signatures: preserveState ? get().signatures : [],
        thumbnails: new Array(meta.pageCount).fill(''),
        history: preserveState ? get().history : [{ annotations: [], redactions: [], signatures: [] }],
        historyIndex: preserveState ? get().historyIndex : 0,
        isLoading: false,
      });

      useWorkspaceStore.getState().updateActiveTabTitle(fileName, false);

    } catch (e) {
      set({ isLoading: false });
      throw e;
    }
  },

  setCurrentPage: (page: number) => {
    const { pageCount } = get();
    if (page >= 1 && page <= pageCount) {
      set({ currentPage: page });
    }
  },

  setZoom: (zoom: number) => {
    set({ zoom: Math.max(0.25, Math.min(zoom, 3.5)) });
  },

  setRotation: (rotation: number) => {
    set({ rotation: (rotation + 360) % 360 });
  },

  setActiveTool: (activeTool: EditorTool) => {
    set({ activeTool });
  },

  setThumbnails: (thumbnails: string[]) => {
    set({ thumbnails });
  },

  setThumbnailForPage: (index: number, dataUrl: string) => {
    const thumbs = [...get().thumbnails];
    thumbs[index] = dataUrl;
    set({ thumbnails: thumbs });
  },

  pushHistory: () => {
    const { annotations, redactions, history, historyIndex } = get();
    const newHistory = history.slice(Math.max(0, historyIndex - 99), historyIndex + 1);
    newHistory.push({
      signatures: get().signatures,
      annotations,
      redactions,
    });
    set({ history: newHistory, historyIndex: newHistory.length - 1 });
  },

  addAnnotation: (annotation: Annotation) => {
    set((state) => ({
      annotations: [...state.annotations, annotation],
    }));
    get().pushHistory();
  },

  updateAnnotation: (id: string, updates: Partial<Annotation>) => {
    set((state) => ({
      draft: null,
      annotations: state.draft?.id === id
        ? [...state.annotations, { ...state.draft, ...updates }]
        : state.annotations.map((a) => (a.id === id ? { ...a, ...updates } : a)),
    }));
    get().pushHistory();
  },

  deleteAnnotation: (id: string) => {
    if (get().draft?.id === id) {
      get().updateAnnotation(id, { hidden: true, text: '' });
      return;
    }
    set((state) => ({
      annotations: state.annotations.flatMap(a => a.id !== id ? [a]
        : a.originalBox ? [{ ...a, hidden: true, text: '' }] : []),
    }));
    get().pushHistory();
  },

  addRedaction: (redaction: RedactionArea) => {
    set((state) => ({
      redactions: [...state.redactions, redaction],
    }));
    get().pushHistory();
  },

  updateRedaction: (id: string, updates: Partial<RedactionArea>) => {
    set((state) => ({
      redactions: state.redactions.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
    get().pushHistory();
  },

  deleteRedaction: (id: string) => {
    set((state) => ({
      redactions: state.redactions.filter((r) => r.id !== id),
    }));
    get().pushHistory();
  },

  clearRedactions: () => {
    set({ redactions: [] });
    get().pushHistory();
  },

  addSignature: (signature: ElectronicSignature) => {
    set((state) => ({
      signatures: [...state.signatures, signature],
    }));
    get().pushHistory();
  },

  updateSignature: (id: string, updates: Partial<ElectronicSignature>) => {
    set((state) => ({
      signatures: state.signatures.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
    get().pushHistory();
  },

  deleteSignature: (id: string) => {
    set((state) => ({
      signatures: state.signatures.filter((s) => s.id !== id),
    }));
    get().pushHistory();
  },

  setFormFields: (formFields: FormFieldItem[]) => {
    set({ formFields });
  },

  updateFormFieldValue: (name: string, value: string | boolean) => {
    set((state) => ({
      formFields: state.formFields.map((f) => (f.name === name ? { ...f, value } : f)),
    }));
  },

  undo: () => {
    const { historyIndex, history } = get();
    if (historyIndex > 0) {
      const prev = history[historyIndex - 1];
      set({
        signatures: prev.signatures,
        annotations: prev.annotations,
        redactions: JSON.parse(JSON.stringify(prev.redactions)),
        historyIndex: historyIndex - 1,
      });
    }
  },

  redo: () => {
    const { historyIndex, history } = get();
    if (historyIndex < history.length - 1) {
      const next = history[historyIndex + 1];
      set({
        signatures: next.signatures,
        annotations: next.annotations,
        redactions: JSON.parse(JSON.stringify(next.redactions)),
        historyIndex: historyIndex + 1,
      });
    }
  },

  reset: () => {
    set({
      pdfBytes: null,
      selectedItemId: null, draft: null,
      fileName: 'Untitled.pdf',
      fileSize: 0,
      pageCount: 0,
      currentPage: 1,
      zoom: 1.0,
      rotation: 0,
      activeTool: 'select',
      annotations: [],
      formFields: [],
      redactions: [],
      signatures: [],
      thumbnails: [],
      isLoading: false,
      isSaving: false,
      history: [{ annotations: [], redactions: [], signatures: [] }],
      historyIndex: 0,
    });
  },
}));
