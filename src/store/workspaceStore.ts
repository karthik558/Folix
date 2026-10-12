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
  splitRatio: number;

  // Actions
  openTab: (tab: Omit<WorkspaceTab, 'lastOpened'>) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  setSplitMode: (mode: SplitViewMode, splitTabId?: string | null) => void;
  openSplitWithDoc: (tab: Omit<WorkspaceTab, 'lastOpened'>) => void;
  setSplitTabId: (id: string | null) => void;
  setSplitRatio: (ratio: number) => void;
  swapSplitTabs: () => void;
  updateTab: (id: string, updates: Partial<WorkspaceTab>) => void;
  reorderTabs: (startIndex: number, endIndex: number) => void;
}

const DEFAULT_TABS: WorkspaceTab[] = [];

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  tabs: DEFAULT_TABS,
  activeTabId: '',
  splitMode: 'none',
  splitTabId: null,
  splitRatio: 50,

  openTab: (newTab) => {
    if (newTab.path === '/' || !newTab.path) return;
    const { tabs, activeTabId } = get();
    const existing = tabs.find((t) => t.id === newTab.id || t.path === newTab.path);

    if (existing) {
      if (activeTabId === existing.id && existing.path === newTab.path && existing.title === newTab.title) {
        return;
      }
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
    // Do not open active document in right pane with identical id
    const tabId = newTab.id === activeTabId ? `${newTab.id}_split_${Date.now()}` : newTab.id;
    const existing = tabs.find(
      (t) => t.id === tabId || (t.path === newTab.path && t.id !== activeTabId)
    );

    if (existing) {
      set({
        splitMode: 'vertical',
        splitTabId: existing.id,
      });
    } else {
      const tabWithTime: WorkspaceTab = {
        ...newTab,
        id: tabId,
        lastOpened: Date.now(),
      };
      set({
        tabs: [...tabs, tabWithTime],
        splitMode: 'vertical',
        splitTabId: tabId,
      });
    }
  },

  setSplitTabId: (id) => {
    set({ splitTabId: id, splitMode: id ? 'vertical' : 'none' });
  },

  setSplitRatio: (ratio) => {
    const clamped = Math.max(25, Math.min(75, Math.round(ratio)));
    set({ splitRatio: clamped });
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
    if (tabs.length === 0) return;

    const tabIndex = tabs.findIndex((t) => t.id === id);
    const newTabs = tabs.filter((t) => t.id !== id);

    let nextActiveId = activeTabId;
    if (activeTabId === id) {
      const nextIndex = Math.max(0, tabIndex - 1);
      nextActiveId = newTabs[nextIndex]?.id || newTabs[0]?.id || '';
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
      // Pick the next available document tab that is not active
      const otherTab = tabs.find((t) => t.id !== activeTabId && t.path !== '/' && t.path !== '');
      if (otherTab) {
        effectiveSplitId = otherTab.id;
      } else {
        // Automatically spawn a complementary document tab so split view works immediately
        const currentTab = tabs.find((t) => t.id === activeTabId);
        const currentType = currentTab?.type || 'word';

        let companionType: WorkspaceDocType = 'excel';
        let companionTitle = 'Spreadsheet';
        let companionPath = '/excel';

        if (currentType === 'excel') {
          companionType = 'word';
          companionTitle = 'Word Document';
          companionPath = '/word';
        } else if (currentType === 'word') {
          companionType = 'excel';
          companionTitle = 'Spreadsheet';
          companionPath = '/excel';
        } else if (currentType === 'powerpoint') {
          companionType = 'word';
          companionTitle = 'Word Document';
          companionPath = '/word';
        } else if (currentType === 'pdf') {
          companionType = 'word';
          companionTitle = 'Word Document';
          companionPath = '/word';
        } else if (currentType === 'compare') {
          companionType = 'pdf';
          companionTitle = 'PDF Editor';
          companionPath = '/editor';
        } else if (currentType === 'forms') {
          companionType = 'pdf';
          companionTitle = 'PDF Editor';
          companionPath = '/editor';
        }

        const companionTab: WorkspaceTab = {
          id: `tab_${companionType}_${Date.now()}`,
          title: companionTitle,
          type: companionType,
          path: companionPath,
          lastOpened: Date.now(),
        };

        const validTabs = tabs.filter((t) => t.path !== '/');
        set({
          tabs: [...validTabs, companionTab],
          splitMode: mode,
          splitTabId: companionTab.id,
        });
        return;
      }
    }

    set({
      tabs: tabs.filter((t) => t.path !== '/' || t.id === activeTabId),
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
