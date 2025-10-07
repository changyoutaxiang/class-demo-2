import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UIStore {
  // Sidebar
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebarCollapse: () => void;

  // Theme
  theme: 'dark' | 'light' | 'system';
  setTheme: (theme: 'dark' | 'light' | 'system') => void;

  // View Preferences
  viewPreferences: {
    kanban: {
      showSubtasks: boolean;
      showTags: boolean;
      showAssignee: boolean;
      columnWidth: number;
    };
    gantt: {
      viewMode: 'Day' | 'Week' | 'Month' | 'Quarter' | 'Year';
      showDependencies: boolean;
      showCriticalPath: boolean;
      showMilestones: boolean;
    };
    calendar: {
      view: 'month' | 'week' | 'day';
      showWeekends: boolean;
      firstDayOfWeek: number;
    };
    table: {
      columns: string[];
      pageSize: number;
      density: 'compact' | 'normal' | 'comfortable';
    };
  };
  updateViewPreference: (view: string, preferences: unknown) => void;

  // Modals
  modals: {
    createProject: boolean;
    createTask: boolean;
    projectDetails: boolean;
    taskDetails: boolean;
    aiAssistant: boolean;
    settings: boolean;
  };
  openModal: (modal: keyof UIStore['modals']) => void;
  closeModal: (modal: keyof UIStore['modals']) => void;
  toggleModal: (modal: keyof UIStore['modals']) => void;

  // Notifications
  notifications: {
    enabled: boolean;
    sound: boolean;
    desktop: boolean;
    email: boolean;
  };
  updateNotifications: (settings: Partial<UIStore['notifications']>) => void;

  // Recent Items
  recentProjects: string[];
  recentTasks: string[];
  addRecentProject: (projectId: string) => void;
  addRecentTask: (taskId: string) => void;
  clearRecents: () => void;

  // Search
  globalSearchOpen: boolean;
  searchHistory: string[];
  toggleGlobalSearch: () => void;
  addToSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;

  // Command Palette
  commandPaletteOpen: boolean;
  toggleCommandPalette: () => void;

  // Tooltips
  showTooltips: boolean;
  toggleTooltips: () => void;

  // Keyboard Shortcuts
  shortcuts: {
    enabled: boolean;
    customShortcuts: Record<string, string>;
  };
  updateShortcuts: (shortcuts: Partial<UIStore['shortcuts']>) => void;
}

export const useUIStore = create<UIStore>()(
  persist(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    (set, get) => ({
      // Sidebar
      sidebarOpen: true,
      sidebarCollapsed: false,

      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebarCollapse: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

      // Theme
      theme: 'dark',
      setTheme: (theme) => set({ theme }),

      // View Preferences
      viewPreferences: {
        kanban: {
          showSubtasks: true,
          showTags: true,
          showAssignee: true,
          columnWidth: 320,
        },
        gantt: {
          viewMode: 'Week',
          showDependencies: true,
          showCriticalPath: false,
          showMilestones: true,
        },
        calendar: {
          view: 'month',
          showWeekends: true,
          firstDayOfWeek: 1,
        },
        table: {
          columns: ['title', 'status', 'priority', 'assignee', 'dueDate'],
          pageSize: 20,
          density: 'normal',
        },
      },

      updateViewPreference: (view, preferences) => {
        set((state) => ({
          viewPreferences: {
            ...state.viewPreferences,
            [view]: { ...(state.viewPreferences[view as keyof typeof state.viewPreferences] as object), ...(preferences as object) },
          },
        }));
      },

      // Modals
      modals: {
        createProject: false,
        createTask: false,
        projectDetails: false,
        taskDetails: false,
        aiAssistant: false,
        settings: false,
      },

      openModal: (modal) => {
        set((state) => ({
          modals: { ...state.modals, [modal]: true },
        }));
      },

      closeModal: (modal) => {
        set((state) => ({
          modals: { ...state.modals, [modal]: false },
        }));
      },

      toggleModal: (modal) => {
        set((state) => ({
          modals: { ...state.modals, [modal]: !state.modals[modal] },
        }));
      },

      // Notifications
      notifications: {
        enabled: true,
        sound: true,
        desktop: true,
        email: false,
      },

      updateNotifications: (settings) => {
        set((state) => ({
          notifications: { ...state.notifications, ...settings },
        }));
      },

      // Recent Items
      recentProjects: [],
      recentTasks: [],

      addRecentProject: (projectId) => {
        set((state) => {
          const recent = [projectId, ...state.recentProjects.filter((id) => id !== projectId)].slice(0, 5);
          return { recentProjects: recent };
        });
      },

      addRecentTask: (taskId) => {
        set((state) => {
          const recent = [taskId, ...state.recentTasks.filter((id) => id !== taskId)].slice(0, 10);
          return { recentTasks: recent };
        });
      },

      clearRecents: () => {
        set({ recentProjects: [], recentTasks: [] });
      },

      // Search
      globalSearchOpen: false,
      searchHistory: [],

      toggleGlobalSearch: () => {
        set((state) => ({ globalSearchOpen: !state.globalSearchOpen }));
      },

      addToSearchHistory: (query) => {
        set((state) => {
          const history = [query, ...state.searchHistory.filter((q) => q !== query)].slice(0, 20);
          return { searchHistory: history };
        });
      },

      clearSearchHistory: () => {
        set({ searchHistory: [] });
      },

      // Command Palette
      commandPaletteOpen: false,

      toggleCommandPalette: () => {
        set((state) => ({ commandPaletteOpen: !state.commandPaletteOpen }));
      },

      // Tooltips
      showTooltips: true,

      toggleTooltips: () => {
        set((state) => ({ showTooltips: !state.showTooltips }));
      },

      // Keyboard Shortcuts
      shortcuts: {
        enabled: true,
        customShortcuts: {},
      },

      updateShortcuts: (shortcuts) => {
        set((state) => ({
          shortcuts: { ...state.shortcuts, ...shortcuts },
        }));
      },
    }),
    {
      name: 'ui-store',
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        viewPreferences: state.viewPreferences,
        notifications: state.notifications,
        showTooltips: state.showTooltips,
        shortcuts: state.shortcuts,
        recentProjects: state.recentProjects,
        recentTasks: state.recentTasks,
        searchHistory: state.searchHistory,
      }),
    }
  )
);