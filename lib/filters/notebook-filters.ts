/**
 * 统一的笔记本筛选逻辑
 * 用于项目树、列表视图、画廊视图等多个组件
 */

import type { NotebookWithRelations } from '@/types/notebook';

// 特殊筛选器常量
export const SPECIAL_FILTERS = {
  TRASH: 'trash',
  FAVORITES: 'favorites',
  INDEPENDENT: 'independent',
  ALL: 'all',
  GROUP_PREFIX: 'group-',
} as const;

export type SpecialFilterType = typeof SPECIAL_FILTERS[keyof typeof SPECIAL_FILTERS];

// 笔记本筛选器接口
export interface NotebookFilters {
  // 搜索关键词
  search?: string;

  // 项目或项目组 ID (可以是特殊值如 'trash', 'favorites' 等)
  projectOrGroupId?: string | null;

  // 项目列表 (用于项目组筛选)
  projects?: Array<{
    id: string;
    project_group_id?: string | null;
  }>;

  // 标签筛选
  tags?: string[];

  // 收藏筛选
  isFavorite?: boolean;

  // 归档筛选
  isArchived?: boolean;

  // 文档类型筛选
  documentType?: string;

  // 时间范围筛选
  dateRange?: {
    start?: Date;
    end?: Date;
  };
}

/**
 * 应用筛选逻辑
 * @param notebooks 笔记列表
 * @param filters 筛选条件
 * @returns 筛选后的笔记列表
 */
export function applyFilters(
  notebooks: NotebookWithRelations[],
  filters: NotebookFilters
): NotebookWithRelations[] {
  let result = notebooks;

  // 1. 特殊筛选：最近删除
  if (filters.projectOrGroupId === SPECIAL_FILTERS.TRASH) {
    return result.filter(nb => nb.is_archived);
  }

  // 2. 特殊筛选：收藏
  if (filters.projectOrGroupId === SPECIAL_FILTERS.FAVORITES) {
    return result.filter(nb => nb.is_favorite && !nb.is_archived);
  }

  // 3. 过滤已归档的笔记（除非明确查询归档）
  if (filters.isArchived === undefined || filters.isArchived === false) {
    result = result.filter(nb => !nb.is_archived);
  } else {
    result = result.filter(nb => nb.is_archived);
  }

  // 4. 项目/项目组筛选
  if (filters.projectOrGroupId) {
    if (filters.projectOrGroupId.startsWith(SPECIAL_FILTERS.GROUP_PREFIX)) {
      // 项目组筛选
      const groupId = filters.projectOrGroupId.replace(SPECIAL_FILTERS.GROUP_PREFIX, '');
      const groupProjectIds = (filters.projects || [])
        .filter(p => p.project_group_id === groupId)
        .map(p => p.id);

      result = result.filter(nb =>
        nb.project_id && groupProjectIds.includes(nb.project_id)
      );
    } else if (filters.projectOrGroupId === SPECIAL_FILTERS.INDEPENDENT) {
      // 独立笔记（无项目关联）
      result = result.filter(nb => !nb.project_id);
    } else if (filters.projectOrGroupId !== SPECIAL_FILTERS.ALL) {
      // 具体项目
      result = result.filter(nb => nb.project_id === filters.projectOrGroupId);
    }
  }

  // 5. 搜索过滤
  if (filters.search?.trim()) {
    const query = filters.search.toLowerCase();
    result = result.filter(nb =>
      nb.title.toLowerCase().includes(query) ||
      (nb.content || '').toLowerCase().includes(query) ||
      (nb.ai_summary || '').toLowerCase().includes(query) ||
      (nb.ai_keywords || []).some(kw => kw.toLowerCase().includes(query))
    );
  }

  // 6. 标签筛选
  if (filters.tags && filters.tags.length > 0) {
    result = result.filter(nb =>
      filters.tags!.some(tag => nb.tags?.includes(tag))
    );
  }

  // 7. 收藏筛选
  if (filters.isFavorite !== undefined) {
    result = result.filter(nb => nb.is_favorite === filters.isFavorite);
  }

  // 8. 文档类型筛选
  if (filters.documentType) {
    result = result.filter(nb => nb.type === filters.documentType);
  }

  // 9. 时间范围筛选
  if (filters.dateRange) {
    if (filters.dateRange.start) {
      result = result.filter(nb =>
        new Date(nb.updated_at) >= filters.dateRange!.start!
      );
    }
    if (filters.dateRange.end) {
      result = result.filter(nb =>
        new Date(nb.updated_at) <= filters.dateRange!.end!
      );
    }
  }

  return result;
}

/**
 * 排序笔记列表
 * @param notebooks 笔记列表
 * @param sortBy 排序方式
 * @returns 排序后的笔记列表
 */
export function sortNotebooks(
  notebooks: NotebookWithRelations[],
  sortBy: 'updated' | 'created' | 'title' | 'quality' = 'updated'
): NotebookWithRelations[] {
  return [...notebooks].sort((a, b) => {
    switch (sortBy) {
      case 'title':
        return a.title.localeCompare(b.title);

      case 'created':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();

      case 'quality':
        // AI 质量分数排序（高 -> 低）
        return (b.ai_quality_score || 0) - (a.ai_quality_score || 0);

      case 'updated':
      default:
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    }
  });
}

/**
 * 统计笔记数量（按项目/项目组）
 * @param notebooks 笔记列表
 * @param projectOrGroupId 项目或项目组 ID
 * @param projects 项目列表
 * @returns 笔记数量
 */
export function countNotebooks(
  notebooks: NotebookWithRelations[],
  projectOrGroupId: string | null,
  projects?: Array<{ id: string; project_group_id?: string | null }>
): number {
  const filters: NotebookFilters = {
    projectOrGroupId,
    projects,
  };
  return applyFilters(notebooks, filters).length;
}

/**
 * 获取孤儿笔记（没有项目关联的笔记）
 * @param notebooks 笔记列表
 * @returns 孤儿笔记列表
 */
export function getOrphanNotebooks(
  notebooks: NotebookWithRelations[]
): NotebookWithRelations[] {
  return notebooks.filter(nb => !nb.project_id && !nb.is_archived);
}

/**
 * 按项目分组笔记
 * @param notebooks 笔记列表
 * @returns 按项目 ID 分组的 Map
 */
export function groupNotebooksByProject(
  notebooks: NotebookWithRelations[]
): Map<string, NotebookWithRelations[]> {
  const grouped = new Map<string, NotebookWithRelations[]>();

  notebooks.forEach(nb => {
    if (!nb.project_id) return;

    if (!grouped.has(nb.project_id)) {
      grouped.set(nb.project_id, []);
    }
    grouped.get(nb.project_id)!.push(nb);
  });

  return grouped;
}

/**
 * 获取所有唯一标签
 * @param notebooks 笔记列表
 * @returns 标签数组
 */
export function getAllTags(notebooks: NotebookWithRelations[]): string[] {
  const tagsSet = new Set<string>();

  notebooks.forEach(nb => {
    if (nb.tags && Array.isArray(nb.tags)) {
      nb.tags.forEach(tag => tagsSet.add(tag));
    }
  });

  return Array.from(tagsSet).sort();
}

/**
 * 获取所有文档类型
 * @param notebooks 笔记列表
 * @returns 文档类型数组
 */
export function getAllDocumentTypes(notebooks: NotebookWithRelations[]): string[] {
  const typesSet = new Set<string>();

  notebooks.forEach(nb => {
    if (nb.type) {
      typesSet.add(nb.type);
    }
  });

  return Array.from(typesSet).sort();
}
