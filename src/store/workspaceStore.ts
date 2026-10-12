import { create } from 'zustand';

export type WorkspaceDocType =
  | 'pdf'
  | 'word'
  | 'excel'
  | 'powerpoint'
  | 'convert'
  | 'organize'
  | 'ocr'
  | 'sign'
  | 'batch'
  | 'compare'
  | 'forms'
  | 'tool'
  | 'tools'
  | 'image'
  | 'settings';

export interface WorkspaceTab {
  id: string;
  title: string;
  type: WorkspaceDocType;
  path: string;
  fileId?: string;
  isModified?: boolean;
  lastOpened: number;
}

interface WorkspaceState {
  tabs: WorkspaceTab[];
  activeTabId: string;

  // Actions
  openTab: (tab: Omit<WorkspaceTab, 'lastOpened'>) => void;
  closeTab: (id: string) => void;
  closeAllTabs: () => void;
  closeOtherTabs: (id: string) => void;
  closeTabsToTheRight: (id: string) => void;
  duplicateTab: (id: string) => void;
  renameTab: (id: string, newTitle: string) => void;
  setActiveTab: (id: string) => void;
  updateTab: (id: string, updates: Partial<WorkspaceTab>) => void;
  updateActiveTabTitle: (title: string, isModified?: boolean) => void;
  reorderTabs: (startIndex: number, endIndex: number) => void;
  clearTabs: () => void;
}

const DEFAULT_TABS: WorkspaceTab[] = [];

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  tabs: DEFAULT_TABS,
  activeTabId: '',

  openTab: (newTab) => {
    if (newTab.path === '/' || !newTab.path) return;
    const { tabs, activeTabId } = get();

    // Check if matching tab already exists by id or path
    const existingIndex = tabs.findIndex(
      (t) => t.id === newTab.id || t.path === newTab.path
    );

    if (existingIndex !== -1) {
      const existing = tabs[existingIndex];
      // If already active with same properties, skip updating
      if (
        activeTabId === existing.id &&
        existing.path === newTab.path &&
        existing.title === newTab.title
      ) {
        return;
      }
      set({
        activeTabId: existing.id,
        tabs: tabs.map((t, i) =>
          i === existingIndex
            ? {
                ...t,
                ...newTab,
                title: t.isModified ? t.title : newTab.title,
                lastOpened: Date.now(),
              }
            : t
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

  closeTab: (id) => {
    const { tabs, activeTabId } = get();
    if (tabs.length === 0) return;

    const tabIndex = tabs.findIndex((t) => t.id === id);
    const newTabs = tabs.filter((t) => t.id !== id);

    let nextActiveId = activeTabId;
    if (activeTabId === id) {
      const nextIndex = Math.max(0, tabIndex - 1);
      nextActiveId = newTabs[nextIndex]?.id || newTabs[0]?.id || '';
    }

    set({
      tabs: newTabs,
      activeTabId: nextActiveId,
    });
  },

  closeAllTabs: () => {
    set({ tabs: [], activeTabId: '' });
  },

  closeOtherTabs: (id) => {
    const { tabs } = get();
    const target = tabs.find((t) => t.id === id);
    if (!target) return;
    set({
      tabs: [target],
      activeTabId: target.id,
    });
  },

  closeTabsToTheRight: (id) => {
    const { tabs, activeTabId } = get();
    const targetIndex = tabs.findIndex((t) => t.id === id);
    if (targetIndex === -1) return;
    const remainingTabs = tabs.slice(0, targetIndex + 1);
    const stillHasActive = remainingTabs.some((t) => t.id === activeTabId);
    set({
      tabs: remainingTabs,
      activeTabId: stillHasActive ? activeTabId : id,
    });
  },

  duplicateTab: (id) => {
    const { tabs } = get();
    const tab = tabs.find((t) => t.id === id);
    if (!tab) return;
    const newTab: WorkspaceTab = {
      ...tab,
      id: `${tab.type}_copy_${Date.now()}`,
      title: tab.title.includes('(Copy)') ? tab.title : `${tab.title} (Copy)`,
      lastOpened: Date.now(),
    };
    set({
      tabs: [...tabs, newTab],
      activeTabId: newTab.id,
    });
  },

  renameTab: (id, newTitle) => {
    if (!newTitle.trim()) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, title: newTitle.trim(), isModified: true } : t
      ),
    }));
  },

  setActiveTab: (id) => {
    const { tabs } = get();
    if (tabs.some((t) => t.id === id)) {
      set({ activeTabId: id });
    }
  },

  updateTab: (id, updates) => {
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
  },

  updateActiveTabTitle: (title, isModified) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId
          ? {
              ...t,
              title,
              ...(isModified !== undefined ? { isModified } : {}),
            }
          : t
      ),
    }));
  },

  reorderTabs: (startIndex, endIndex) => {
    const { tabs } = get();
    const result = Array.from(tabs);
    const [removed] = result.splice(startIndex, 1);
    result.splice(endIndex, 0, removed);
    set({ tabs: result });
  },

  clearTabs: () => {
    set({ tabs: [], activeTabId: '' });
  },
}));
