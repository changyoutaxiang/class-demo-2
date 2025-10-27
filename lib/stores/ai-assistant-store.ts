/**
 * 全局 AI 助手状态管理
 *
 * 管理悬浮球和侧边栏的状态，包括：
 * - 悬浮球的展开/折叠状态
 * - 侧边栏的开关和模式切换
 * - 快速创建的类型选择
 * - 用户偏好设置（位置、默认模式）
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

/**
 * 内容类型
 * - auto: 智能识别
 * - task: 任务
 * - project: 项目
 * - note: 笔记
 */
export type ContentType = 'auto' | 'task' | 'project' | 'note';

/**
 * 侧边栏模式
 * - quick-create: 快速创建模式
 * - ai-chat: AI 对话模式
 */
export type SidebarMode = 'quick-create' | 'ai-chat';

/**
 * 悬浮球位置
 */
export interface BubblePosition {
  x: number;
  y: number;
}

/**
 * AI 助手状态接口
 */
interface AIAssistantState {
  // ========== 侧边栏状态 ==========
  /** 侧边栏是否打开 */
  sidebarOpen: boolean;

  /** 侧边栏当前模式 */
  sidebarMode: SidebarMode;

  // ========== 快速创建状态 ==========
  /** 当前创建类型 */
  currentCreateType: ContentType;

  // ========== 用户偏好 ==========
  /** 悬浮球位置（null 表示使用默认位置） */
  bubblePosition: BubblePosition | null;

  /** 默认侧边栏模式 */
  defaultMode: SidebarMode;

  // ========== Actions ==========

  // --- 侧边栏操作 ---

  /**
   * 打开侧边栏
   * @param mode 侧边栏模式
   * @param type 快速创建类型（仅在 quick-create 模式下有效）
   */
  openSidebar: (mode: SidebarMode, type?: ContentType) => void;

  /** 关闭侧边栏 */
  closeSidebar: () => void;

  /**
   * 切换侧边栏模式
   * @param mode 目标模式
   */
  switchMode: (mode: SidebarMode) => void;

  // --- 快速创建操作 ---

  /**
   * 设置创建类型
   * @param type 内容类型
   */
  setCreateType: (type: ContentType) => void;

  // --- 用户偏好操作 ---

  /**
   * 更新悬浮球位置
   * @param position 新位置
   */
  updateBubblePosition: (position: BubblePosition) => void;

  /**
   * 重置悬浮球位置到默认值
   */
  resetBubblePosition: () => void;

  /**
   * 设置默认侧边栏模式
   * @param mode 默认模式
   */
  setDefaultMode: (mode: SidebarMode) => void;
}

/**
 * 创建 AI 助手 Store
 */
export const useAIAssistantStore = create<AIAssistantState>()(
  persist(
    (set, get) => ({
      // ========== 初始状态 ==========
      sidebarOpen: false,
      sidebarMode: 'quick-create',
      currentCreateType: 'auto',
      bubblePosition: null, // null 表示使用默认位置（右下角）
      defaultMode: 'quick-create',

      // ========== Actions 实现 ==========

      // --- 侧边栏操作 ---

      openSidebar: (mode: SidebarMode, type?: ContentType) => {
        set({
          sidebarOpen: true,
          sidebarMode: mode,
        });

        // 如果是快速创建模式且指定了类型，则设置创建类型
        if (mode === 'quick-create' && type) {
          set({ currentCreateType: type });
        }
      },

      closeSidebar: () => {
        set({ sidebarOpen: false });
      },

      switchMode: (mode: SidebarMode) => {
        set({ sidebarMode: mode });
      },

      // --- 快速创建操作 ---

      setCreateType: (type: ContentType) => {
        set({ currentCreateType: type });
      },

      // --- 用户偏好操作 ---

      updateBubblePosition: (position: BubblePosition) => {
        set({ bubblePosition: position });
      },

      resetBubblePosition: () => {
        set({ bubblePosition: null });
      },

      setDefaultMode: (mode: SidebarMode) => {
        set({ defaultMode: mode });
      },
    }),
    {
      name: 'ai-assistant-storage', // localStorage key
      storage: createJSONStorage(() => localStorage),
      // 只持久化用户偏好，不持久化运行时状态
      partialize: (state) => ({
        bubblePosition: state.bubblePosition,
        defaultMode: state.defaultMode,
      }),
    }
  )
);

/**
 * 获取当前状态的辅助函数（用于非 React 组件中）
 */
export const getAIAssistantState = () => useAIAssistantStore.getState();

/**
 * 订阅状态变化的辅助函数（用于非 React 组件中）
 */
export const subscribeAIAssistantStore = (
  listener: (state: AIAssistantState) => void
) => useAIAssistantStore.subscribe(listener);
