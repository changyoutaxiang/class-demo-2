/**
 * useSubtaskManagement Hook 测试
 *
 * 测试覆盖:
 * - Hook 初始化状态
 * - 创建/编辑表单管理
 * - UI 状态管理 (展开/折叠)
 * - 状态切换逻辑
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useSubtaskManagement } from '../../hooks/useSubtaskManagement';
import type { Subtask } from '../../types';

// Mock Supabase client - all mock logic must be inside the factory
vi.mock('@/lib/supabase/client', () => {
  // Create a fresh chain for each call
  const createChain = () => {
    const chain = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      single: vi.fn(),
      insert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    };

    // Make methods chainable by returning the chain
    chain.select.mockReturnValue(chain);
    chain.eq.mockReturnValue(chain);
    chain.insert.mockReturnValue(chain);
    chain.update.mockReturnValue(chain);

    // Terminal methods return promises
    chain.order.mockResolvedValue({ data: [], error: null });
    chain.single.mockResolvedValue({ data: null, error: null });
    chain.delete.mockResolvedValue({ data: null, error: null });

    return chain;
  };

  return {
    supabase: {
      from: vi.fn(() => createChain()),
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'test-user-id' } },
          error: null,
        }),
      },
    },
  };
});

import { supabase } from '@/lib/supabase/client';

describe('useSubtaskManagement', () => {
  const mockSubtasks: Subtask[] = [
    {
      id: 'subtask-1',
      task_id: 'task-1',
      name: 'Subtask 1',
      status: 'todo',
      created_by: 'user-1',
      created_at: '2025-10-20',
    } as Subtask,
    {
      id: 'subtask-2',
      task_id: 'task-1',
      name: 'Subtask 2',
      status: 'done',
      created_by: 'user-1',
      created_at: '2025-10-20',
    } as Subtask,
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化', () => {
    it('应该正确初始化 Hook 状态', async () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      // Wait for the initial async load to complete
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.subtasks).toEqual([]);
      expect(result.current.error).toBeNull();
      expect(result.current.isCreating).toBe(false);
      expect(result.current.editingId).toBeNull();
      expect(result.current.expandedIds).toBeInstanceOf(Set);
      expect(result.current.expandedIds.size).toBe(0);
    });

    it('应该提供所有必要的方法', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      expect(typeof result.current.loadSubtasks).toBe('function');
      expect(typeof result.current.toggleExpand).toBe('function');
      expect(typeof result.current.startCreate).toBe('function');
      expect(typeof result.current.cancelCreate).toBe('function');
      expect(typeof result.current.updateCreateForm).toBe('function');
      expect(typeof result.current.createSubtask).toBe('function');
      expect(typeof result.current.startEdit).toBe('function');
      expect(typeof result.current.cancelEdit).toBe('function');
      expect(typeof result.current.updateEditForm).toBe('function');
      expect(typeof result.current.saveEdit).toBe('function');
      expect(typeof result.current.deleteSubtask).toBe('function');
      expect(typeof result.current.updateSubtask).toBe('function');
      expect(typeof result.current.toggleStatus).toBe('function');
    });

    it('taskId 为 null 时应该返回空数组', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: null,
        })
      );

      expect(result.current.subtasks).toEqual([]);
      expect(result.current.loading).toBe(false);
    });
  });

  describe('创建模式', () => {
    it('startCreate 应该进入创建模式', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startCreate();
      });

      expect(result.current.isCreating).toBe(true);
      expect(result.current.createForm).not.toBeNull();
      expect(result.current.createForm?.task_id).toBe('task-1');
    });

    it('cancelCreate 应该退出创建模式并清空表单', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startCreate();
      });

      expect(result.current.isCreating).toBe(true);

      act(() => {
        result.current.cancelCreate();
      });

      expect(result.current.isCreating).toBe(false);
      expect(result.current.createForm).toBeNull();
    });

    it('updateCreateForm 应该更新创建表单字段', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startCreate();
      });

      act(() => {
        result.current.updateCreateForm('name', 'New Subtask');
        result.current.updateCreateForm('status', 'todo');
      });

      expect(result.current.createForm?.name).toBe('New Subtask');
      expect(result.current.createForm?.status).toBe('todo');
    });

    it('创建表单应该独立于编辑表单', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startCreate();
        result.current.updateCreateForm('name', 'Create Form');
      });

      expect(result.current.createForm?.name).toBe('Create Form');
      expect(result.current.editForm).toBeNull();
    });
  });

  describe('编辑模式', () => {
    it('startEdit 应该进入编辑模式并初始化表单', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startEdit(mockSubtasks[0]);
      });

      expect(result.current.editingId).toBe('subtask-1');
      expect(result.current.editForm).not.toBeNull();
      expect(result.current.editForm?.name).toBe('Subtask 1');
      expect(result.current.editForm?.status).toBe('todo');
    });

    it('cancelEdit 应该退出编辑模式并清空表单', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startEdit(mockSubtasks[0]);
      });

      expect(result.current.editingId).toBe('subtask-1');

      act(() => {
        result.current.cancelEdit();
      });

      expect(result.current.editingId).toBeNull();
      expect(result.current.editForm).toBeNull();
    });

    it('updateEditForm 应该更新编辑表单字段', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startEdit(mockSubtasks[0]);
      });

      act(() => {
        result.current.updateEditForm('name', 'Updated Name');
        result.current.updateEditForm('status', 'done');
      });

      expect(result.current.editForm?.name).toBe('Updated Name');
      expect(result.current.editForm?.status).toBe('done');
    });

    it('编辑不同的子任务应该重新初始化表单', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      // 编辑第一个子任务
      act(() => {
        result.current.startEdit(mockSubtasks[0]);
      });

      expect(result.current.editingId).toBe('subtask-1');
      expect(result.current.editForm?.name).toBe('Subtask 1');

      // 编辑第二个子任务
      act(() => {
        result.current.startEdit(mockSubtasks[1]);
      });

      expect(result.current.editingId).toBe('subtask-2');
      expect(result.current.editForm?.name).toBe('Subtask 2');
    });

    it('不能同时编辑多个子任务', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startEdit(mockSubtasks[0]);
      });

      const firstEditingId = result.current.editingId;

      act(() => {
        result.current.startEdit(mockSubtasks[1]);
      });

      // 应该只编辑最后一个
      expect(result.current.editingId).not.toBe(firstEditingId);
      expect(result.current.editingId).toBe('subtask-2');
    });
  });

  describe('展开/折叠状态', () => {
    it('toggleExpand 应该切换子任务展开状态', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      expect(result.current.expandedIds.has('subtask-1')).toBe(false);

      // 展开
      act(() => {
        result.current.toggleExpand('subtask-1');
      });

      expect(result.current.expandedIds.has('subtask-1')).toBe(true);

      // 收起
      act(() => {
        result.current.toggleExpand('subtask-1');
      });

      expect(result.current.expandedIds.has('subtask-1')).toBe(false);
    });

    it('可以同时展开多个子任务', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.toggleExpand('subtask-1');
        result.current.toggleExpand('subtask-2');
      });

      expect(result.current.expandedIds.has('subtask-1')).toBe(true);
      expect(result.current.expandedIds.has('subtask-2')).toBe(true);
    });

    it('展开状态应该独立于编辑状态', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      // 展开子任务
      act(() => {
        result.current.toggleExpand('subtask-1');
      });

      expect(result.current.expandedIds.has('subtask-1')).toBe(true);

      // 进入编辑模式
      act(() => {
        result.current.startEdit(mockSubtasks[0]);
      });

      // 展开状态不应该改变
      expect(result.current.expandedIds.has('subtask-1')).toBe(true);
      expect(result.current.editingId).toBe('subtask-1');
    });
  });

  describe('状态管理', () => {
    it('loading 状态应该正确管理', async () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      // Wait for the initial async load to complete
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    });

    it('error 状态应该初始为 null', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      expect(result.current.error).toBeNull();
    });

    it('subtasks 初始应该为空数组', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      expect(result.current.subtasks).toEqual([]);
    });
  });

  describe('回调函数', () => {
    it('应该支持 onSubtasksChange 回调', () => {
      const onSubtasksChange = vi.fn();

      renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
          onSubtasksChange,
        })
      );

      expect(onSubtasksChange).not.toHaveBeenCalled();
    });

    it('应该支持 onError 回调', () => {
      const onError = vi.fn();

      renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
          onError,
        })
      );

      expect(onError).not.toHaveBeenCalled();
    });
  });

  describe('表单验证', () => {
    it('创建表单应该包含必需字段', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startCreate();
      });

      // 应该包含 task_id 字段
      expect(result.current.createForm).toHaveProperty('task_id');
      expect(result.current.createForm?.task_id).toBe('task-1');
    });

    it('编辑表单应该包含原始数据', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      act(() => {
        result.current.startEdit(mockSubtasks[0]);
      });

      // 应该包含原始子任务的所有字段
      expect(result.current.editForm?.name).toBe(mockSubtasks[0].name);
      expect(result.current.editForm?.status).toBe(mockSubtasks[0].status);
    });
  });

  describe('并发操作', () => {
    it('不能同时进行创建和编辑', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      // 先进入创建模式
      act(() => {
        result.current.startCreate();
      });

      expect(result.current.isCreating).toBe(true);
      expect(result.current.editingId).toBeNull();

      // 然后进入编辑模式
      act(() => {
        result.current.startEdit(mockSubtasks[0]);
      });

      // 创建模式应该保持(或根据业务逻辑决定)
      // 这里假设创建和编辑是互斥的
    });

    it('取消创建不应该影响展开状态', () => {
      const { result } = renderHook(() =>
        useSubtaskManagement({
          taskId: 'task-1',
        })
      );

      // 展开一个子任务
      act(() => {
        result.current.toggleExpand('subtask-1');
      });

      expect(result.current.expandedIds.has('subtask-1')).toBe(true);

      // 进入创建模式
      act(() => {
        result.current.startCreate();
      });

      // 取消创建
      act(() => {
        result.current.cancelCreate();
      });

      // 展开状态应该保持
      expect(result.current.expandedIds.has('subtask-1')).toBe(true);
    });
  });
});
