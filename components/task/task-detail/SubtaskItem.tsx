/**
 * SubtaskItem - 单个子任务项组件
 *
 * 职责:
 * - 显示子任务基本信息
 * - 支持快速状态切换
 * - 提供编辑/删除操作
 * - 展开/折叠详细信息
 */

'use client';

import { useState, memo, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronRight, Edit2, Trash2, Calendar } from 'lucide-react';
import type { Subtask, SubtaskStatus } from '../types';

interface SubtaskItemProps {
  subtask: Subtask;
  isEditing?: boolean;
  onToggleStatus?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onSave?: (data: Partial<Subtask>) => void;
  onCancel?: () => void;
}

// 状态显示配置 - 移到组件外部避免重复创建
const STATUS_CONFIG: Record<SubtaskStatus, { label: string; color: string }> = {
  planning: { label: '规划中', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  todo: { label: '待办', color: 'bg-gray-500/20 text-gray-300 border-gray-500/30' },
  in_progress: { label: '进行中', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  done: { label: '已完成', color: 'bg-green-500/20 text-green-300 border-green-500/30' },
  blocked: { label: '阻塞', color: 'bg-red-500/20 text-red-300 border-red-500/30' },
  pending: { label: '挂起', color: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' },
} as const;

export const SubtaskItem = memo(function SubtaskItem({
  subtask,
  isEditing = false,
  onToggleStatus,
  onEdit,
  onDelete,
  onSave,
  onCancel,
}: SubtaskItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // 使用 useMemo 缓存状态计算
  const status = useMemo(() => (subtask.status || 'todo') as SubtaskStatus, [subtask.status]);
  const statusInfo = useMemo(() => STATUS_CONFIG[status], [status]);

  // 使用 useCallback 缓存事件处理函数
  const handleToggleExpand = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 hover:border-gray-600 transition-colors">
      {/* 主要内容行 */}
      <div className="p-3">
        <div className="flex items-start gap-3">
          {/* 展开/折叠按钮 */}
          <button
            onClick={handleToggleExpand}
            className="mt-0.5 text-gray-400 hover:text-gray-300 transition-colors"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>

          {/* 状态复选框 */}
          <input
            type="checkbox"
            checked={status === 'done'}
            onChange={onToggleStatus}
            className="mt-1 h-4 w-4 rounded border-gray-600 bg-gray-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-0"
          />

          {/* 子任务名称 */}
          <div className="flex-1 min-w-0">
            <p
              className={`text-sm font-medium ${
                status === 'done' ? 'line-through text-gray-500' : 'text-gray-200'
              }`}
            >
              {subtask.name}
            </p>

            {/* 简要信息 */}
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className={`text-xs ${statusInfo.color}`}>
                {statusInfo.label}
              </Badge>

              {subtask.due_date && (
                <div className="flex items-center gap-1 text-xs text-gray-400">
                  <Calendar className="h-3 w-3" />
                  {new Date(subtask.due_date).toLocaleDateString('zh-CN')}
                </div>
              )}

              {subtask.estimated_cost && (
                <span className="text-xs text-gray-400">
                  预计 {subtask.estimated_cost}h
                </span>
              )}
            </div>
          </div>

          {/* 操作按钮 */}
          {!isEditing && (
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={onEdit}
                className="h-8 w-8 p-0"
              >
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={onDelete}
                className="h-8 w-8 p-0 text-red-400 hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* 展开的详细信息 */}
        {isExpanded && (
          <div className="mt-3 pl-10 space-y-2">
            {subtask.description && (
              <div className="text-sm text-gray-400">
                <p className="font-medium text-gray-300 mb-1">描述:</p>
                <p className="whitespace-pre-wrap">{subtask.description}</p>
              </div>
            )}

            {subtask.assigned_to && (
              <div className="text-sm text-gray-400">
                <span className="font-medium text-gray-300">负责人: </span>
                {subtask.assigned_to}
              </div>
            )}

            {subtask.position !== null && subtask.position !== undefined && (
              <div className="text-sm text-gray-400">
                <span className="font-medium text-gray-300">排序: </span>
                {subtask.position}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 编辑模式时的操作按钮 */}
      {isEditing && (
        <div className="px-3 pb-3 flex gap-2 justify-end">
          <Button size="sm" variant="ghost" onClick={onCancel}>
            取消
          </Button>
          <Button size="sm" onClick={() => onSave?.(subtask)}>
            保存
          </Button>
        </div>
      )}
    </div>
  );
});
