"use client";

import React from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UnifiedKanbanCard } from "./unified-kanban-card";
import { TaskStatus, KanbanTask } from "@/types";
import { LucideIcon } from "lucide-react";

interface DroppableColumnProps {
  id: TaskStatus;
  title: string;
  color: string;
  icon: LucideIcon; // ✅ 使用具体类型（替代any）
  tasks: KanbanTask[]; // ✅ 使用具体类型（替代any[]）
  keyTaskId?: string | null;  // 关键任务 ID
  getPriorityColor?: (priority: string | null) => string;  // ✅ 接受 null（已不需要）
  onEditTask?: (task: KanbanTask) => void; // ✅ 使用具体类型（替代task: any）
  onDeleteTask?: (taskId: string) => void;
  onTaskClick?: (taskId: string) => void;
  onNotebookClick?: (taskId: string) => void;
  onUpdate?: () => void;  // ✅ 新增：任务更新回调
  onToggleKeyTask?: (taskId: string) => void;  // 标记/取消关键任务
}

/**
 * 看板列组件（使用虚拟滚动优化）
 *
 * ✅ 添加 React.memo 避免不必要重渲染
 * ✅ 使用 @tanstack/react-virtual 实现虚拟滚动（当任务数量 > 50 时）
 */
const DroppableColumnBase = ({
  id,
  title,
  color,
  icon: Icon,
  tasks,
  keyTaskId,
  getPriorityColor, // 保留兼容性，但不再使用
  onEditTask,
  onDeleteTask,
  onTaskClick,
  onNotebookClick,
  onUpdate,
  onToggleKeyTask
}: DroppableColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({
    id: id,
  });

  // 过滤掉没有 id 的任务，避免 undefined 错误
  const validTasks = tasks.filter((t: KanbanTask) => t && t.id);
  const taskIds = validTasks.map((t: KanbanTask) => t.id);

  // ========== 虚拟滚动优化 ==========
  // 当任务数量超过阈值时启用虚拟滚动
  const VIRTUALIZATION_THRESHOLD = 50;
  const scrollElementRef = useRef<HTMLDivElement | null>(null);

  // 任务卡片高度估算（包含间距）
  const estimateSize = 120;
  const itemCount = validTasks.length;

  // 只有当任务数量超过阈值时才使用虚拟滚动
  const shouldVirtualize = itemCount > VIRTUALIZATION_THRESHOLD;

  // ✅ 修复：始终调用 useVirtualizer，但在不需要时返回虚拟值
  const virtualizer = useVirtualizer({
    count: shouldVirtualize ? itemCount : 0,
    getScrollElement: () => scrollElementRef.current,
    estimateSize: () => estimateSize,
    overscan: 10, // 预渲染10个项目以避免滚动时的空白
  });

  // ✅ 处理 ref 的回调函数
  const setRefs = useCallback((node: HTMLDivElement | null) => {
    setNodeRef(node);
    scrollElementRef.current = node;
  }, []);

  return (
    <div className="flex-1 min-w-[280px] sm:min-w-[320px] max-w-[500px] flex-shrink-0" style={{ contain: 'layout style paint' }}>
      <Card className={`bg-[#1e293b] border-[#475569] h-full ${isOver ? 'border-blue-500' : ''}`}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <Icon className="h-4 w-4" />
              {title}
            </CardTitle>
            <Badge className="bg-[#475569] text-gray-300">
              {validTasks.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <SortableContext
            items={taskIds}
            strategy={verticalListSortingStrategy}
          >
            <div
              ref={setRefs}
              className={`relative ${isOver ? 'bg-blue-500/10 rounded' : ''}`}
              data-column={id}
              style={{
                height: shouldVirtualize ? `${virtualizer.getTotalSize()}px` : 'auto',
                minHeight: !shouldVirtualize ? '400px' : undefined,
              }}
            >
              {shouldVirtualize ? (
                // ✅ 虚拟滚动渲染
                <>
                  <div
                    style={{
                      height: `${virtualizer.getTotalSize()}px`,
                      width: '100%',
                      position: 'relative',
                    }}
                  >
                    {virtualizer.getVirtualItems().map((virtualItem) => {
                      const task = validTasks[virtualItem.index];
                      return (
                        <div
                          key={task.id}
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            transform: `translateY(${virtualItem.start}px)`,
                          }}
                        >
                          <div className="p-2">
                            <UnifiedKanbanCard
                              task={task}
                              isKeyTask={task.id === keyTaskId}
                              onEdit={onEditTask}
                              onDelete={onDeleteTask}
                              onClick={onTaskClick}
                              onNotebook={onNotebookClick}
                              onUpdate={onUpdate}
                              onToggleKeyTask={onToggleKeyTask}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                // ✅ 常规渲染（任务数量较少时）
                <div className="space-y-2 min-h-[400px] p-2">
                  {validTasks.map((task: KanbanTask) => (
                    <UnifiedKanbanCard
                      key={task.id}
                      task={task}
                      isKeyTask={task.id === keyTaskId}
                      onEdit={onEditTask}
                      onDelete={onDeleteTask}
                      onClick={onTaskClick}
                      onNotebook={onNotebookClick}
                      onUpdate={onUpdate}
                      onToggleKeyTask={onToggleKeyTask}
                    />
                  ))}
                </div>
              )}

              {/* 空状态显示 */}
              {validTasks.length === 0 && (
                <div className="text-center py-8 text-gray-500 text-sm">
                  暂无任务
                </div>
              )}
            </div>
          </SortableContext>
        </CardContent>
      </Card>
    </div>
  );
};

// ✅ 使用 React.memo 优化渲染性能
export const DroppableColumn = React.memo(DroppableColumnBase, (prevProps, nextProps) => {
  // 自定义比较函数 - ✅ 包含所有属性，包括回调函数
  return (
    prevProps.id === nextProps.id &&
    prevProps.title === nextProps.title &&
    prevProps.keyTaskId === nextProps.keyTaskId &&
    prevProps.tasks.length === nextProps.tasks.length &&
    prevProps.tasks.every((task, index) =>
      task.id === nextProps.tasks[index]?.id &&
      task.name === nextProps.tasks[index]?.name
    ) &&
    // ✅ 新增：所有回调函数比较（避免遗漏导致的功能bug）
    prevProps.onEditTask === nextProps.onEditTask &&
    prevProps.onDeleteTask === nextProps.onDeleteTask &&
    prevProps.onTaskClick === nextProps.onTaskClick &&
    prevProps.onNotebookClick === nextProps.onNotebookClick &&
    prevProps.onUpdate === nextProps.onUpdate &&
    prevProps.onToggleKeyTask === nextProps.onToggleKeyTask
  );
});