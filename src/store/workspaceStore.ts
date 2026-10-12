import { create } from 'zustand';

export type WorkspaceDocType =
  | 'pdf'
  | 'word'
  | 'excel'
  | 'powerpoint'
  | 'batch'
  | 'compare'
  | 'forms';

export interface WorkspaceTab {
  id: string;
  title: string;
  type: WorkspaceDocType;
  path: string;
  fileId?: string;
  isModified?: boolean;
  lastOpened: number;
}

export type SplitViewMode = 'none' | 'vertical' | 'horizontal';

interface WorkspaceState {
  tabs: WorkspaceTab[];
  activeTabId: string;
  splitMode: SplitViewMode;
  splitTabId: string | null;

  // Actions
  openTab: (tab: Omit<WorkspaceTab, 'lastOpened'>) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  setSplitMode: (mode: SplitViewMode, splitTabId?: string | null) => void;
  openSplitWithDoc: (tab: Omit<WorkspaceTab, 'lastOpened'>) => void;
  setSplitTabId: (id: string | null) => void;
  swapSplitTabs: () => void;
  updateTab: (id: string, updates: Partial<WorkspaceTab>) => void;
  reorderTabs: (startIndex: number, endIndex: number) => void;
}

const DEFAULT_TABS: WorkspaceTab[] = [
  {
    id: 'tab_home',
    title: 'Home',
    type: 'pdf',
    path: '/',
    lastOpened: Date.now(),
  },
];

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  tabs: DEFAULT_TABS,
  activeTabId: 'tab_home',
  splitMode: 'none',
  splitTabId: null,

  openTab: (newTab) => {
    const { tabs } = get();
    const existing = tabs.find((t) => t.id === newTab.id || t.path === newTab.path);

    if (existing) {
      set({
        activeTabId: existing.id,
        tabs: tabs.map((t) =>
          t.id === existing.id ? { ...t, ...newTab, lastOpened: Date.now() } : t
        ),
      });
    } else {
      const tabWithTime: WorkspaceTab = {
        ...newTab,
        lastOpened: Date.now(),
      };
      set({
        tabs: [...tabs, tabWithTime],
        activeTabId: newTab.id,
      });
    }
  },

  openSplitWithDoc: (newTab) => {
    const { tabs, activeTabId } = get();
    const existing = tabs.find((t) => t.id === newTab.id || t.path === newTab.path);

    if (existing) {
      set({
        splitMode: 'vertical',
        splitTabId: existing.id,
      });
    } else {
      const tabWithTime: WorkspaceTab = {
        ...newTab,
        lastOpened: Date.now(),
      };
      set({
        tabs: [...tabs, tabWithTime],
        splitMode: 'vertical',
        splitTabId: newTab.id,
      });
    }
  },

  setSplitTabId: (id) => {
    set({ splitTabId: id, splitMode: id ? 'vertical' : 'none' });
  },

  swapSplitTabs: () => {
    const { activeTabId, splitTabId } = get();
    if (!splitTabId || activeTabId === splitTabId) return;
    set({
      activeTabId: splitTabId,
      splitTabId: activeTabId,
    });
  },

  closeTab: (id) => {
    const { tabs, activeTabId, splitTabId, splitMode } = get();
    if (tabs.length <= 1) return; // Keep at least one tab open

    const tabIndex = tabs.findIndex((t) => t.id === id);
    const newTabs = tabs.filter((t) => t.id !== id);

    let nextActiveId = activeTabId;
    if (activeTabId === id) {
      const nextIndex = Math.max(0, tabIndex - 1);
      nextActiveId = newTabs[nextIndex]?.id || newTabs[0].id;
    }

    let nextSplitId = splitTabId;
    let nextSplitMode = splitMode;
    if (splitTabId === id) {
      nextSplitId = null;
      nextSplitMode = 'none';
    }

    set({
      tabs: newTabs,
      activeTabId: nextActiveId,
      splitTabId: nextSplitId,
      splitMode: nextSplitMode,
    });
  },

  setActiveTab: (id) => {
    const { tabs } = get();
    if (tabs.some((t) => t.id === id)) {
      set({ activeTabId: id });
    }
  },

  setSplitMode: (mode, splitTabId = null) => {
    const { tabs, activeTabId } = get();
    let effectiveSplitId = splitTabId;

    if (mode !== 'none' && !effectiveSplitId) {
      // Pick the next available tab that is not active
      const otherTab = tabs.find((t) => t.id !== activeTabId);
      if (otherTab) {
        effectiveSplitId = otherTab.id;
      } else {
        // If only 1 tab exists, automatically spawn a complementary document tab so split view works immediately
        const currentTab = tabs.find((t) => t.id === activeTabId);
        const isWord = currentTab?.type === 'word';
        const defaultCompanion: WorkspaceTab = isWord
          ? {
              id: `tab_excel_${Date.now()}`,
              title: 'Spreadsheet',
              type: 'excel',
              path: '/excel',
              lastOpened: Date.now(),
            }
          : {
              id: `tab_word_${Date.now()}`,
              title: 'Word Document',
              type: 'word',
              path: '/word',
              lastOpened: Date.now(),
            };
        set({
          tabs: [...tabs, defaultCompanion],
          splitMode: mode,
          splitTabId: defaultCompanion.id,
        });
        return;
      }
    }

    set({
      splitMode: mode,
      splitTabId: effectiveSplitId,
    });
  },

  updateTab: (id, updates) => {
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
  },

  reorderTabs: (startIndex, endIndex) => {
    const { tabs } = get();
    const result = Array.from(tabs);
    const [removed] = result.splice(startIndex, 1);
    result.splice(endIndex, 0, removed);
    set({ tabs: result });
  },
}));
