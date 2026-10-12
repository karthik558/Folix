import { create } from 'zustand';
import { Annotation, FormFieldItem, RedactionArea, ElectronicSignature } from '@/types/pdf';
import { getPdfMetadata } from '@/lib/pdf/core';
import { generateAllThumbnails } from '@/lib/pdf/pdfjs-loader';
import { useWorkspaceStore } from './workspaceStore';

export type EditorTool =
  | 'select'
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
  history: EditorHistorySnapshot[];
  historyIndex: number;

  // Actions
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
  selectedItemId: null,
  annotations: [],
  formFields: [],
  redactions: [],
  signatures: [],
  thumbnails: [],
  isLoading: false,
  isSaving: false,
  history: [{ annotations: [], redactions: [] }],
  historyIndex: 0,

  setSelectedItemId: (id: string | null) => set({ selectedItemId: id }),

  loadDocument: async (bytes: Uint8Array, fileName: string, preserveState = false) => {
    if (!bytes || bytes.byteLength === 0) {
      set({
        pdfBytes: null,
        fileName: '',
        fileSize: 0,
        pageCount: 0,
        currentPage: 1,
        selectedItemId: null,
        annotations: [],
        redactions: [],
        signatures: [],
        thumbnails: [],
        history: [{ annotations: [], redactions: [] }],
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
      const prevPage = get().currentPage || 1;
      set({
        pdfBytes: safeBytes,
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
        history: preserveState ? get().history : [{ annotations: [], redactions: [] }],
        historyIndex: preserveState ? get().historyIndex : 0,
        isLoading: false,
      });

      useWorkspaceStore.getState().updateActiveTabTitle(fileName, false);

      // Background pre-render thumbnails for ALL pages immediately
      generateAllThumbnails(safeBytes, meta.pageCount)
        .then((thumbs) => {
          if (thumbs.some((t) => Boolean(t))) {
            set((state) => ({
              thumbnails: thumbs.map((t, idx) => state.thumbnails[idx] || t),
            }));
          }
        })
        .catch(() => {});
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
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push({
      annotations: JSON.parse(JSON.stringify(annotations)),
      redactions: JSON.parse(JSON.stringify(redactions)),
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
      annotations: state.annotations.map((a) => (a.id === id ? { ...a, ...updates } : a)),
    }));
    get().pushHistory();
  },

  deleteAnnotation: (id: string) => {
    set((state) => ({
      annotations: state.annotations.filter((a) => a.id !== id),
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
  },

  updateSignature: (id: string, updates: Partial<ElectronicSignature>) => {
    set((state) => ({
      signatures: state.signatures.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
  },

  deleteSignature: (id: string) => {
    set((state) => ({
      signatures: state.signatures.filter((s) => s.id !== id),
    }));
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
        annotations: JSON.parse(JSON.stringify(prev.annotations)),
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
        annotations: JSON.parse(JSON.stringify(next.annotations)),
        redactions: JSON.parse(JSON.stringify(next.redactions)),
        historyIndex: historyIndex + 1,
      });
    }
  },

  reset: () => {
    set({
      pdfBytes: null,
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
      history: [{ annotations: [], redactions: [] }],
      historyIndex: 0,
    });
  },
}));
