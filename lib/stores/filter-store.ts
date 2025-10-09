/**
 * 用户过滤 Store
 *
 * 功能：
 * - 管理项目列表的用户过滤状态
 * - 支持"全部项目"和"我创建的"两种视图
 * - 持久化到 localStorage
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface FilterState {
  // 是否只显示当前用户创建的项目
  showOnlyMyProjects: boolean;

  // 设置过滤状态
  setShowOnlyMyProjects: (value: boolean) => void;

  // 切换过滤状态
  toggleFilter: () => void;

  // 重置为默认状态（显示全部）
  resetFilter: () => void;
}

export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      // 默认显示全部项目
      showOnlyMyProjects: false,

      setShowOnlyMyProjects: (value: boolean) =>
        set({ showOnlyMyProjects: value }),

      toggleFilter: () =>
        set((state) => ({ showOnlyMyProjects: !state.showOnlyMyProjects })),

      resetFilter: () =>
        set({ showOnlyMyProjects: false }),
    }),
    {
      name: 'project-filter-storage', // localStorage key
      version: 1,
    }
  )
);
