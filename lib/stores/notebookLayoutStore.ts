/**
 * 笔记本布局状态管理
 *
 * 使用 Zustand 管理笔记本页面的视图模式和侧边栏状态
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ViewMode,
  SidebarState,
  ProjectTreeState,
  NotebookListState,
  AIAssistantState,
} from '@/types/notebook-layout';
import { VIEW_MODE_CONFIG } from '@/types/notebook-layout';

interface NotebookLayoutStore {
  /** 当前视图模式 */
  viewMode: ViewMode;
  /** 侧边栏状态 */
  sidebarState: SidebarState;
  /** 是否正在过渡动画中 */
  isTransitioning: boolean;

  // === 视图模式操作 ===

  /**
   * 设置视图模式
   * @param mode 目标视图模式
   */
  setViewMode: (mode: ViewMode) => void;

  /**
   * 切换到下一个视图模式
   * 循环顺序: default → focus → ai-collaborate → browse → default
   */
  cycleViewMode: () => void;

  // === 侧边栏独立控制 ===

  /**
   * 切换项目树状态
   * expanded ↔ collapsed (在非专注模式下)
   */
  toggleProjectTree: () => void;

  /**
   * 设置项目树状态
   */
  setProjectTreeState: (state: ProjectTreeState) => void;

  /**
   * 切换笔记列表显示/隐藏
   */
  toggleNotebookList: () => void;

  /**
   * 设置笔记列表状态
   */
  setNotebookListState: (state: NotebookListState) => void;

  /**
   * 切换AI助手显示/隐藏
   */
  toggleAIAssistant: () => void;

  /**
   * 设置AI助手状态
   */
  setAIAssistantState: (state: AIAssistantState) => void;

  // === 自定义布局 ===

  /**
   * 应用自定义侧边栏状态 (不改变 viewMode)
   * 用于用户手动调整布局后保持自定义状态
   */
  setCustomSidebarState: (state: Partial<SidebarState>) => void;

  /**
   * 重置为当前视图模式的默认状态
   */
  resetToViewModeDefault: () => void;

  // === 辅助方法 ===

  /**
   * 检查是否处于专注模式
   */
  isFocusMode: () => boolean;

  /**
   * 检查是否有任何侧边栏可见
   */
  hasAnySidebarVisible: () => boolean;
}

/**
 * 视图模式循环顺序
 */
const VIEW_MODE_CYCLE: ViewMode[] = ['default', 'focus', 'ai-collaborate', 'browse'];

export const useNotebookLayoutStore = create<NotebookLayoutStore>()(
  persist(
    (set, get) => ({
      // === 初始状态 ===
      viewMode: 'default',
      sidebarState: VIEW_MODE_CONFIG.default,
      isTransitioning: false,

      // === 视图模式操作 ===
      setViewMode: (mode: ViewMode) => {
        const config = VIEW_MODE_CONFIG[mode];
        set({
          viewMode: mode,
          sidebarState: config,
          isTransitioning: true,
        });

        // 300ms 后清除过渡状态 (与 CSS 过渡时长一致)
        setTimeout(() => {
          set({ isTransitioning: false });
        }, 300);
      },

      cycleViewMode: () => {
        const currentMode = get().viewMode;
        const currentIndex = VIEW_MODE_CYCLE.indexOf(currentMode);
        const nextIndex = (currentIndex + 1) % VIEW_MODE_CYCLE.length;
        const nextMode = VIEW_MODE_CYCLE[nextIndex];
        get().setViewMode(nextMode);
      },

      // === 侧边栏独立控制 ===
      toggleProjectTree: () => {
        const { sidebarState, isFocusMode } = get();

        // 专注模式下不允许切换
        if (isFocusMode()) return;

        const newState: ProjectTreeState =
          sidebarState.projectTree === 'expanded' ? 'collapsed' : 'expanded';

        set((state) => ({
          sidebarState: {
            ...state.sidebarState,
            projectTree: newState,
          },
        }));
      },

      setProjectTreeState: (state: ProjectTreeState) => {
        set((prevState) => ({
          sidebarState: {
            ...prevState.sidebarState,
            projectTree: state,
          },
        }));
      },

      toggleNotebookList: () => {
        const { sidebarState } = get();
        const newState: NotebookListState =
          sidebarState.notebookList === 'visible' ? 'hidden' : 'visible';

        set((state) => ({
          sidebarState: {
            ...state.sidebarState,
            notebookList: newState,
          },
        }));
      },

      setNotebookListState: (state: NotebookListState) => {
        set((prevState) => ({
          sidebarState: {
            ...prevState.sidebarState,
            notebookList: state,
          },
        }));
      },

      toggleAIAssistant: () => {
        const { sidebarState } = get();
        const newState: AIAssistantState =
          sidebarState.aiAssistant === 'visible' ? 'hidden' : 'visible';

        set((state) => ({
          sidebarState: {
            ...state.sidebarState,
            aiAssistant: newState,
          },
        }));
      },

      setAIAssistantState: (state: AIAssistantState) => {
        set((prevState) => ({
          sidebarState: {
            ...prevState.sidebarState,
            aiAssistant: state,
          },
        }));
      },

      // === 自定义布局 ===
      setCustomSidebarState: (customState: Partial<SidebarState>) => {
        set((state) => ({
          sidebarState: {
            ...state.sidebarState,
            ...customState,
          },
        }));
      },

      resetToViewModeDefault: () => {
        const { viewMode } = get();
        const config = VIEW_MODE_CONFIG[viewMode];
        set({
          sidebarState: config,
        });
      },

      // === 辅助方法 ===
      isFocusMode: () => {
        return get().viewMode === 'focus';
      },

      hasAnySidebarVisible: () => {
        const { sidebarState } = get();
        return (
          sidebarState.projectTree !== 'hidden' ||
          sidebarState.notebookList === 'visible' ||
          sidebarState.aiAssistant === 'visible'
        );
      },
    }),
    {
      name: 'notebook-layout-storage', // localStorage key
      // 只持久化视图模式,侧边栏状态每次从配置重新生成
      partialize: (state) => ({
        viewMode: state.viewMode,
      }),
    }
  )
);
