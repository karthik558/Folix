import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface RecentFileItem {
  id: string;
  name: string;
  size: number;
  modified: string;
  pageCount?: number;
  isStarred?: boolean;
}

interface RecentFilesState {
  files: RecentFileItem[];
  addFile: (file: Omit<RecentFileItem, 'id'>) => void;
  toggleStar: (id: string) => void;
  removeFile: (id: string) => void;
  clearFiles: () => void;
}

const DEFAULT_RECENT_FILES: RecentFileItem[] = [
  {
    id: 'rf-sample-1',
    name: 'Business_Proposal.pdf',
    size: 2.4 * 1024 * 1024,
    modified: '2 minutes ago',
    pageCount: 12,
    isStarred: true,
  },
  {
    id: 'rf-sample-2',
    name: 'Project_Report.pdf',
    size: 1.8 * 1024 * 1024,
    modified: '1 hour ago',
    pageCount: 8,
    isStarred: false,
  },
  {
    id: 'rf-sample-3',
    name: 'Invoice_2024.pdf',
    size: 1.2 * 1024 * 1024,
    modified: '3 hours ago',
    pageCount: 3,
    isStarred: false,
  },
  {
    id: 'rf-sample-4',
    name: 'Contract.pdf',
    size: 1.6 * 1024 * 1024,
    modified: '1 day ago',
    pageCount: 10,
    isStarred: false,
  },
];

export const useRecentFilesStore = create<RecentFilesState>()(
  persist(
    (set) => ({
      files: DEFAULT_RECENT_FILES,

      addFile: (fileData) => {
        set((state) => {
          const existing = state.files.filter((f) => f.name !== fileData.name);
          return {
            files: [
              {
                ...fileData,
                id: `rf-${Date.now()}`,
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
