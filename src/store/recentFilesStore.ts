import { create } from 'zustand';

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
}

const DEFAULT_RECENT_FILES: RecentFileItem[] = [
  {
    id: 'rf-1',
    name: 'Project_Contract.pdf',
    size: 2400000, // 2.4 MB
    modified: '2 minutes ago',
    pageCount: 8,
    isStarred: true,
  },
  {
    id: 'rf-2',
    name: 'Business_Proposal.pdf',
    size: 4100000, // 4.1 MB
    modified: '1 hour ago',
    pageCount: 14,
    isStarred: false,
  },
  {
    id: 'rf-3',
    name: 'Invoice_2024.pdf',
    size: 1200000, // 1.2 MB
    modified: '3 hours ago',
    pageCount: 2,
    isStarred: false,
  },
  {
    id: 'rf-4',
    name: 'Report_Analysis.pdf',
    size: 6800000, // 6.8 MB
    modified: '1 day ago',
    pageCount: 26,
    isStarred: true,
  },
];

export const useRecentFilesStore = create<RecentFilesState>((set) => ({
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
        ],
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
}));
