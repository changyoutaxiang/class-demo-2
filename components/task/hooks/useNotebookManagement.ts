/**
 * useNotebookManagement Hook
 *
 * 职责: 记事本关联管理
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';

interface Notebook {
  id: string;
  title: string;
  content: string | null;
  created_at: string;
  updated_at: string;
  task_id?: string | null;
}

export interface UseNotebookManagementOptions {
  taskId: string | null;
  onError?: (error: Error) => void;
}

export interface UseNotebookManagementReturn {
  // 数据状态
  notebooks: Notebook[];
  loading: boolean;
  error: Error | null;

  // UI 状态
  templateSelectorOpen: boolean;

  // 操作方法
  loadNotebooks: () => Promise<void>;
  linkNotebook: (notebookId: string) => Promise<void>;
  unlinkNotebook: (notebookId: string) => Promise<void>;
  openTemplateSelector: () => void;
  closeTemplateSelector: () => void;
  createNotebookFromTemplate: (templateId: string, title: string) => Promise<void>;
  navigateToNotebook: (notebookId: string) => void;
}

export function useNotebookManagement({
  taskId,
  onError,
}: UseNotebookManagementOptions): UseNotebookManagementReturn {
  // ========== Next.js Router ==========
  const router = useRouter();

  // ========== State ==========
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);

  // 使用useRef稳定化回调函数,避免useEffect依赖问题
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onErrorRef.current = onError;
  });

  // ========== 加载记事本 ==========
  const loadNotebooks = useCallback(async () => {
    if (!taskId) {
      setNotebooks([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('notebooks')
        .select('id, title, content, created_at, updated_at, task_id')
        .eq('task_id', taskId)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      setNotebooks((data as Notebook[]) || []);
    } catch (err) {
      const error = err as Error;
      setError(error);
      onErrorRef.current?.(error);
      console.error('加载记事本失败:', error);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  // ========== 自动加载 ==========
  useEffect(() => {
    loadNotebooks();
  }, [loadNotebooks]);

  // ========== 关联笔记本 ==========
  const linkNotebook = useCallback(
    async (notebookId: string) => {
      if (!taskId) return;

      setLoading(true);
      setError(null);

      try {
        // 更新笔记本的task_id字段
        const { error: updateError } = await supabase
          .from('notebooks')
          .update({ task_id: taskId })
          .eq('id', notebookId);

        if (updateError) throw updateError;

        // 重新加载笔记本列表
        await loadNotebooks();
      } catch (err) {
        const error = err as Error;
        setError(error);
        onErrorRef.current?.(error);
        console.error('关联笔记本失败:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [taskId, loadNotebooks]
  );

  // ========== 取消关联笔记本 ==========
  const unlinkNotebook = useCallback(
    async (notebookId: string) => {
      setLoading(true);
      setError(null);

      try {
        // 将笔记本的task_id设为null
        const { error: updateError } = await supabase
          .from('notebooks')
          .update({ task_id: null })
          .eq('id', notebookId);

        if (updateError) throw updateError;

        // 从列表中移除
        setNotebooks((prev) => prev.filter((n) => n.id !== notebookId));
      } catch (err) {
        const error = err as Error;
        setError(error);
        onErrorRef.current?.(error);
        console.error('取消关联笔记本失败:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // ========== 模板选择器 ==========
  const openTemplateSelector = useCallback(() => {
    setTemplateSelectorOpen(true);
  }, []);

  const closeTemplateSelector = useCallback(() => {
    setTemplateSelectorOpen(false);
  }, []);

  // ========== 跳转到记事本 ==========
  const navigateToNotebook = useCallback(
    (notebookId: string) => {
      // 使用Next.js路由进行客户端导航,避免整页刷新
      router.push(`/notebooks?id=${notebookId}`);
    },
    [router]
  );

  // ========== 从模板创建记事本 ==========
  const createNotebookFromTemplate = useCallback(
    async (templateId: string, title: string) => {
      if (!taskId) return;

      setLoading(true);
      setError(null);

      try {
        // 1. 获取模板内容
        const { data: template, error: templateError } = await supabase
          .from('notebook_templates')
          .select('content')
          .eq('id', templateId)
          .single();

        if (templateError) throw templateError;

        // 2. 创建记事本
        const { data: newNotebook, error: createError } = await supabase
          .from('notebooks')
          .insert({
            title,
            content: template.content || '',
            task_id: taskId,
          })
          .select('id, title, content, created_at, updated_at, task_id')
          .single();

        if (createError) throw createError;

        // 3. 添加到列表
        setNotebooks((prev) => [newNotebook as Notebook, ...prev]);

        // 4. 关闭模板选择器
        setTemplateSelectorOpen(false);

        // 5. 跳转到新记事本
        navigateToNotebook(newNotebook.id);
      } catch (err) {
        const error = err as Error;
        setError(error);
        onErrorRef.current?.(error);
        console.error('从模板创建记事本失败:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [taskId, navigateToNotebook]
  );

  return {
    // 数据状态
    notebooks,
    loading,
    error,

    // UI 状态
    templateSelectorOpen,

    // 操作方法
    loadNotebooks,
    linkNotebook,
    unlinkNotebook,
    openTemplateSelector,
    closeTemplateSelector,
    createNotebookFromTemplate,
    navigateToNotebook,
  };
}
