/**
 * SubtaskPanel - 子任务面板组件
 *
 * 职责:
 * - 显示子任务列表
 * - 提供创建子任务入口
 * - 管理子任务展开/折叠状态
 */

'use client';

import { useState, memo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import type { Subtask, SubtaskCreateFormData } from '../types';

interface SubtaskPanelProps {
  taskId: string;
  subtasks: Subtask[];
  onCreateSubtask?: (data: SubtaskCreateFormData) => Promise<void>;
  onUpdateSubtask?: (id: string, data: Partial<Subtask>) => Promise<void>;
  onDeleteSubtask?: (id: string) => Promise<void>;
  onToggleStatus?: (id: string) => Promise<void>;
}

export const SubtaskPanel = memo(function SubtaskPanel({
  taskId,
  subtasks,
  onCreateSubtask,
  onUpdateSubtask,
  onDeleteSubtask,
  onToggleStatus,
}: SubtaskPanelProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // 使用 useCallback 缓存所有事件处理函数
  const handleCreateClick = useCallback(() => {
    setIsCreating(true);
  }, []);

  const handleCancelCreate = useCallback(() => {
    setIsCreating(false);
  }, []);

  const handleSubmitCreate = useCallback(async (data: SubtaskCreateFormData) => {
    if (onCreateSubtask) {
      await onCreateSubtask({ ...data, task_id: taskId });
      setIsCreating(false);
    }
  }, [onCreateSubtask, taskId]);

  const handleEdit = useCallback((id: string) => {
    setEditingId(id);
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingId(null);
  }, []);

  const handleSubmitEdit = useCallback(async (id: string, data: Partial<Subtask>) => {
    if (onUpdateSubtask) {
      await onUpdateSubtask(id, data);
      setEditingId(null);
    }
  }, [onUpdateSubtask]);

  const handleDelete = useCallback(async (id: string) => {
    if (onDeleteSubtask && confirm('确定要删除这个子任务吗？')) {
      await onDeleteSubtask(id);
    }
  }, [onDeleteSubtask]);

  const handleToggleStatus = useCallback(async (id: string) => {
    if (onToggleStatus) {
      await onToggleStatus(id);
    }
  }, [onToggleStatus]);

  return (
    <div className="py-4 border-b border-gray-700">
      {/* 标题栏和创建按钮 */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-100">
          子任务 ({subtasks.length})
        </h3>
        <Button
          size="sm"
          variant="outline"
          onClick={handleCreateClick}
          disabled={isCreating}
          className="gap-2"
        >
          <Plus className="h-4 w-4" />
          添加子任务
        </Button>
      </div>

      {/* 子任务列表 */}
      <div className="space-y-2">
        {/* 创建表单 */}
        {isCreating && (
          <div className="p-3 bg-gray-800 rounded-lg border border-gray-700">
            <p className="text-sm text-gray-400 mb-2">创建新子任务</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => handleSubmitCreate({
                task_id: taskId,
                name: '新子任务',
                status: 'todo',
              })}>
                保存
              </Button>
              <Button size="sm" variant="ghost" onClick={handleCancelCreate}>
                取消
              </Button>
            </div>
          </div>
        )}

        {/* 子任务列表 */}
        {subtasks.length === 0 && !isCreating ? (
          <div className="text-center py-8 text-gray-500">
            暂无子任务，点击上方按钮添加
          </div>
        ) : (
          subtasks.map((subtask) => (
            <div
              key={subtask.id}
              className="p-3 bg-gray-800 rounded-lg border border-gray-700 hover:border-gray-600 transition-colors"
            >
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={subtask.status === 'done'}
                  onChange={() => handleToggleStatus(subtask.id)}
                  className="h-4 w-4 rounded border-gray-600 bg-gray-700 text-blue-500"
                />
                <span className={`flex-1 ${subtask.status === 'done' ? 'line-through text-gray-500' : 'text-gray-200'}`}>
                  {subtask.name}
                </span>
                {editingId === subtask.id ? (
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={handleCancelEdit}>
                      取消
                    </Button>
                    <Button size="sm" onClick={() => handleSubmitEdit(subtask.id, { name: subtask.name })}>
                      保存
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => handleEdit(subtask.id)}>
                      编辑
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(subtask.id)}>
                      删除
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // 自定义比较函数: 只在真正需要更新的 props 变化时才重渲染
  return (
    prevProps.taskId === nextProps.taskId &&
    prevProps.subtasks.length === nextProps.subtasks.length &&
    prevProps.subtasks.every((prev, idx) => {
      const next = nextProps.subtasks[idx];
      return prev.id === next.id &&
             prev.name === next.name &&
             prev.status === next.status;
    }) &&
    prevProps.onCreateSubtask === nextProps.onCreateSubtask &&
    prevProps.onUpdateSubtask === nextProps.onUpdateSubtask &&
    prevProps.onDeleteSubtask === nextProps.onDeleteSubtask &&
    prevProps.onToggleStatus === nextProps.onToggleStatus
  );
});
