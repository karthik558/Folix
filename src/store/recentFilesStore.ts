import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface RecentFileItem {
  id: string;
  name: string;
  type?: 'PDF' | 'Word' | 'Excel' | 'PowerPoint';
  size: number;
  modified: string;
  pageCount?: number;
  isStarred?: boolean;
}

export const DEFAULT_RECENT_FILES: RecentFileItem[] = [
  {
    id: 'rf-demo-1',
    name: 'Coral - GST New.pdf',
    type: 'PDF',
    size: 559462,
    modified: 'Today, 05:42 PM',
    pageCount: 2,
    isStarred: false,
  },
  {
    id: 'rf-demo-2',
    name: 'Karthik_Lal_Resume.pdf',
    type: 'PDF',
    size: 69519,
    modified: 'Today, 04:18 PM',
    pageCount: 2,
    isStarred: false,
  },
  {
    id: 'rf-demo-3',
    name: 'IT_Operations_Report.docx',
    type: 'Word',
    size: 1300234,
    modified: 'Yesterday, 11:20 AM',
    pageCount: 5,
    isStarred: false,
  },
  {
    id: 'rf-demo-4',
    name: 'Inventory_Audit.xlsx',
    type: 'Excel',
    size: 863447,
    modified: 'Oct 09, 2026 03:11 PM',
    pageCount: 1,
    isStarred: false,
  },
  {
    id: 'rf-demo-5',
    name: 'Q4_Presentation.pptx',
    type: 'PowerPoint',
    size: 2285895,
    modified: 'Oct 08, 2026 10:27 AM',
    pageCount: 12,
    isStarred: false,
  },
];

interface RecentFilesState {
  files: RecentFileItem[];
  addFile: (file: Omit<RecentFileItem, 'id'> & { id?: string }) => void;
  toggleStar: (id: string) => void;
  removeFile: (id: string) => void;
  clearFiles: () => void;
}

function detectFileType(filename: string): 'PDF' | 'Word' | 'Excel' | 'PowerPoint' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'Word';
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) return 'Excel';
  if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) return 'PowerPoint';
  return 'PDF';
}

export const useRecentFilesStore = create<RecentFilesState>()(
  persist(
    (set) => ({
      files: DEFAULT_RECENT_FILES,

      addFile: (fileData) => {
        set((state) => {
          const type = fileData.type || detectFileType(fileData.name);
          const existing = state.files.filter((f) => f.name !== fileData.name);
          return {
            files: [
              {
                ...fileData,
                type,
                id: fileData.id || `rf-${Date.now()}`,
              },
              ...existing,
            ].slice(0, 30),
          };
        });
      },

      toggleStar: (id: string) => {
        set((state) => ({
          files: state.files.map((f) => (f.id === id ? { ...f, isStarred: !f.isStarred } : f)),
        }));
      },

      removeFile: (id: string) => {
        set((state) => ({
          files: state.files.filter((f) => f.id !== id),
        }));
      },

      clearFiles: () => {
        set({ files: [] });
      },
    }),
    {
      name: 'openpdf-recent-files',
    }
  )
);
