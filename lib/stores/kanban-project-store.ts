/**
 * Kanban 项目与筛选状态管理
 *
 * 负责管理：
 * - 项目选择和加载状态
 * - 项目组筛选
 * - 项目列表数据
 * - 当前项目的详细信息
 */

import { create } from 'zustand';
import { Project, ProjectGroup } from '@/types';

interface KanbanProjectState {
  // ========== 项目筛选状态 ==========
  /** 当前选中的项目组 */
  selectedGroup: string;

  /** 当前选中的项目ID */
  selectedProject: string;

  /** 是否正在加载项目详情 */
  isLoadingProjectDetails: boolean;

  // ========== 数据状态 ==========
  /** 项目组列表 */
  projectGroups: ProjectGroup[];

  /** 项目列表 */
  projects: Project[];

  /** 当前项目详情（扩展了key_task_ids字段） */
  projectDetails: (Project & { key_task_ids?: string[] }) | null;

  // ========== Actions ==========
  /** 设置选中的项目组 */
  setSelectedGroup: (group: string) => void;

  /** 设置选中的项目 */
  setSelectedProject: (projectId: string) => void;

  /** 设置项目组列表 */
  setProjectGroups: (groups: ProjectGroup[]) => void;

  /** 设置项目列表 */
  setProjects: (projects: Project[]) => void;

  /** 设置项目详情（带乐观更新支持） */
  setProjectDetails: (details: (Project & { key_task_ids?: string[] }) | null) => void;

  /** 标记关键任务（乐观更新） */
  setKeyTask: (taskId: string | null) => void;

  /** 重置所有状态 */
  reset: () => void;
}

export const useKanbanProjectStore = create<KanbanProjectState>((set, get) => ({
  // ========== 初始状态 ==========
  selectedGroup: 'all',
  selectedProject: '',
  isLoadingProjectDetails: false,
  projectGroups: [],
  projects: [],
  projectDetails: null,

  // ========== Actions ==========
  setSelectedGroup: (group: string) => {
    set({ selectedGroup: group });
  },

  setSelectedProject: (projectId: string) => {
    set({ selectedProject: projectId });
  },

  setProjectGroups: (groups: ProjectGroup[]) => {
    set({ projectGroups: groups });
  },

  setProjects: (projects: Project[]) => {
    set({ projects: projects });
  },

  setProjectDetails: (details: (Project & { key_task_ids?: string[] }) | null) => {
    set({ projectDetails: details });
  },

  setKeyTask: (taskId: string | null) => {
    const current = get().projectDetails;
    if (!current) return;

    // 根据taskId更新key_task_ids数组
    const currentKeyTaskIds = (current as any).key_task_ids || [];
    let newKeyTaskIds: string[];

    if (taskId === null) {
      // 清空关键任务
      newKeyTaskIds = [];
    } else if (currentKeyTaskIds.includes(taskId)) {
      // 移除关键任务
      newKeyTaskIds = currentKeyTaskIds.filter((id: string) => id !== taskId);
    } else {
      // 添加关键任务
      newKeyTaskIds = [...currentKeyTaskIds, taskId].slice(0, 2); // 最多2个
    }

    set({
      projectDetails: {
        ...current,
        key_task_ids: newKeyTaskIds,
      } as any,
    });
  },

  reset: () => {
    set({
      selectedGroup: 'all',
      selectedProject: '',
      isLoadingProjectDetails: false,
      projectGroups: [],
      projects: [],
      projectDetails: null,
    });
  },
}));
