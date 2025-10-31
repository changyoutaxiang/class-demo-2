"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UnifiedKanbanCard } from "./unified-kanban-card";
import { TaskStatus } from "@/types";

interface DroppableColumnProps {
  id: TaskStatus;
  title: string;
  color: string;
  icon: any;
  tasks: any[];
  keyTaskId?: string | null;  // 关键任务 ID
  getPriorityColor?: (priority: string | null) => string;  // ✅ 接受 null（已不需要）
  onEditTask?: (task: any) => void;
  onDeleteTask?: (taskId: string) => void;
  onTaskClick?: (taskId: string) => void;
  onNotebookClick?: (taskId: string) => void;
  onUpdate?: () => void;  // ✅ 新增：任务更新回调
  onToggleKeyTask?: (taskId: string) => void;  // 标记/取消关键任务
}

export function DroppableColumn({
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
}: DroppableColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: id,
  });

  // 过滤掉没有 id 的任务，避免 undefined 错误
  const validTasks = tasks.filter(t => t && t.id);
  const taskIds = validTasks.map(t => t.id);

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
              ref={setNodeRef}
              className={`space-y-2 min-h-[400px] p-2 ${isOver ? 'bg-blue-500/10 rounded' : ''}`}
              data-column={id}
            >
              {validTasks.map((task: any) => (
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
}