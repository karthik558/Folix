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

export const useRecentFilesStore = create<RecentFilesState>()(
  persist(
    (set) => ({
      files: [], // Empty initially - no fake/mock data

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
