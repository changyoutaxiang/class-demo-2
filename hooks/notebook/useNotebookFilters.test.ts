/**
 * useNotebookFilters Hook 单元测试
 *
 * 测试统一筛选逻辑的所有功能：
 * 1. 基础筛选（活跃/归档/收藏/独立）
 * 2. 项目笔记统计
 * 3. 项目组笔记统计（包括孤儿笔记）
 * 4. 复杂筛选场景（选择器）
 */

import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useNotebookFilters, type NotebookFiltersOptions } from './useNotebookFilters';
import type { NotebookWithRelations } from '@/types/notebook';

// 测试数据生成器
function createMockNotebook(overrides: Partial<NotebookWithRelations> = {}): NotebookWithRelations {
  return {
    id: `notebook-${Math.random()}`,
    title: '测试笔记',
    content: '测试内容',
    content_type: 'markdown',
    tags: null,
    is_favorite: false,
    is_archived: false,
    project_id: null,
    category: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('useNotebookFilters', () => {
  describe('基础筛选', () => {
    it('应该正确过滤活跃笔记（排除归档）', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', is_archived: false }),
        createMockNotebook({ id: 'n2', is_archived: true }),
        createMockNotebook({ id: 'n3', is_archived: false }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      expect(result.current.activeNotebooks).toHaveLength(2);
      expect(result.current.activeNotebooks.map(n => n.id)).toEqual(['n1', 'n3']);
    });

    it('应该正确统计收藏笔记数量', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ is_favorite: true, is_archived: false }),
        createMockNotebook({ is_favorite: true, is_archived: true }), // 归档的不计入
        createMockNotebook({ is_favorite: false, is_archived: false }),
        createMockNotebook({ is_favorite: true, is_archived: false }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      expect(result.current.favoriteCount).toBe(2);
    });

    it('应该正确统计归档笔记数量', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ is_archived: false }),
        createMockNotebook({ is_archived: true }),
        createMockNotebook({ is_archived: true }),
        createMockNotebook({ is_archived: false }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      expect(result.current.archivedCount).toBe(2);
    });

    it('应该正确统计独立笔记数量（无项目关联）', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ project_id: null, is_archived: false }),
        createMockNotebook({ project_id: 'proj-1', is_archived: false }),
        createMockNotebook({ project_id: null, is_archived: false }),
        createMockNotebook({ project_id: null, is_archived: true }), // 归档的不计入
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      expect(result.current.independentCount).toBe(2);
    });
  });

  describe('项目笔记统计', () => {
    it('应该正确统计每个项目的笔记数量', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ project_id: 'proj-1', is_archived: false }),
        createMockNotebook({ project_id: 'proj-1', is_archived: false }),
        createMockNotebook({ project_id: 'proj-2', is_archived: false }),
        createMockNotebook({ project_id: 'proj-1', is_archived: true }), // 归档不计入
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      expect(result.current.getProjectNotebookCount('proj-1')).toBe(2);
      expect(result.current.getProjectNotebookCount('proj-2')).toBe(1);
      expect(result.current.getProjectNotebookCount('proj-3')).toBe(0);
    });
  });

  describe('项目组笔记统计（包括孤儿笔记）', () => {
    it('应该统计项目组下所有项目的笔记', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ project_id: 'proj-1', is_archived: false }),
        createMockNotebook({ project_id: 'proj-2', is_archived: false }),
        createMockNotebook({ project_id: 'proj-3', is_archived: false }),
      ];

      const projects = [
        { id: 'proj-1', name: '项目1', project_group_id: 'group-1' },
        { id: 'proj-2', name: '项目2', project_group_id: 'group-1' },
        { id: 'proj-3', name: '项目3', project_group_id: 'group-2' },
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects,
          projectGroups: [],
        })
      );

      expect(result.current.getGroupNotebookCount('group-1')).toBe(2);
      expect(result.current.getGroupNotebookCount('group-2')).toBe(1);
    });

    it('应该将孤儿笔记（项目已删除但category存在）计入项目组', () => {
      const notebooks: NotebookWithRelations[] = [
        // 正常项目笔记
        createMockNotebook({ project_id: 'proj-1', category: 'group-1', is_archived: false }),
        // 孤儿笔记（项目已删除，但category记录了原项目组）
        createMockNotebook({ project_id: 'deleted-proj', category: 'group-1', is_archived: false }),
        createMockNotebook({ project_id: 'deleted-proj-2', category: 'group-2', is_archived: false }),
      ];

      const projects = [
        { id: 'proj-1', name: '项目1', project_group_id: 'group-1' },
        // deleted-proj 和 deleted-proj-2 不在项目列表中
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects,
          projectGroups: [],
        })
      );

      // group-1: 1个正常笔记 + 1个孤儿笔记 = 2
      expect(result.current.getGroupNotebookCount('group-1')).toBe(2);
      // group-2: 1个孤儿笔记
      expect(result.current.getGroupNotebookCount('group-2')).toBe(1);
    });

    it('应该正确获取孤儿笔记列表', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', project_id: 'proj-1', category: 'group-1', is_archived: false }),
        createMockNotebook({ id: 'n2', project_id: 'deleted-proj', category: 'group-1', is_archived: false }),
        createMockNotebook({ id: 'n3', project_id: 'deleted-proj-2', category: 'group-1', is_archived: false }),
      ];

      const projects = [
        { id: 'proj-1', name: '项目1', project_group_id: 'group-1' },
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects,
          projectGroups: [],
        })
      );

      const orphans = result.current.getOrphanNotebooks('group-1');
      expect(orphans).toHaveLength(2);
      expect(orphans.map(n => n.id)).toEqual(['n2', 'n3']);
    });
  });

  describe('选择器筛选', () => {
    it('选择器 "all" 应该返回所有活跃笔记', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', is_archived: false }),
        createMockNotebook({ id: 'n2', is_archived: true }),
        createMockNotebook({ id: 'n3', is_archived: false }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      const filtered = result.current.getFilteredNotebooks('all');
      expect(filtered).toHaveLength(2);
      expect(filtered.map(n => n.id)).toEqual(['n1', 'n3']);
    });

    it('选择器 "favorites" 应该只返回收藏笔记', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', is_favorite: true, is_archived: false }),
        createMockNotebook({ id: 'n2', is_favorite: false, is_archived: false }),
        createMockNotebook({ id: 'n3', is_favorite: true, is_archived: false }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      const filtered = result.current.getFilteredNotebooks('favorites');
      expect(filtered).toHaveLength(2);
      expect(filtered.map(n => n.id)).toEqual(['n1', 'n3']);
    });

    it('选择器 "independent" 应该只返回独立笔记', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', project_id: null, is_archived: false }),
        createMockNotebook({ id: 'n2', project_id: 'proj-1', is_archived: false }),
        createMockNotebook({ id: 'n3', project_id: null, is_archived: false }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      const filtered = result.current.getFilteredNotebooks('independent');
      expect(filtered).toHaveLength(2);
      expect(filtered.map(n => n.id)).toEqual(['n1', 'n3']);
    });

    it('选择器 "trash" 应该返回归档笔记', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', is_archived: false }),
        createMockNotebook({ id: 'n2', is_archived: true }),
        createMockNotebook({ id: 'n3', is_archived: true }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      const filtered = result.current.getFilteredNotebooks('trash');
      expect(filtered).toHaveLength(2);
      expect(filtered.map(n => n.id)).toEqual(['n2', 'n3']);
    });

    it('选择器 "group-xxx" 应该返回项目组笔记（包括孤儿笔记）', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', project_id: 'proj-1', category: 'group-1', is_archived: false }),
        createMockNotebook({ id: 'n2', project_id: 'deleted-proj', category: 'group-1', is_archived: false }),
        createMockNotebook({ id: 'n3', project_id: 'proj-2', category: 'group-2', is_archived: false }),
      ];

      const projects = [
        { id: 'proj-1', name: '项目1', project_group_id: 'group-1' },
        { id: 'proj-2', name: '项目2', project_group_id: 'group-2' },
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects,
          projectGroups: [],
        })
      );

      const group1Filtered = result.current.getFilteredNotebooks('group-group-1');
      expect(group1Filtered).toHaveLength(2); // n1 + n2 (孤儿)
      expect(group1Filtered.map(n => n.id)).toEqual(['n1', 'n2']);

      const group2Filtered = result.current.getFilteredNotebooks('group-group-2');
      expect(group2Filtered).toHaveLength(1); // n3
    });

    it('选择器为项目ID应该返回该项目的笔记', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', project_id: 'proj-1', is_archived: false }),
        createMockNotebook({ id: 'n2', project_id: 'proj-2', is_archived: false }),
        createMockNotebook({ id: 'n3', project_id: 'proj-1', is_archived: false }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      const proj1Filtered = result.current.getFilteredNotebooks('proj-1');
      expect(proj1Filtered).toHaveLength(2);
      expect(proj1Filtered.map(n => n.id)).toEqual(['n1', 'n3']);
    });

    it('选择器为 null 应该返回所有活跃笔记', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ id: 'n1', is_archived: false }),
        createMockNotebook({ id: 'n2', is_archived: true }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      const filtered = result.current.getFilteredNotebooks(null);
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('n1');
    });
  });

  describe('边界情况', () => {
    it('应该处理空数据', () => {
      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks: [],
          projects: [],
          projectGroups: [],
        })
      );

      expect(result.current.activeNotebooks).toHaveLength(0);
      expect(result.current.favoriteCount).toBe(0);
      expect(result.current.archivedCount).toBe(0);
      expect(result.current.independentCount).toBe(0);
      expect(result.current.getProjectNotebookCount('any-id')).toBe(0);
      expect(result.current.getGroupNotebookCount('any-id')).toBe(0);
    });

    it('应该处理所有笔记都归档的情况', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ is_archived: true }),
        createMockNotebook({ is_archived: true }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [],
          projectGroups: [],
        })
      );

      expect(result.current.activeNotebooks).toHaveLength(0);
      expect(result.current.archivedCount).toBe(2);
    });

    it('应该处理笔记有 project_id 但项目列表为空的情况', () => {
      const notebooks: NotebookWithRelations[] = [
        createMockNotebook({ project_id: 'proj-1', category: 'group-1', is_archived: false }),
      ];

      const { result } = renderHook(() =>
        useNotebookFilters({
          notebooks,
          projects: [], // 项目列表为空
          projectGroups: [],
        })
      );

      // 应该被视为孤儿笔记
      const orphans = result.current.getOrphanNotebooks('group-1');
      expect(orphans).toHaveLength(1);
    });
  });
});
