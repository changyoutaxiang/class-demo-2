"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ChevronDown,
  ChevronRight,
  User,
  MoreVertical,
  Edit,
  BookOpen,
  Plus,
  Trash2,
} from "lucide-react";
import { TimeTracker } from "@/components/time/time-tracker";
import { TimeStats } from "@/components/time/time-stats";
import SubtaskItem from "./subtask-item";
import { toast } from "sonner";
import { Task, Subtask, SubtaskDependency, TaskStatus, Priority } from "@/types";
import { UserDisplay } from "@/components/members/UserSelector";

// 子任务类型（带映射字段） - 继承原始Subtask并扩展
interface SubtaskWithFields extends Omit<Subtask, 'name' | 'owner'> {
  title: string;      // 映射自 name
  assignee: string;   // 映射自 owner
  dependencies?: SubtaskDependency[];
}

// 任务类型（带映射字段） - 继承原始Task并扩展
interface TaskWithFields extends Omit<Task, 'name' | 'owner'> {
  title: string;      // 映射自 name
  assignee: string;   // 映射自 owner
  progress: number;   // 计算字段
  subtasks?: SubtaskWithFields[];
}

interface TaskItemProps {
  task: TaskWithFields;
  isExpanded: boolean;
  onToggleExpand: (taskId: string) => void;
  onEdit: (task: TaskWithFields) => void;
  onDelete: (taskId: string) => void;
  onCreateSubtask: (taskId: string) => void;
  onNavigateToNotebook: (taskId: string) => void;
  onRefresh: () => void;
  // 将所有辅助函数合并为一个对象，避免每次渲染创建新引用
  helpers: {
    getStatusColor: (status: string | null) => string;  // ✅ 接受 null
    getStatusIcon: (status: string | null) => React.ReactNode;  // ✅ 接受 null
    getStatusName: (status: string | null) => string;  // ✅ 接受 null
    getPriorityColor: (priority: string | null) => string;  // ✅ 接受 null
  };
  // 子任务操作
  onEditSubtask: (subtask: SubtaskWithFields) => void;
  onDeleteSubtask: (subtaskId: string) => void;
  onPromoteSubtask: (subtaskId: string) => void;
  onManageSubtaskDependencies: (subtask: SubtaskWithFields, taskSubtasks: SubtaskWithFields[]) => void;
}

const TaskItem = React.memo<TaskItemProps>(({
  task,
  isExpanded,
  onToggleExpand,
  onEdit,
  onDelete,
  onCreateSubtask,
  onNavigateToNotebook,
  onRefresh,
  helpers,
  onEditSubtask,
  onDeleteSubtask,
  onPromoteSubtask,
  onManageSubtaskDependencies,
}) => {
  return (
    <div className="border border-[#475569] rounded-lg overflow-hidden">
      {/* 任务主体 */}
      <div className="p-4 bg-[#0f172a] hover:bg-[#475569]/20 transition-colors">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1">
            <button
              onClick={() => onToggleExpand(task.id)}
              className="text-gray-400 hover:text-white transition-colors"
            >
              {isExpanded ? (
                <ChevronDown className="h-5 w-5" />
              ) : (
                <ChevronRight className="h-5 w-5" />
              )}
            </button>
            <Badge className={helpers.getStatusColor(task.status)}>
              {helpers.getStatusIcon(task.status)}
              <span className="ml-1">{helpers.getStatusName(task.status)}</span>
            </Badge>
            <h3 className="text-white font-medium">{task.title}</h3>
            <Badge className={helpers.getPriorityColor(task.priority)}>
              {task.priority === "urgent" ? "紧急" :
               task.priority === "high" ? "高" :
               task.priority === "medium" ? "中" : "低"}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {task.assignee ? (
              <UserDisplay
                userId={task.assignee}
                showAvatar={true}
                showDepartment={false}
                avatarSize="xs"
                className="text-sm text-gray-400"
              />
            ) : (
              <span className="text-sm text-gray-400">未分配</span>
            )}
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-400">
                {task.subtasks?.length || 0} 子任务
              </span>
              <div className="w-20">
                <div className="h-2 bg-[#1e293b] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#3b82f6] transition-all"
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
              </div>
              <span className="text-sm text-white">{task.progress}%</span>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="text-gray-400 hover:text-white">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                <DropdownMenuItem
                  onClick={() => onEdit(task)}
                  className="text-white hover:bg-[#475569]"
                >
                  <Edit className="h-4 w-4 mr-2" />
                  编辑任务
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onNavigateToNotebook(task.id)}
                  className="text-white hover:bg-[#475569]"
                >
                  <BookOpen className="h-4 w-4 mr-2" />
                  任务记事本
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onCreateSubtask(task.id)}
                  className="text-white hover:bg-[#475569]"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  添加子任务
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onDelete(task.id)}
                  className="text-red-400 hover:bg-[#475569]"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  删除任务
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {task.description && (
          <p className="text-gray-400 text-sm mt-2 ml-8">{task.description}</p>
        )}
      </div>

      {/* 展开内容：时间跟踪和子任务列表 */}
      {isExpanded && (
        <div className="border-t border-[#475569] bg-[#0f172a]/50">
          {/* 时间跟踪区域 */}
          <div className="p-4 border-b border-[#475569]/50">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TimeTracker
                taskId={task.id}
                taskName={task.title}
                onTimeRecorded={(minutes) => {
                  toast.success(`记录了 ${minutes} 分钟`);
                  onRefresh(); // 刷新数据以更新时间统计
                }}
              />
              <TimeStats taskId={task.id} />
            </div>
          </div>

          {/* 子任务列表 */}
          {task.subtasks && task.subtasks.length > 0 && (
            <div>
              {task.subtasks.map((subtask) => (
                <SubtaskItem
                  key={subtask.id}
                  subtask={subtask}
                  helpers={helpers}
                  onEdit={onEditSubtask}
                  onDelete={onDeleteSubtask}
                  onPromote={onPromoteSubtask}
                  onManageDependencies={(subtask) =>
                    onManageSubtaskDependencies(subtask, task.subtasks || [])
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

TaskItem.displayName = "TaskItem";

export default TaskItem;