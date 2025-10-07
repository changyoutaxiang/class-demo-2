"use client";

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FolderOpen, ListTodo } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Project, Task, Priority, ProjectStatus, TaskStatus } from '@/types';

interface ContextSelectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects?: Project[];
  tasks?: Task[];
  onConfirm: (selectedItems: { type: 'project' | 'task'; id: string }[]) => void;
  initialSelected?: { type: 'project' | 'task'; id: string }[];
  isLoading?: boolean;
}

// 优先级显示映射 - ✅ 接受 null 或 undefined
const getPriorityDisplay = (priority?: string | null) => {
  const map: Record<string, { label: string; className: string }> = {
    urgent: { label: '紧急', className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
    high: { label: '高', className: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' },
    medium: { label: '中', className: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
    low: { label: '低', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  };
  return map[priority || 'medium'] || map.medium;
};

// 状态显示映射 - ✅ 接受 null 或 undefined
const getStatusDisplay = (status?: string | null, isProject: boolean = false) => {
  const map: Record<string, { label: string; className: string }> = {
    planning: { label: '规划中', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
    todo: { label: '待办', className: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
    in_progress: { label: '进行中', className: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400' },
    done: { label: '已完成', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
    completed: { label: '已完成', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
    blocked: { label: '阻塞中', className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
    pending: { label: '搁置中', className: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400' },
    archived: { label: '已归档', className: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400' },
  };
  const defaultStatus = isProject ? 'planning' : 'todo';
  return map[status || defaultStatus] || map[defaultStatus];
};

export function ContextSelectorDialog({
  open,
  onOpenChange,
  projects = [],
  tasks = [],
  onConfirm,
  initialSelected = [],
  isLoading = false,
}: ContextSelectorDialogProps) {
  const [selectedProjects, setSelectedProjects] = useState<Set<string>>(new Set());
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [initialSelectedProjects, setInitialSelectedProjects] = useState<Set<string>>(new Set());
  const [initialSelectedTasks, setInitialSelectedTasks] = useState<Set<string>>(new Set());

  // Dialog打开时保存初始状态
  useEffect(() => {
    if (open) {
      const projectIds = new Set(
        initialSelected
          .filter(item => item.type === 'project')
          .map(item => item.id)
      );
      const taskIds = new Set(
        initialSelected
          .filter(item => item.type === 'task')
          .map(item => item.id)
      );

      setSelectedProjects(projectIds);
      setSelectedTasks(taskIds);
      setInitialSelectedProjects(new Set(projectIds));
      setInitialSelectedTasks(new Set(taskIds));
    }
  }, [open, initialSelected]);

  const toggleProject = (projectId: string) => {
    const newSelected = new Set(selectedProjects);
    if (newSelected.has(projectId)) {
      newSelected.delete(projectId);
    } else {
      newSelected.add(projectId);
    }
    setSelectedProjects(newSelected);
  };

  const toggleTask = (taskId: string) => {
    const newSelected = new Set(selectedTasks);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTasks(newSelected);
  };

  const handleConfirm = () => {
    const selectedItems = [
      ...Array.from(selectedProjects).map(id => ({ type: 'project' as const, id })),
      ...Array.from(selectedTasks).map(id => ({ type: 'task' as const, id })),
    ];
    onConfirm(selectedItems);
    onOpenChange(false);
  };

  const handleCancel = () => {
    // 取消时恢复初始状态
    setSelectedProjects(new Set(initialSelectedProjects));
    setSelectedTasks(new Set(initialSelectedTasks));
    onOpenChange(false);
  };

  const totalSelected = selectedProjects.size + selectedTasks.size;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="text-xl">选择上下文</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            选择项目或任务作为对话的上下文，AI 将基于这些信息回答问题
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="project" className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="project" className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4" />
              项目
            </TabsTrigger>
            <TabsTrigger value="task" className="flex items-center gap-2">
              <ListTodo className="h-4 w-4" />
              任务
            </TabsTrigger>
          </TabsList>

          <TabsContent value="project" className="flex-1 mt-4">
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-2">
                {projects.map((project) => {
                  const isSelected = selectedProjects.has(project.id);
                  const priority = getPriorityDisplay(project.priority);
                  const status = getStatusDisplay(project.status, true);

                  return (
                    <div
                      key={project.id}
                      onClick={() => toggleProject(project.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleProject(project.id);
                        }
                      }}
                      role="checkbox"
                      aria-checked={isSelected}
                      tabIndex={0}
                      className={cn(
                        "flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition-all",
                        "focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900",
                        isSelected
                          ? "bg-purple-50 dark:bg-purple-950/20 border-purple-300 dark:border-purple-700"
                          : "bg-card hover:bg-accent border-border"
                      )}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleProject(project.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium truncate">{project.name}</h4>
                        {project.description && (
                          <p className="text-sm text-muted-foreground truncate mt-1">
                            {project.description}
                          </p>
                        )}
                        <div className="flex gap-2 mt-2">
                          <Badge variant="outline" className={priority.className}>
                            {priority.label}
                          </Badge>
                          <Badge variant="outline" className={status.className}>
                            {status.label}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {projects.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    暂无项目
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="task" className="flex-1 mt-4">
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-2">
                {tasks.map((task) => {
                  const isSelected = selectedTasks.has(task.id);
                  const priority = getPriorityDisplay(task.priority);
                  const status = getStatusDisplay(task.status, false);

                  return (
                    <div
                      key={task.id}
                      onClick={() => toggleTask(task.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleTask(task.id);
                        }
                      }}
                      role="checkbox"
                      aria-checked={isSelected}
                      tabIndex={0}
                      className={cn(
                        "flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition-all",
                        "focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900",
                        isSelected
                          ? "bg-purple-50 dark:bg-purple-950/20 border-purple-300 dark:border-purple-700"
                          : "bg-card hover:bg-accent border-border"
                      )}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleTask(task.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium truncate">{task.name}</h4>
                        <div className="flex gap-2 mt-2">
                          <Badge variant="outline" className={priority.className}>
                            {priority.label}
                          </Badge>
                          <Badge variant="outline" className={status.className}>
                            {status.label}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {tasks.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    暂无任务
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-muted-foreground">
            已选择 {totalSelected} 项
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleCancel} disabled={isLoading}>
              取消
            </Button>
            <Button onClick={handleConfirm} disabled={totalSelected === 0 || isLoading}>
              {isLoading ? '添加中...' : '确认添加'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
