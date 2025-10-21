/**
 * useTaskDetail Hook
 *
 * 职责: 任务详情数据加载和基本信息管理
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { Task, TaskEditFormData } from '../types';

export interface UseTaskDetailOptions {
  taskId: string | null;
  onTaskUpdate?: (task: Task) => void;
  onError?: (error: Error) => void;
}

export interface UseTaskDetailReturn {
  // 数据状态
  task: Task | null;
  loading: boolean;
  error: Error | null;

  // 编辑状态
  isEditing: boolean;
  formData: TaskEditFormData | null;
  setFormData: React.Dispatch<React.SetStateAction<TaskEditFormData | null>>;

  // 操作方法
  loadTask: () => Promise<void>;
  startEdit: () => void;
  cancelEdit: () => void;
  updateFormField: (field: keyof TaskEditFormData, value: unknown) => void;
  saveTask: () => Promise<void>;
  deleteTask: () => Promise<void>;

  // 快速更新(不进入编辑模式)
  quickUpdate: (updates: Partial<TaskEditFormData>) => Promise<void>;
}

export function useTaskDetail({
  taskId,
  onTaskUpdate,
  onError,
}: UseTaskDetailOptions): UseTaskDetailReturn {
  // ========== State ==========
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<TaskEditFormData | null>(null);

  // 用于防止重复加载
  const loadedRef = useRef(false);
  const currentTaskIdRef = useRef<string | null>(null);

  // 使用useRef稳定化回调函数,避免useEffect依赖问题
  const onTaskUpdateRef = useRef(onTaskUpdate);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onTaskUpdateRef.current = onTaskUpdate;
    onErrorRef.current = onError;
  });

  // ========== 加载任务详情 ==========
  const loadTask = useCallback(async () => {
    if (!taskId) {
      setTask(null);
      return;
    }

    // 防止重复加载同一任务
    if (currentTaskIdRef.current === taskId && loadedRef.current) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .single();

      if (fetchError) throw fetchError;

      setTask(data as Task);
      loadedRef.current = true;
      currentTaskIdRef.current = taskId;

      onTaskUpdateRef.current?.(data as Task);
    } catch (err) {
      const error = err as Error;
      setError(error);
      onErrorRef.current?.(error);
      console.error('加载任务失败:', error);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  // ========== 自动加载 ==========
  useEffect(() => {
    // 当 taskId 变化时,重置加载标记
    if (currentTaskIdRef.current !== taskId) {
      loadedRef.current = false;
    }

    loadTask();
  }, [loadTask, taskId]);

  // ========== 编辑模式管理 ==========
  const startEdit = useCallback(() => {
    if (!task) return;

    setFormData({
      name: task.name,
      description: task.description,
      status: task.status,
      priority: task.priority,
      assigned_to: task.assigned_to,
      user_id: task.user_id,
      start_date: task.start_date,
      due_date: task.due_date,
      estimated_hours: task.estimated_hours,
    });

    setIsEditing(true);
  }, [task]);

  const cancelEdit = useCallback(() => {
    setIsEditing(false);
    setFormData(null);
  }, []);

  const updateFormField = useCallback((field: keyof TaskEditFormData, value: unknown) => {
    setFormData((prev) => {
      if (!prev) return null;
      return { ...prev, [field]: value };
    });
  }, []);

  // ========== 保存任务 ==========
  const saveTask = useCallback(async () => {
    if (!task || !formData) return;

    setLoading(true);
    setError(null);

    try {
      // 处理 UUID 字段：将空字符串转换为 null
      // 注意：user_id 不包含在更新中，因为它是创建时设置的，不应修改
      const cleanFormData = {
        name: formData.name,
        description: formData.description,
        status: formData.status,
        priority: formData.priority,
        assigned_to: formData.assigned_to === '' ? null : formData.assigned_to,
        start_date: formData.start_date,
        due_date: formData.due_date,
        estimated_hours: formData.estimated_hours,
        updated_at: new Date().toISOString(),
      };

      const { data, error: updateError } = await supabase
        .from('tasks')
        .update(cleanFormData)
        .eq('id', task.id)
        .select('*')
        .single();

      if (updateError) throw updateError;

      setTask(data as Task);
      setIsEditing(false);
      setFormData(null);

      onTaskUpdateRef.current?.(data as Task);
    } catch (err) {
      const error = err as Error;
      setError(error);
      onErrorRef.current?.(error);
      console.error('保存任务失败:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [task, formData]);

  // ========== 快速更新(不进入编辑模式) ==========
  const quickUpdate = useCallback(
    async (updates: Partial<TaskEditFormData>) => {
      if (!task) return;

      setLoading(true);
      setError(null);

      try {
        // UUID 字段列表（这些字段如果是空字符串需要转换为 null）
        const uuidFields = ['assigned_to', 'created_by', 'project_id'];

        // 过滤掉undefined值,避免无效更新,并处理 UUID 字段
        const cleanUpdates = Object.entries(updates).reduce(
          (acc, [key, value]) => {
            if (value !== undefined) {
              // 将空字符串转换为 null,特别是对 UUID 字段
              if (value === '' && uuidFields.includes(key)) {
                acc[key as keyof TaskEditFormData] = null;
              } else {
                acc[key as keyof TaskEditFormData] = value;
              }
            }
            return acc;
          },
          {} as Record<string, unknown>
        );

        const { data, error: updateError } = await supabase
          .from('tasks')
          .update({
            ...cleanUpdates,
            updated_at: new Date().toISOString(),
          })
          .eq('id', task.id)
          .select('*')
          .single();

        if (updateError) throw updateError;

        setTask(data as Task);
        onTaskUpdateRef.current?.(data as Task);
      } catch (err) {
        const error = err as Error;
        setError(error);
        onErrorRef.current?.(error);
        console.error('快速更新任务失败:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [task]
  );

  // ========== 删除任务 ==========
  const deleteTask = useCallback(async () => {
    if (!task) return;

    setLoading(true);
    setError(null);

    try {
      const { error: deleteError } = await supabase.from('tasks').delete().eq('id', task.id);

      if (deleteError) throw deleteError;

      setTask(null);
    } catch (err) {
      const error = err as Error;
      setError(error);
      onErrorRef.current?.(error);
      console.error('删除任务失败:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [task]);

  return {
    // 数据状态
    task,
    loading,
    error,

    // 编辑状态
    isEditing,
    formData,
    setFormData,

    // 操作方法
    loadTask,
    startEdit,
    cancelEdit,
    updateFormField,
    saveTask,
    deleteTask,
    quickUpdate,
  };
}
