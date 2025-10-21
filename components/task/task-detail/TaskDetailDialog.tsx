/**
 * TaskDetailDialog - 任务详情对话框容器组件
 *
 * 职责:
 * - 整合所有子组件(Header, InfoPanel, SubtaskPanel, NotebookPanel)
 * - 管理编辑状态和表单数据
 * - 协调各组件间的数据流和事件
 * - 处理对话框打开/关闭逻辑
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { TaskHeader } from './TaskHeader';
import { TaskInfoPanel } from './TaskInfoPanel';
import { SubtaskPanel } from './SubtaskPanel';
import { NotebookPanel } from './NotebookPanel';
import { useTaskDetail } from '../hooks/useTaskDetail';
import { useSubtaskManagement } from '../hooks/useSubtaskManagement';
import { useNotebookManagement } from '../hooks/useNotebookManagement';
import type { Task, TaskEditFormData } from '../types';

interface TaskDetailDialogProps {
  taskId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTaskUpdate?: (task: Task) => void;
  onTaskDelete?: (taskId: string) => void;
}

export function TaskDetailDialog({
  taskId,
  open,
  onOpenChange,
  onTaskUpdate,
  onTaskDelete,
}: TaskDetailDialogProps) {
  // 协作编辑状态
  const [isOtherUserEditing, setIsOtherUserEditing] = useState(false);

  // 使用自定义 Hooks
  const {
    task,
    loading,
    isEditing,
    formData,
    setFormData,
    startEdit,
    cancelEdit,
    saveTask,
    quickUpdate,
  } = useTaskDetail({
    taskId,
    onTaskUpdate,
    onError: (error) => {
      console.error('Task detail error:', error);
      toast.error('操作失败,请重试');
    },
  });

  const {
    subtasks,
    createSubtask,
    updateSubtask,
    deleteSubtask,
    toggleStatus: toggleSubtaskStatus,
  } = useSubtaskManagement({
    taskId,
    onError: (error) => {
      console.error('Subtask error:', error);
      toast.error('子任务操作失败,请重试');
    },
  });

  const {
    notebooks,
    linkNotebook,
    unlinkNotebook,
    navigateToNotebook,
  } = useNotebookManagement({
    taskId,
    onError: (error) => {
      console.error('Notebook error:', error);
      toast.error('笔记本操作失败,请重试');
    },
  });

  // 重置编辑状态
  useEffect(() => {
    if (!open) {
      cancelEdit();
      setIsOtherUserEditing(false);
    }
  }, [open, cancelEdit]);

  // 编辑模式切换 - 使用 useCallback 缓存
  const handleEditToggle = useCallback(() => {
    if (isOtherUserEditing) {
      toast.warning('其他用户正在编辑此任务');
      return;
    }
    if (isEditing) {
      cancelEdit();
    } else {
      startEdit();
    }
  }, [isOtherUserEditing, isEditing, cancelEdit, startEdit]);

  // 保存任务 - 使用 useCallback 缓存
  const handleSave = useCallback(async () => {
    try {
      await saveTask();
      if (onTaskUpdate && task) {
        onTaskUpdate(task);
      }
    } catch (error) {
      console.error('Save task error:', error);
    }
  }, [saveTask, onTaskUpdate, task]);

  // 取消编辑 - 使用 useCallback 缓存
  const handleCancel = useCallback(() => {
    cancelEdit();
  }, [cancelEdit]);

  // 表单字段变更 - 使用 useCallback 缓存
  const handleFormChange = useCallback((field: keyof TaskEditFormData, value: unknown) => {
    setFormData((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        [field]: value,
      };
    });
  }, [setFormData]);

  // 任务转移 - 使用 useCallback 缓存
  const handleTransfer = useCallback(() => {
    console.log('Transfer task');
    toast.info('任务转移功能待实现');
  }, []);

  // 如果没有任务数据,不渲染
  if (!task && !loading) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-gray-900 text-gray-100 border-gray-800">
        {/* 无障碍标题 - 必须始终存在以支持屏幕阅读器 */}
        <DialogTitle className="sr-only">
          {loading ? '加载任务详情' : task ? `任务详情: ${task.name}` : '任务详情'}
        </DialogTitle>
        <DialogDescription className="sr-only">
          查看和编辑任务的详细信息、子任务和关联笔记本
        </DialogDescription>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
          </div>
        ) : task ? (
          <>
            {/* 头部 */}
            <DialogHeader>
              <TaskHeader
                task={task}
                isEditing={isEditing}
                isOtherUserEditing={isOtherUserEditing}
                taskForm={formData}
                onEditToggle={handleEditToggle}
                onSave={handleSave}
                onCancel={handleCancel}
                onTransferClick={handleTransfer}
                onFormChange={handleFormChange}
              />
            </DialogHeader>

            {/* 主要内容 */}
            <div className="space-y-0">
              {/* 任务信息面板 */}
              <TaskInfoPanel
                task={task}
                isEditing={isEditing}
                formData={formData}
                onFormChange={handleFormChange}
                onQuickUpdate={quickUpdate}
              />

              {/* 子任务面板 */}
              <SubtaskPanel
                taskId={task.id}
                subtasks={subtasks}
                onCreateSubtask={createSubtask}
                onUpdateSubtask={updateSubtask}
                onDeleteSubtask={deleteSubtask}
                onToggleStatus={toggleSubtaskStatus}
              />

              {/* 笔记本面板 */}
              <NotebookPanel
                taskId={task.id}
                notebooks={notebooks}
                onLinkNotebook={linkNotebook}
                onUnlinkNotebook={unlinkNotebook}
                onNavigateToNotebook={navigateToNotebook}
              />
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
