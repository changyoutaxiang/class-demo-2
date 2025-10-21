/**
 * useTaskDetail Hook 测试
 *
 * 测试覆盖:
 * - Hook 初始化状态
 * - 编辑模式切换
 * - 表单字段更新
 * - 状态管理
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useTaskDetail } from '../../hooks/useTaskDetail';
import type { Task } from '../../types';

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

describe('useTaskDetail', () => {
  const mockTask: Task = {
    id: 'task-1',
    name: 'Test Task',
    description: 'Test Description',
    status: 'todo',
    priority: 'medium',
    project_id: 'project-1',
    created_by: 'user-1',
    created_at: '2025-10-20',
    updated_at: '2025-10-20',
  } as Task;

  // Helper to mock Supabase to return task data
  const mockSupabaseWithTask = (task: Task) => {
    const chain = {
      select: vi.fn(),
      eq: vi.fn(),
      single: vi.fn(),
    };
    chain.select.mockReturnValue(chain);
    chain.eq.mockReturnValue(chain);
    chain.single.mockResolvedValue({ data: task, error: null });
    return chain;
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化', () => {
    it('应该正确初始化 Hook 状态', async () => {
      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: null,
        })
      );

      // taskId is null, so loading should be false immediately (no async load)
      expect(result.current.task).toBeNull();
      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.isEditing).toBe(false);
      expect(result.current.formData).toBeNull();
    });

    it('应该提供所有必要的方法', () => {
      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      expect(typeof result.current.loadTask).toBe('function');
      expect(typeof result.current.startEdit).toBe('function');
      expect(typeof result.current.cancelEdit).toBe('function');
      expect(typeof result.current.updateFormField).toBe('function');
      expect(typeof result.current.saveTask).toBe('function');
      expect(typeof result.current.deleteTask).toBe('function');
      expect(typeof result.current.quickUpdate).toBe('function');
    });
  });

  describe('编辑模式', () => {
    it('startEdit 应该进入编辑模式', async () => {
      (supabase.from as any).mockImplementation(() => mockSupabaseWithTask(mockTask));

      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // Wait for task to load
      await waitFor(() => {
        expect(result.current.task).not.toBeNull();
      });

      // Now enter edit mode
      act(() => {
        result.current.startEdit();
      });

      expect(result.current.isEditing).toBe(true);
      expect(result.current.formData).not.toBeNull();
    });

    it('cancelEdit 应该退出编辑模式', async () => {
      (supabase.from as any).mockImplementation(() => mockSupabaseWithTask(mockTask));

      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // Wait for task to load
      await waitFor(() => {
        expect(result.current.task).not.toBeNull();
      });

      // 先进入编辑模式
      act(() => {
        result.current.startEdit();
      });

      expect(result.current.isEditing).toBe(true);

      // 取消编辑
      act(() => {
        result.current.cancelEdit();
      });

      expect(result.current.isEditing).toBe(false);
      expect(result.current.formData).toBeNull();
    });

    it('编辑模式切换不应该影响原始任务数据', async () => {
      (supabase.from as any).mockImplementation(() => mockSupabaseWithTask(mockTask));

      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // Wait for task to load
      await waitFor(() => {
        expect(result.current.task).not.toBeNull();
      });

      const originalTask = result.current.task;

      // 进入编辑模式
      act(() => {
        result.current.startEdit();
      });

      // 取消编辑
      act(() => {
        result.current.cancelEdit();
      });

      // 原始任务数据不应该被修改
      expect(result.current.task).toEqual(originalTask);
    });
  });

  describe('表单字段更新', () => {
    it('updateFormField 应该更新单个字段', async () => {
      (supabase.from as any).mockImplementation(() => mockSupabaseWithTask(mockTask));

      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // Wait for task to load
      await waitFor(() => {
        expect(result.current.task).not.toBeNull();
      });

      // 先进入编辑模式
      act(() => {
        result.current.startEdit();
      });

      // 更新字段
      act(() => {
        result.current.updateFormField('name', 'Updated Name');
      });

      expect(result.current.formData?.name).toBe('Updated Name');
    });

    it('updateFormField 应该能更新多个字段', async () => {
      (supabase.from as any).mockImplementation(() => mockSupabaseWithTask(mockTask));

      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // Wait for task to load
      await waitFor(() => {
        expect(result.current.task).not.toBeNull();
      });

      act(() => {
        result.current.startEdit();
      });

      act(() => {
        result.current.updateFormField('name', 'New Name');
        result.current.updateFormField('priority', 'high');
        result.current.updateFormField('status', 'in_progress');
      });

      expect(result.current.formData?.name).toBe('New Name');
      expect(result.current.formData?.priority).toBe('high');
      expect(result.current.formData?.status).toBe('in_progress');
    });

    it('未进入编辑模式时 formData 应该为 null', () => {
      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      expect(result.current.formData).toBeNull();
      expect(result.current.isEditing).toBe(false);
    });
  });

  describe('状态管理', () => {
    it('loading 状态应该正确管理', async () => {
      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // Wait for the initial async load to complete
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
    });

    it('error 状态应该可以被设置', () => {
      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // 初始应该没有错误
      expect(result.current.error).toBeNull();
    });

    it('taskId 为 null 时不应该加载任务', () => {
      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: null,
        })
      );

      expect(result.current.task).toBeNull();
      expect(result.current.loading).toBe(false);
    });
  });

  describe('回调函数', () => {
    it('应该支持 onTaskUpdate 回调', () => {
      const onTaskUpdate = vi.fn();

      renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
          onTaskUpdate,
        })
      );

      // Hook 应该正常初始化
      expect(onTaskUpdate).not.toHaveBeenCalled();
    });

    it('应该支持 onError 回调', () => {
      const onError = vi.fn();

      renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
          onError,
        })
      );

      // Hook 应该正常初始化
      expect(onError).not.toHaveBeenCalled();
    });
  });

  describe('表单初始化', () => {
    it('进入编辑模式时应该用任务数据初始化表单', async () => {
      (supabase.from as any).mockImplementation(() => mockSupabaseWithTask(mockTask));

      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // Wait for task to load
      await waitFor(() => {
        expect(result.current.task).not.toBeNull();
      });

      act(() => {
        result.current.startEdit();
      });

      // 表单应该用任务数据初始化
      expect(result.current.formData).toMatchObject({
        name: mockTask.name,
        description: mockTask.description,
        status: mockTask.status,
        priority: mockTask.priority,
      });
    });

    it('表单数据应该独立于原始任务数据', async () => {
      (supabase.from as any).mockImplementation(() => mockSupabaseWithTask(mockTask));

      const { result } = renderHook(() =>
        useTaskDetail({
          taskId: 'task-1',
        })
      );

      // Wait for task to load
      await waitFor(() => {
        expect(result.current.task).not.toBeNull();
      });

      act(() => {
        result.current.startEdit();
      });

      const originalName = result.current.task?.name;

      act(() => {
        result.current.updateFormField('name', 'Changed Name');
      });

      // 原始任务数据不应该改变
      expect(result.current.task?.name).toBe(originalName);
      // 表单数据应该改变
      expect(result.current.formData?.name).toBe('Changed Name');
    });
  });
});
