import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { NotebookWithRelations } from '@/types/notebook';

/**
 * Notebook Zustand Store - 仅保留 UI 状态
 *
 * 🎯 职责范围：
 * - 当前选中的笔记（跨组件共享状态）
 * - UI 交互状态（搜索查询）
 *
 * ⚠️ 不再负责：
 * - 数据获取（已迁移到 TanStack Query - hooks/useNotebooks.ts）
 * - 列表管理（已迁移到 TanStack Query）
 * - CRUD 操作（已迁移到 TanStack Query mutations）
 *
 * 📝 迁移说明：
 * Week 1 (Day 1-7) - Notebook 组件已完成 TanStack Query 迁移
 * - NotebookList: 使用 useNotebooks() hook
 * - NotebookEditor: 使用 useNotebookMutations() hook
 * - 所有 fetch 逻辑已移除，改用 TanStack Query 自动缓存和去重
 *
 * 🔗 相关文件：
 * - hooks/useNotebooks.ts - TanStack Query hooks
 * - components/notebook/three-column/NotebookList.tsx
 * - components/notebook/three-column/NotebookEditor.tsx
 */

interface NotebookState {
  // UI 状态（保留）
  currentNotebook: NotebookWithRelations | null; // 当前选中的笔记（跨组件状态同步）
  searchQuery: string; // 搜索查询（UI 状态）

  // UI Actions（保留）
  setCurrentNotebook: (notebook: NotebookWithRelations | null) => void;
  setSearchQuery: (query: string) => void;
}

export const useNotebookStore = create<NotebookState>()(
  devtools(
    (set) => ({
      // 初始状态
      currentNotebook: null,
      searchQuery: '',

      // UI Actions
      setCurrentNotebook: (notebook) => set({ currentNotebook: notebook }),
      setSearchQuery: (query) => set({ searchQuery: query }),
    }),
    { name: 'NotebookStore' }
  )
);
