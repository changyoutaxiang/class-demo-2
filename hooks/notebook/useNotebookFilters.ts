import { useMemo } from 'react';

/**
 * 笔记数据接口
 */
export interface Notebook {
  id: string;
  title: string;
  content: string | null;
  tags: string[] | null;
  is_favorite: boolean;
  is_archived: boolean;
  project_id: string | null;
  category: string | null; // 项目组ID (用于孤儿笔记)
  updated_at: string;
  created_at: string;
}

/**
 * 项目数据接口
 */
export interface Project {
  id: string;
  name: string;
  project_group_id?: string;
  icon?: string;
}

/**
 * 项目组数据接口
 */
export interface ProjectGroup {
  id: string;
  name: string;
  icon?: string;
}

/**
 * 筛选选项接口
 */
export interface NotebookFiltersOptions {
  /** 笔记列表 */
  notebooks: Notebook[];
  /** 项目列表 */
  projects: Project[];
  /** 项目组列表 */
  projectGroups: ProjectGroup[];
}

/**
 * 筛选结果接口
 */
export interface NotebookFilterResult {
  /** 活跃笔记（未归档） */
  activeNotebooks: Notebook[];
  /** 收藏笔记数量 */
  favoriteCount: number;
  /** 归档笔记数量 */
  archivedCount: number;
  /** 独立笔记数量（无项目关联） */
  independentCount: number;

  /**
   * 根据选择器ID获取筛选后的笔记
   * @param selectorId 选择器ID（如 'all', 'favorites', 'independent', 'trash', 'group-xxx', 或项目ID）
   */
  getFilteredNotebooks: (selectorId: string | null) => Notebook[];

  /**
   * 获取项目的笔记数量
   * @param projectId 项目ID
   */
  getProjectNotebookCount: (projectId: string) => number;

  /**
   * 获取项目组的笔记数量（包括孤儿笔记）
   * @param groupId 项目组ID
   */
  getGroupNotebookCount: (groupId: string) => number;

  /**
   * 获取孤儿笔记列表（项目已删除但category字段存在）
   * @param groupId 项目组ID
   */
  getOrphanNotebooks: (groupId: string) => Notebook[];
}

/**
 * 统一的笔记筛选逻辑 Hook
 *
 * 提供一致的笔记筛选、统计和分类逻辑，避免重复实现
 *
 * 核心功能：
 * 1. 基础筛选：活跃/归档/收藏/独立笔记
 * 2. 项目关联：按项目ID筛选笔记
 * 3. 项目组关联：按项目组筛选笔记（包括子项目的笔记）
 * 4. 孤儿笔记处理：项目删除后，通过category字段保留关联
 * 5. 统计计算：各种维度的笔记数量统计
 *
 * @example
 * ```tsx
 * const { activeNotebooks, favoriteCount, getFilteredNotebooks } = useNotebookFilters({
 *   notebooks,
 *   projects,
 *   projectGroups
 * });
 *
 * // 获取收藏笔记
 * const favorites = getFilteredNotebooks('favorites');
 *
 * // 获取某个项目的笔记
 * const projectNotebooks = getFilteredNotebooks(projectId);
 *
 * // 获取某个项目组的笔记
 * const groupNotebooks = getFilteredNotebooks(`group-${groupId}`);
 * ```
 */
export function useNotebookFilters({
  notebooks,
  projects,
  projectGroups,
}: NotebookFiltersOptions): NotebookFilterResult {
  // 1. 基础分类
  const activeNotebooks = useMemo(() =>
    notebooks.filter(n => !n.is_archived),
    [notebooks]
  );

  const favoriteCount = useMemo(() =>
    notebooks.filter(n => n.is_favorite && !n.is_archived).length,
    [notebooks]
  );

  const archivedCount = useMemo(() =>
    notebooks.filter(n => n.is_archived).length,
    [notebooks]
  );

  const independentCount = useMemo(() =>
    activeNotebooks.filter(n => !n.project_id).length,
    [activeNotebooks]
  );

  // 2. 项目ID -> 项目映射（性能优化）
  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    projects.forEach(p => map.set(p.id, p));
    return map;
  }, [projects]);

  // 3. 获取项目的笔记数量
  const getProjectNotebookCount = useMemo(() => (projectId: string) => {
    return activeNotebooks.filter(n => n.project_id === projectId).length;
  }, [activeNotebooks]);

  // 4. 获取项目组的笔记数量（包括孤儿笔记）
  const getGroupNotebookCount = useMemo(() => (groupId: string) => {
    return activeNotebooks.filter(n => {
      // 情况 1：笔记属于该项目组下的项目
      const project = projectMap.get(n.project_id || '');
      if (project?.project_group_id === groupId) return true;

      // 情况 2：笔记的项目不存在，但 category 字段指向该项目组（孤儿笔记）
      if (!project && n.category === groupId) return true;

      return false;
    }).length;
  }, [activeNotebooks, projectMap]);

  // 5. 获取孤儿笔记列表
  const getOrphanNotebooks = useMemo(() => (groupId: string) => {
    return activeNotebooks.filter(n => {
      // 项目不存在，但 category 指向该项目组
      const project = projectMap.get(n.project_id || '');
      return !project && n.category === groupId;
    });
  }, [activeNotebooks, projectMap]);

  // 6. 根据选择器ID获取筛选后的笔记
  const getFilteredNotebooks = useMemo(() => (selectorId: string | null): Notebook[] => {
    if (!selectorId) {
      return activeNotebooks;
    }

    switch (selectorId) {
      case 'all':
        // 显示所有活跃笔记
        return activeNotebooks;

      case 'favorites':
        // 显示收藏笔记
        return activeNotebooks.filter(n => n.is_favorite);

      case 'independent':
        // 显示独立笔记（无项目关联）
        return activeNotebooks.filter(n => !n.project_id);

      case 'trash':
        // 显示归档笔记
        return notebooks.filter(n => n.is_archived);

      default:
        // 处理项目组：group-xxx
        if (selectorId.startsWith('group-')) {
          const groupId = selectorId.replace('group-', '');
          return activeNotebooks.filter(n => {
            // 情况 1：笔记属于该项目组下的项目
            const project = projectMap.get(n.project_id || '');
            if (project?.project_group_id === groupId) return true;

            // 情况 2：孤儿笔记
            if (!project && n.category === groupId) return true;

            return false;
          });
        }

        // 处理具体项目ID
        return activeNotebooks.filter(n => n.project_id === selectorId);
    }
  }, [activeNotebooks, notebooks, projectMap]);

  return {
    activeNotebooks,
    favoriteCount,
    archivedCount,
    independentCount,
    getFilteredNotebooks,
    getProjectNotebookCount,
    getGroupNotebookCount,
    getOrphanNotebooks,
  };
}
