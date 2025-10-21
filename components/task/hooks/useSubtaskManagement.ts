/**
 * useSubtaskManagement Hook
 *
 * 职责: 子任务 CRUD 和状态管理
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { Subtask, SubtaskCreateFormData, SubtaskEditFormData } from '../types';

export interface UseSubtaskManagementOptions {
  taskId: string | null;
  onSubtasksChange?: (subtasks: Subtask[]) => void;
  onError?: (error: Error) => void;
}

export interface UseSubtaskManagementReturn {
  // 数据状态
  subtasks: Subtask[];
  loading: boolean;
  error: Error | null;

  // UI 状态
  expandedIds: Set<string>;
  isCreating: boolean;
  editingId: string | null;

  // 表单数据
  createForm: SubtaskCreateFormData | null;
  editForm: SubtaskEditFormData | null;

  // 操作方法
  loadSubtasks: () => Promise<void>;
  toggleExpand: (subtaskId: string) => void;

  // 创建
  startCreate: () => void;
  cancelCreate: () => void;
  updateCreateForm: (field: keyof SubtaskCreateFormData, value: unknown) => void;
  createSubtask: () => Promise<void>;

  // 编辑
  startEdit: (subtask: Subtask) => void;
  cancelEdit: () => void;
  updateEditForm: (field: keyof SubtaskEditFormData, value: unknown) => void;
  saveEdit: () => Promise<void>;

  // 删除
  deleteSubtask: (subtaskId: string) => Promise<void>;

  // 快速更新(不进入编辑模式)
  updateSubtask: (subtaskId: string, updates: Partial<Subtask>) => Promise<void>;

  // 状态切换
  toggleStatus: (subtaskId: string) => Promise<void>;
}

export function useSubtaskManagement({
  taskId,
  onSubtasksChange,
  onError,
}: UseSubtaskManagementOptions): UseSubtaskManagementReturn {
  // ========== State ==========
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [createForm, setCreateForm] = useState<SubtaskCreateFormData | null>(null);
  const [editForm, setEditForm] = useState<SubtaskEditFormData | null>(null);

  // 使用useRef稳定化回调函数,避免useEffect依赖问题
  const onSubtasksChangeRef = useRef(onSubtasksChange);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onSubtasksChangeRef.current = onSubtasksChange;
    onErrorRef.current = onError;
  });

  // ========== 加载子任务 ==========
  const loadSubtasks = useCallback(async () => {
    if (!taskId) {
      setSubtasks([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('subtasks')
        .select('*')
        .eq('task_id', taskId)
        .order('position', { ascending: true });

      if (fetchError) throw fetchError;

      setSubtasks((data as Subtask[]) || []);
      onSubtasksChangeRef.current?.((data as Subtask[]) || []);
    } catch (err) {
      const error = err as Error;
      setError(error);
      onErrorRef.current?.(error);
      console.error('加载子任务失败:', error);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  // ========== 自动加载 ==========
  useEffect(() => {
    loadSubtasks();
  }, [loadSubtasks]);

  // ========== 展开/收起 ==========
  const toggleExpand = useCallback((subtaskId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(subtaskId)) {
        next.delete(subtaskId);
      } else {
        next.add(subtaskId);
      }
      return next;
    });
  }, []);

  // ========== 创建子任务 ==========
  const startCreate = useCallback(() => {
    if (!taskId) return;

    setCreateForm({
      task_id: taskId,
      name: '',
      description: null,
      status: 'todo',
      owner: null,
      user_id: null,
      due_date: null,
      estimated_cost: null,
      position: subtasks.length,
    });

    setIsCreating(true);
  }, [taskId, subtasks.length]);

  const cancelCreate = useCallback(() => {
    setIsCreating(false);
    setCreateForm(null);
  }, []);

  const updateCreateForm = useCallback((field: keyof SubtaskCreateFormData, value: unknown) => {
    setCreateForm((prev) => {
      if (!prev) return null;
      return { ...prev, [field]: value };
    });
  }, []);

  const createSubtask = useCallback(async () => {
    if (!createForm || !createForm.name.trim()) {
      onErrorRef.current?.(new Error('请输入子任务名称'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: insertError } = await supabase
        .from('subtasks')
        .insert({
          task_id: createForm.task_id,
          name: createForm.name.trim(),
          description: createForm.description,
          status: createForm.status,
          owner: createForm.owner,
          user_id: createForm.user_id,
          due_date: createForm.due_date,
          estimated_cost: createForm.estimated_cost,
          position: createForm.position,
        })
        .select('*')
        .single();

      if (insertError) throw insertError;

      // 添加到列表
      const newSubtasks = [...subtasks, data as Subtask];
      setSubtasks(newSubtasks);
      onSubtasksChangeRef.current?.(newSubtasks);

      // 重置表单
      setIsCreating(false);
      setCreateForm(null);
    } catch (err) {
      const error = err as Error;
      setError(error);
      onErrorRef.current?.(error);
      console.error('创建子任务失败:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [createForm, subtasks]);

  // ========== 编辑子任务 ==========
  const startEdit = useCallback((subtask: Subtask) => {
    setEditForm({
      name: subtask.name,
      description: subtask.description,
      status: subtask.status,
      assigned_to: subtask.assigned_to,
      user_id: subtask.user_id,
      due_date: subtask.due_date,
      estimated_cost: subtask.estimated_cost,
      position: subtask.position,
    });

    setEditingId(subtask.id);
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditForm(null);
  }, []);

  const updateEditForm = useCallback((field: keyof SubtaskEditFormData, value: unknown) => {
    setEditForm((prev) => {
      if (!prev) return null;
      return { ...prev, [field]: value };
    });
  }, []);

  const saveEdit = useCallback(async () => {
    if (!editForm || !editingId || !editForm.name.trim()) {
      onErrorRef.current?.(new Error('请输入子任务名称'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: updateError } = await supabase
        .from('subtasks')
        .update({
          name: editForm.name.trim(),
          description: editForm.description,
          status: editForm.status,
          owner: editForm.owner,
          user_id: editForm.user_id,
          due_date: editForm.due_date,
          estimated_cost: editForm.estimated_cost,
          position: editForm.position,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingId)
        .select('*')
        .single();

      if (updateError) throw updateError;

      // 更新列表
      const newSubtasks = subtasks.map((s) => (s.id === editingId ? (data as Subtask) : s));
      setSubtasks(newSubtasks);
      onSubtasksChangeRef.current?.(newSubtasks);

      // 重置表单
      setEditingId(null);
      setEditForm(null);
    } catch (err) {
      const error = err as Error;
      setError(error);
      onErrorRef.current?.(error);
      console.error('保存子任务失败:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [editForm, editingId, subtasks]);

  // ========== 删除子任务 ==========
  const deleteSubtask = useCallback(
    async (subtaskId: string) => {
      setLoading(true);
      setError(null);

      try {
        const { error: deleteError } = await supabase.from('subtasks').delete().eq('id', subtaskId);

        if (deleteError) throw deleteError;

        // 从列表移除
        const newSubtasks = subtasks.filter((s) => s.id !== subtaskId);
        setSubtasks(newSubtasks);
        onSubtasksChangeRef.current?.(newSubtasks);
      } catch (err) {
        const error = err as Error;
        setError(error);
        onErrorRef.current?.(error);
        console.error('删除子任务失败:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [subtasks]
  );

  // ========== 快速更新子任务(不进入编辑模式) ==========
  const updateSubtask = useCallback(
    async (subtaskId: string, updates: Partial<Subtask>) => {
      setLoading(true);
      setError(null);

      try {
        const { data, error: updateError } = await supabase
          .from('subtasks')
          .update({
            ...updates,
            updated_at: new Date().toISOString(),
          })
          .eq('id', subtaskId)
          .select('*')
          .single();

        if (updateError) throw updateError;

        // 更新列表
        const newSubtasks = subtasks.map((s) => (s.id === subtaskId ? (data as Subtask) : s));
        setSubtasks(newSubtasks);
        onSubtasksChangeRef.current?.(newSubtasks);
      } catch (err) {
        const error = err as Error;
        setError(error);
        onErrorRef.current?.(error);
        console.error('更新子任务失败:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [subtasks]
  );

  // ========== 状态切换 ==========
  const toggleStatus = useCallback(
    async (subtaskId: string) => {
      const subtask = subtasks.find((s) => s.id === subtaskId);
      if (!subtask) return;

      // 完整的状态切换流程
      const statusFlow: Record<string, string> = {
        planning: 'todo',
        todo: 'in_progress',
        in_progress: 'done',
        blocked: 'in_progress', // 从阻塞状态恢复
        pending: 'todo', // 从暂停状态恢复
        done: 'todo', // 允许重新打开
      };

      const newStatus = statusFlow[subtask.status || 'todo'] || 'todo';

      setLoading(true);
      setError(null);

      try {
        const { data, error: updateError } = await supabase
          .from('subtasks')
          .update({
            status: newStatus,
            updated_at: new Date().toISOString(),
          })
          .eq('id', subtaskId)
          .select('*')
          .single();

        if (updateError) throw updateError;

        // 更新列表
        const newSubtasks = subtasks.map((s) => (s.id === subtaskId ? (data as Subtask) : s));
        setSubtasks(newSubtasks);
        onSubtasksChangeRef.current?.(newSubtasks);
      } catch (err) {
        const error = err as Error;
        setError(error);
        onErrorRef.current?.(error);
        console.error('切换子任务状态失败:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [subtasks]
  );

  return {
    // 数据状态
    subtasks,
    loading,
    error,

    // UI 状态
    expandedIds,
    isCreating,
    editingId,

    // 表单数据
    createForm,
    editForm,

    // 操作方法
    loadSubtasks,
    toggleExpand,

    // 创建
    startCreate,
    cancelCreate,
    updateCreateForm,
    createSubtask,

    // 编辑
    startEdit,
    cancelEdit,
    updateEditForm,
    saveEdit,

    // 删除
    deleteSubtask,

    // 快速更新
    updateSubtask,

    // 状态切换
    toggleStatus,
  };
}
