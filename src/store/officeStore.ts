import { create } from 'zustand';
import { SheetData } from '@/lib/office/sheets';
import { SlideItem } from '@/lib/office/slides';
import { FormFieldItem } from '@/types/pdf';
import { useWorkspaceStore } from './workspaceStore';

interface WordState {
  docTitle: string;
  content: string;
  viewMode: 'visual' | 'edit';
  wordCount: number;
  charCount: number;
  isModified: boolean;
}

interface ExcelState {
  sheetTitle: string;
  sheets: SheetData[];
  activeSheetIndex: number;
  isModified: boolean;
}

interface PowerPointState {
  deckTitle: string;
  slides: SlideItem[];
  activeSlideIdx: number;
  isModified: boolean;
}

interface FormsState {
  docTitle: string;
  fileName: string;
  pdfBytes: Uint8Array | null;
  fields: FormFieldItem[];
  currentPageIndex: number;
  isModified: boolean;
}

interface OfficeStoreState {
  word: WordState;
  excel: ExcelState;
  powerpoint: PowerPointState;
  forms: FormsState;

  // Word actions
  setWordDocTitle: (title: string) => void;
  setWordContent: (content: string) => void;
  setWordViewMode: (mode: 'visual' | 'edit') => void;
  setWordStats: (words: number, chars: number) => void;
  resetWord: () => void;

  // Excel actions
  setExcelSheetTitle: (title: string) => void;
  setExcelSheets: (sheets: SheetData[] | ((prev: SheetData[]) => SheetData[])) => void;
  setExcelActiveSheetIndex: (indexOrFn: number | ((prev: number) => number)) => void;
  resetExcel: () => void;

  // PowerPoint actions
  setPptDeckTitle: (title: string) => void;
  setPptSlides: (slides: SlideItem[] | ((prev: SlideItem[]) => SlideItem[])) => void;
  setPptActiveSlideIdx: (idxOrFn: number | ((prev: number) => number)) => void;
  resetPowerPoint: () => void;

  // Forms actions
  setFormsDocTitle: (title: string) => void;
  setFormsFileName: (name: string) => void;
  setFormsPdfBytes: (bytes: Uint8Array | null) => void;
  setFormsFields: (fields: FormFieldItem[] | ((prev: FormFieldItem[]) => FormFieldItem[])) => void;
  setFormsCurrentPageIndex: (idxOrFn: number | ((prev: number) => number)) => void;
  resetForms: () => void;
}

const DEFAULT_WORD: WordState = {
  docTitle: 'Untitled_Document',
  content: '',
  viewMode: 'visual',
  wordCount: 0,
  charCount: 0,
  isModified: false,
};

const DEFAULT_EXCEL: ExcelState = {
  sheetTitle: 'Untitled_Spreadsheet',
  sheets: [{ name: 'Sheet 1', grid: {}, rows: 20, cols: 10 }],
  activeSheetIndex: 0,
  isModified: false,
};

const DEFAULT_PPT: PowerPointState = {
  deckTitle: 'Untitled_Presentation',
  slides: [
    {
      id: 'slide-1',
      title: 'Welcome to Folix Slides',
      subtitle: 'Modern Presentation & Media Suite',
      content: [
        'Import presentations preserving embedded images, video clips, and colors',
        'Custom 16:9 slide presentation engine running 100% in your browser',
        'Instant export to PowerPoint (.pptx) and Presentation PDF',
      ],
      layout: 'title',
      theme: 'minimal',
      notes: '',
    },
  ],
  activeSlideIdx: 0,
  isModified: false,
};

const DEFAULT_FORMS: FormsState = {
  docTitle: 'Fillable_Form',
  fileName: 'form-builder.pdf',
  pdfBytes: null,
  fields: [],
  currentPageIndex: 0,
  isModified: false,
};

export const useOfficeStore = create<OfficeStoreState>((set) => ({
  word: DEFAULT_WORD,
  excel: DEFAULT_EXCEL,
  powerpoint: DEFAULT_PPT,
  forms: DEFAULT_FORMS,

  // --- Word Actions ---
  setWordDocTitle: (title) => {
    set((state) => ({
      word: { ...state.word, docTitle: title, isModified: true },
    }));
    useWorkspaceStore.getState().updateActiveTabTitle(`${title}.docx`, true);
  },

  setWordContent: (content) => {
    const words = content.trim() ? content.trim().split(/\s+/).length : 0;
    const chars = content.length;
    set((state) => {
      const isModified = content.length > 0;
      return {
        word: {
          ...state.word,
          content,
          wordCount: words,
          charCount: chars,
          isModified,
        },
      };
    });
    const { word } = useOfficeStore.getState();
    useWorkspaceStore.getState().updateActiveTabTitle(`${word.docTitle}.docx`, true);
  },

  setWordViewMode: (viewMode) => {
    set((state) => ({ word: { ...state.word, viewMode } }));
  },

  setWordStats: (wordCount, charCount) => {
    set((state) => ({ word: { ...state.word, wordCount, charCount } }));
  },

  resetWord: () => {
    set({ word: DEFAULT_WORD });
  },

  // --- Excel Actions ---
  setExcelSheetTitle: (title) => {
    set((state) => ({
      excel: { ...state.excel, sheetTitle: title, isModified: true },
    }));
    useWorkspaceStore.getState().updateActiveTabTitle(`${title}.xlsx`, true);
  },

  setExcelSheets: (sheetsOrFn) => {
    set((state) => {
      const nextSheets =
        typeof sheetsOrFn === 'function' ? sheetsOrFn(state.excel.sheets) : sheetsOrFn;
      return {
        excel: { ...state.excel, sheets: nextSheets, isModified: true },
      };
    });
    const { excel } = useOfficeStore.getState();
    useWorkspaceStore.getState().updateActiveTabTitle(`${excel.sheetTitle}.xlsx`, true);
  },

  setExcelActiveSheetIndex: (indexOrFn) => {
    set((state) => ({
      excel: {
        ...state.excel,
        activeSheetIndex:
          typeof indexOrFn === 'function'
            ? indexOrFn(state.excel.activeSheetIndex)
            : indexOrFn,
      },
    }));
  },

  resetExcel: () => {
    set({ excel: DEFAULT_EXCEL });
  },

  // --- PowerPoint Actions ---
  setPptDeckTitle: (title) => {
    set((state) => ({
      powerpoint: { ...state.powerpoint, deckTitle: title, isModified: true },
    }));
    useWorkspaceStore.getState().updateActiveTabTitle(`${title}.pptx`, true);
  },

  setPptSlides: (slidesOrFn) => {
    set((state) => {
      const nextSlides =
        typeof slidesOrFn === 'function' ? slidesOrFn(state.powerpoint.slides) : slidesOrFn;
      return {
        powerpoint: { ...state.powerpoint, slides: nextSlides, isModified: true },
      };
    });
    const { powerpoint } = useOfficeStore.getState();
    useWorkspaceStore.getState().updateActiveTabTitle(`${powerpoint.deckTitle}.pptx`, true);
  },

  setPptActiveSlideIdx: (idxOrFn) => {
    set((state) => ({
      powerpoint: {
        ...state.powerpoint,
        activeSlideIdx:
          typeof idxOrFn === 'function'
            ? idxOrFn(state.powerpoint.activeSlideIdx)
            : idxOrFn,
      },
    }));
  },

  resetPowerPoint: () => {
    set({ powerpoint: DEFAULT_PPT });
  },

  // --- Forms Actions ---
  setFormsDocTitle: (title) => {
    set((state) => ({
      forms: { ...state.forms, docTitle: title, isModified: true },
    }));
    useWorkspaceStore.getState().updateActiveTabTitle(title, true);
  },

  setFormsFileName: (fileName) => {
    set((state) => ({
      forms: { ...state.forms, fileName, isModified: true },
    }));
    useWorkspaceStore.getState().updateActiveTabTitle(fileName, true);
  },

  setFormsPdfBytes: (pdfBytes) => {
    set((state) => ({
      forms: { ...state.forms, pdfBytes, isModified: !!pdfBytes },
    }));
  },

  setFormsFields: (fieldsOrFn) => {
    set((state) => {
      const nextFields =
        typeof fieldsOrFn === 'function' ? fieldsOrFn(state.forms.fields) : fieldsOrFn;
      return {
        forms: { ...state.forms, fields: nextFields, isModified: true },
      };
    });
    const { forms } = useOfficeStore.getState();
    const tabName = forms.fileName || forms.docTitle;
    useWorkspaceStore.getState().updateActiveTabTitle(tabName, true);
  },

  setFormsCurrentPageIndex: (idxOrFn) => {
    set((state) => ({
      forms: {
        ...state.forms,
        currentPageIndex:
          typeof idxOrFn === 'function'
            ? idxOrFn(state.forms.currentPageIndex)
            : idxOrFn,
      },
    }));
  },

  resetForms: () => {
    set({ forms: DEFAULT_FORMS });
  },
}));
