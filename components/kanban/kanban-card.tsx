"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User, Calendar, Folder, MoreVertical, Edit, Trash2, Check, BookOpen, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useContextMenu, getTaskContextMenuItems } from "@/components/ui/context-menu";
import { useCallback, memo } from "react";

interface KanbanCardProps {
  task: {
    id: string;
    name?: string | null;  // ✅ 数据库中使用name字段，允许 null
    title?: string;  // 兼容旧代码
    project?: string;  // 项目名称（可选）
    priority: string | null;  // ✅ 允许 null（与数据库类型一致）
    assigned_to?: string | null;  // ✅ 任务负责人 UUID
    assignee?: string;  // 兼容旧代码（显示名称）
    due_date?: string | null;  // ✅ 允许 null
    description?: string | null;  // ✅ 允许 null
    subtask_count?: number | null;  // ✅ 修复: 允许 null (与数据库类型一致)
    completed_subtasks?: number | null;  // ✅ 修复: 允许 null
    blocked_reason?: string | null;  // ✅ 修复: 允许 null
    estimated_cost?: number | null;  // ✅ 预估成本，允许 null
    actual_cost?: number | null;     // ✅ 实际成本，允许 null
  };
  getPriorityColor: (priority: string | null) => string;  // ✅ 接受 null
  onEdit?: (task: any) => void;
  onDelete?: (taskId: string) => void;
  onClick?: (taskId: string) => void;  // 新增点击事件处理
  onNotebook?: (taskId: string) => void;  // 记事本事件
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (taskId: string) => void;
}

// ✅ 使用React.memo优化任务卡片渲染性能
export const KanbanCard = memo(function KanbanCard({
  task,
  getPriorityColor,
  onEdit,
  onDelete,
  onClick,
  onNotebook,
  isSelectionMode,
  isSelected,
  onToggleSelect
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const { showContextMenu } = useContextMenu();

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  // ✅ 接受 null 值
  const getPriorityName = (priority: string | null) => {
    const names: Record<string, string> = {
      urgent: "紧急",
      high: "高",
      medium: "中",
      low: "低",
    };
    // ✅ 处理 null 值
    return (priority && names[priority]) || priority || "未设置";
  };

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const menuItems = getTaskContextMenuItems(
      task.id,
      () => onEdit?.(task),
      () => onDelete?.(task.id),
      (status) => {
        // TODO: 实现状态变更
        console.log('Change status to:', status);
      },
      (priority) => {
        // TODO: 实现优先级变更
        console.log('Change priority to:', priority);
      },
      () => {
        // TODO: 实现复制任务
        console.log('Duplicate task');
      }
    );

    showContextMenu(e, menuItems);
  }, [task, onEdit, onDelete, showContextMenu]);

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <Card
        className="bg-[#0f172a] border-[#475569] hover:border-[#3b82f6] transition-colors cursor-move"
        onClick={() => onClick?.(task.id)}
        onContextMenu={handleContextMenu}
      >
        <CardContent className="p-3 space-y-2">
          {/* 选择框和标题 */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 flex-1">
              {isSelectionMode && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelect?.(task.id);
                  }}
                  className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                    isSelected
                      ? "bg-[#3b82f6] border-[#3b82f6]"
                      : "border-[#475569] hover:border-[#3b82f6]"
                  }`}
                >
                  {isSelected && <Check className="h-3 w-3 text-white" />}
                </button>
              )}
              <h4 className="text-white text-sm font-medium line-clamp-2 flex-1">
                {task.name || task.title || '未命名任务'}
              </h4>
            </div>
            <div className="flex items-center gap-1">
              <Badge className={`${getPriorityColor(task.priority)} text-xs shrink-0`}>
                {getPriorityName(task.priority)}
              </Badge>
              {(onEdit || onDelete) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-gray-400 hover:text-white"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreVertical className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                    {onEdit && (
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(task);
                        }}
                        className="text-white hover:bg-[#475569]"
                      >
                        <Edit className="h-3 w-3 mr-2" />
                        编辑
                      </DropdownMenuItem>
                    )}
                    {onNotebook && (
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onNotebook(task.id);
                        }}
                        className="text-white hover:bg-[#475569]"
                      >
                        <BookOpen className="h-3 w-3 mr-2" />
                        记事本
                      </DropdownMenuItem>
                    )}
                    {onDelete && (
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(task.id);
                        }}
                        className="text-red-400 hover:bg-[#475569]"
                      >
                        <Trash2 className="h-3 w-3 mr-2" />
                        删除
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {/* 项目名称 */}
          {task.project && (
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <Folder className="h-3 w-3" />
              <span className="truncate">{task.project}</span>
            </div>
          )}

          {/* 描述 */}
          {task.description && (
            <p className="text-xs text-gray-400 line-clamp-2">
              {task.description}
            </p>
          )}

          {/* 底部信息 */}
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between">
              {(task.assignee || task.assigned_to) && (
                <div className="flex items-center gap-1 text-xs text-gray-400">
                  <User className="h-3 w-3" />
                  <span>{task.assignee || (task.assigned_to ? '加载中...' : '未分配')}</span>
                </div>
              )}

              {task.due_date && (
                <div className="flex items-center gap-1 text-xs text-gray-400">
                  <Calendar className="h-3 w-3" />
                  <span>{task.due_date}</span>
                </div>
              )}
            </div>

            {/* 预算/成本信息 */}
            {(task.estimated_cost || task.actual_cost) && (
              <div className="flex items-center justify-between text-xs">
                {task.estimated_cost && (
                  <div className="flex items-center gap-1 text-blue-400">
                    <DollarSign className="h-3 w-3" />
                    <span>预估: ¥{task.estimated_cost.toLocaleString()}</span>
                  </div>
                )}
                {task.actual_cost && (
                  <div className="flex items-center gap-1 text-green-400">
                    <DollarSign className="h-3 w-3" />
                    <span>实际: ¥{task.actual_cost.toLocaleString()}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 子任务进度 */}
          {task.subtask_count && task.subtask_count > 0 && (
            <div className="pt-1">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-gray-400">子任务</span>
                <span className="text-gray-300">
                  {task.completed_subtasks ?? 0}/{task.subtask_count}
                </span>
              </div>
              <div className="h-1 bg-[#1e293b] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#3b82f6] transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, ((task.completed_subtasks ?? 0) / task.subtask_count) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* 阻塞原因 */}
          {task.blocked_reason && (
            <div className="pt-1">
              <p className="text-xs text-red-400 line-clamp-2">
                阻塞: {task.blocked_reason}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}, (prevProps, nextProps) => {
  // ✅ 自定义比较函数,只比较会影响UI的关键字段
  return (
    prevProps.task.id === nextProps.task.id &&
    prevProps.task.name === nextProps.task.name &&
    prevProps.task.title === nextProps.task.title &&
    prevProps.task.priority === nextProps.task.priority &&
    prevProps.task.assigned_to === nextProps.task.assigned_to &&
    prevProps.task.assignee === nextProps.task.assignee &&
    prevProps.task.due_date === nextProps.task.due_date &&
    prevProps.task.description === nextProps.task.description &&
    prevProps.task.project === nextProps.task.project &&
    prevProps.task.subtask_count === nextProps.task.subtask_count &&
    prevProps.task.completed_subtasks === nextProps.task.completed_subtasks &&
    prevProps.task.blocked_reason === nextProps.task.blocked_reason &&
    prevProps.task.estimated_cost === nextProps.task.estimated_cost &&
    prevProps.task.actual_cost === nextProps.task.actual_cost &&
    prevProps.isSelectionMode === nextProps.isSelectionMode &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.getPriorityColor === nextProps.getPriorityColor &&
    prevProps.onEdit === nextProps.onEdit &&
    prevProps.onDelete === nextProps.onDelete &&
    prevProps.onClick === nextProps.onClick &&
    prevProps.onNotebook === nextProps.onNotebook &&
    prevProps.onToggleSelect === nextProps.onToggleSelect
  );
});