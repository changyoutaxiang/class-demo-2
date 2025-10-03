"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from "@dnd-kit/core";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Pause,
  XCircle,
  Target,
  FolderOpen,
} from "lucide-react";
import { DroppableColumn } from "@/components/kanban/droppable-column";
import { KanbanCard } from "@/components/kanban/kanban-card";
import { TaskFilters } from "@/components/kanban/TaskFilters";
import { TaskCreateDialog } from "@/components/kanban/TaskCreateDialog";
import { TaskEditDialog } from "@/components/kanban/TaskEditDialog";
import { KanbanStats } from "@/components/kanban/KanbanStats";
import { TaskDetailDialog } from "@/components/task/task-detail-dialog";
import { Task, TaskStatus } from "@/types";
import { useKanbanTasks } from "@/hooks/use-tasks";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { taskService } from "@/lib/services/tasks";
import { getProject } from "@/lib/services/projects";
import { validateTaskBudget } from "@/lib/utils/budget";
import { ContextMenuProvider } from "@/components/ui/context-menu";
import { usePageContext } from "@/contexts/page-context";

interface KanbanBoardProps {
  projectId: string | null;
}

export function KanbanBoard({ projectId }: KanbanBoardProps) {
  const router = useRouter();
  const { setCurrentProject, clearContext } = usePageContext();

  // 使用真实数据Hook
  const { kanbanData, loading, error, moveTask, reload } = useKanbanTasks(projectId || undefined);

  // 状态管理
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [projectGroups, setProjectGroups] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>(projectId || '');
  const [projectDetails, setProjectDetails] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);

  // 任务CRUD相关状态
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 任务详情对话框状态
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  // 表单数据状态
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    status: "todo" as TaskStatus,
    priority: "medium" as "urgent" | "high" | "medium" | "low",
    owner: "",
    estimated_hours: 0,
    start_date: "",
    due_date: "",
    doc_url: "",
    estimated_cost: "",
    actual_cost: "",
  });

  // 拖拽传感器配置
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // ✅ 状态列配置 - 使用useMemo缓存,避免每次渲染都重新创建
  const columns = useMemo<Array<{
    id: TaskStatus;
    title: string;
    color: string;
    icon: any;
  }>>(() => [
    {
      id: "planning",
      title: "规划中",
      color: "bg-gray-500",
      icon: Clock,
    },
    {
      id: "todo",
      title: "待办",
      color: "bg-yellow-500",
      icon: AlertCircle,
    },
    {
      id: "in_progress",
      title: "进行中",
      color: "bg-blue-500",
      icon: Target,
    },
    {
      id: "done",
      title: "已完成",
      color: "bg-green-500",
      icon: CheckCircle2,
    },
    {
      id: "blocked",
      title: "阻塞中",
      color: "bg-red-500",
      icon: XCircle,
    },
    {
      id: "pending",
      title: "搁置中",
      color: "bg-orange-500",
      icon: Pause,
    },
  ], []);

  // ✅ 获取优先级颜色 - 使用useCallback缓存函数引用
  const getPriorityColor = useCallback((priority: string) => {
    const colors: Record<string, string> = {
      urgent: "text-red-500 bg-red-500/10 border-red-500/20",
      high: "text-orange-500 bg-orange-500/10 border-orange-500/20",
      medium: "text-blue-500 bg-blue-500/10 border-blue-500/20",
      low: "text-gray-500 bg-gray-500/10 border-gray-500/20",
    };
    return colors[priority] || "text-gray-500";
  }, []);

  // 加载项目组数据
  useEffect(() => {
    const loadProjectGroups = async () => {
      const { data, error } = await supabase
        .from('project_groups')
        .select('*')
        .order('display_order');

      if (data) {
        setProjectGroups(data);
      }
    };
    loadProjectGroups();
  }, []);

  // 加载当前项目详细信息
  useEffect(() => {
    const loadProjectDetails = async () => {
      if (projectId) {
        try {
          const project = await getProject(projectId);
          setProjectDetails(project);
          setCurrentProject(projectId, project?.name);
        } catch (error) {
          console.error('加载项目详情失败:', error);
        }
      } else {
        clearContext();
      }
    };
    loadProjectDetails();
  }, [projectId, setCurrentProject, clearContext]);

  // 加载所有项目供选择
  useEffect(() => {
    const loadProjects = async () => {
      const query = supabase
        .from('projects')
        .select('*')
        .order('name');

      if (selectedGroup !== 'all') {
        const group = projectGroups.find(g => g.name === selectedGroup);
        if (group) {
          query.eq('project_group_id', group.id);
        }
      }

      const { data } = await query;
      if (data) {
        setProjects(data);
      }
    };

    if (projectGroups.length > 0) {
      loadProjects();
    }
  }, [selectedGroup, projectGroups]);

  // 处理拖拽开始
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  // 处理拖拽结束
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over) {
      setActiveId(null);
      return;
    }

    const activeId = active.id as string;
    const overId = over.id as string;

    // 找到任务当前所在列
    let sourceColumn: TaskStatus | null = null;
    let task: any = null;

    for (const [column, columnTasks] of Object.entries(kanbanData)) {
      const foundTask = columnTasks.find((t) => t.id === activeId);
      if (foundTask) {
        sourceColumn = column as TaskStatus;
        task = foundTask;
        break;
      }
    }

    if (!sourceColumn || !task) {
      setActiveId(null);
      return;
    }

    // 判断目标列
    let targetColumn: TaskStatus = sourceColumn;
    const validStatuses: TaskStatus[] = ["planning", "todo", "in_progress", "done", "blocked", "pending"];

    if (validStatuses.includes(overId as TaskStatus)) {
      targetColumn = overId as TaskStatus;
    } else if (columns.some((col) => col.id === overId)) {
      targetColumn = overId as TaskStatus;
    } else {
      // 如果拖拽到另一个任务上，找到该任务所在列
      for (const [column, columnTasks] of Object.entries(kanbanData)) {
        if (columnTasks.some((t) => t.id === overId)) {
          targetColumn = column as TaskStatus;
          break;
        }
      }
    }

    // 如果源列和目标列不同，移动任务
    if (sourceColumn !== targetColumn) {
      console.log(`Moving task from ${sourceColumn} to ${targetColumn}`);

      const targetTasks = kanbanData[targetColumn];
      const targetPosition = targetTasks.length;

      await moveTask(activeId, sourceColumn, targetColumn, targetPosition);

      toast.success(
        `任务 "${task.name}" 已移动到 ${columns.find((c) => c.id === targetColumn)?.title}`
      );
    }

    setActiveId(null);
  };

  // 获取正在拖拽的任务
  const getActiveTask = () => {
    if (!activeId) return null;
    for (const columnTasks of Object.values(kanbanData)) {
      const task = columnTasks.find((t) => t.id === activeId);
      if (task) return task;
    }
    return null;
  };

  // ✅ 过滤任务 - 使用useCallback缓存
  const filterTasks = useCallback((columnTasks: any[]) => {
    return columnTasks.filter((task) => {
      const matchesSearch =
        task.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });
  }, [searchQuery]);

  // 处理创建任务
  const handleCreateTask = async () => {
    if (!formData.name || !projectId) {
      toast.error("请填写任务名称");
      return;
    }

    // 预算验证
    if (formData.estimated_cost && projectDetails) {
      const estimatedCost = parseFloat(formData.estimated_cost);
      if (estimatedCost > 0) {
        const validation = validateTaskBudget(
          estimatedCost,
          projectDetails.total_budget || 0,
          projectDetails.allocated_budget || 0
        );

        if (!validation.isValid) {
          toast.error(validation.message || "任务预算超出项目可用额度");
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      await taskService.createTask({
        project_id: projectId,
        name: formData.name,
        description: formData.description,
        status: formData.status,
        priority: formData.priority,
        owner: formData.owner,
        estimated_hours: formData.estimated_hours || undefined,
        start_date: formData.start_date || undefined,
        due_date: formData.due_date || undefined,
        doc_url: formData.doc_url || undefined,
        estimated_cost: formData.estimated_cost ? parseFloat(formData.estimated_cost) : undefined,
        actual_cost: formData.actual_cost ? parseFloat(formData.actual_cost) : undefined,
      });

      toast.success("任务创建成功");
      setIsCreateDialogOpen(false);
      resetForm();
      reload();
    } catch (error) {
      console.error("创建任务失败:", error);
      toast.error("创建任务失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 处理编辑任务
  const handleEditTask = async () => {
    if (!selectedTask || !formData.name) {
      toast.error("请填写任务名称");
      return;
    }

    // 预算验证（编辑时需要排除当前任务的预算）
    if (formData.estimated_cost && projectDetails) {
      const estimatedCost = parseFloat(formData.estimated_cost);
      if (estimatedCost > 0) {
        const currentTaskCost = selectedTask.estimated_cost || 0;
        const adjustedAllocatedBudget = (projectDetails.allocated_budget || 0) - currentTaskCost;

        const validation = validateTaskBudget(
          estimatedCost,
          projectDetails.total_budget || 0,
          adjustedAllocatedBudget,
          selectedTask.id
        );

        if (!validation.isValid) {
          toast.error(validation.message || "任务预算超出项目可用额度");
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      await taskService.updateTask(selectedTask.id, {
        name: formData.name,
        description: formData.description,
        status: formData.status,
        priority: formData.priority,
        owner: formData.owner,
        estimated_hours: formData.estimated_hours || undefined,
        start_date: formData.start_date || undefined,
        due_date: formData.due_date || undefined,
        doc_url: formData.doc_url || undefined,
        estimated_cost: formData.estimated_cost ? parseFloat(formData.estimated_cost) : undefined,
        actual_cost: formData.actual_cost ? parseFloat(formData.actual_cost) : undefined,
      });

      toast.success("任务更新成功");
      setIsEditDialogOpen(false);
      setSelectedTask(null);
      resetForm();
      reload();
    } catch (error) {
      console.error("更新任务失败:", error);
      toast.error("更新任务失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ✅ 处理删除任务 - 使用useCallback缓存
  const handleDeleteTask = useCallback(async (taskId: string) => {
    if (!confirm("确定要删除这个任务吗？")) {
      return;
    }

    try {
      await taskService.deleteTask(taskId);
      toast.success("任务删除成功");
      reload();
    } catch (error) {
      console.error("删除任务失败:", error);
      toast.error("删除任务失败，请重试");
    }
  }, [reload]);

  // ✅ 处理任务点击 - 使用useCallback缓存
  const handleTaskClick = useCallback((taskId: string) => {
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
  }, []);

  // ✅ 处理记事本跳转 - 使用useCallback缓存
  const handleNotebookClick = useCallback((taskId: string) => {
    router.push(`/notebooks?task_id=${taskId}`);
  }, [router]);

  // ✅ 重置表单 - 使用useCallback缓存
  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      description: "",
      status: "todo",
      priority: "medium",
      owner: "",
      estimated_hours: 0,
      start_date: "",
      due_date: "",
      doc_url: "",
      estimated_cost: "",
      actual_cost: "",
    });
  }, []);

  // ✅ 打开编辑对话框 - 使用useCallback缓存
  const openEditDialog = useCallback((task: any) => {
    setSelectedTask(task);
    setFormData({
      name: task.name,
      description: task.description || "",
      status: task.status,
      priority: task.priority,
      owner: task.owner || "",
      estimated_hours: task.estimated_hours || 0,
      start_date: task.start_date || "",
      due_date: task.due_date || "",
      doc_url: task.doc_url || "",
      estimated_cost: task.estimated_cost ? task.estimated_cost.toString() : "",
      actual_cost: task.actual_cost ? task.actual_cost.toString() : "",
    });
    setIsEditDialogOpen(true);
  }, []);

  return (
    <ContextMenuProvider>
      <div className="space-y-6">
        {/* 页面标题 */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex-1">
            <h2 className="text-3xl font-bold text-white">看板视图</h2>
            <p className="text-gray-400 mt-1">拖拽任务卡片更新状态</p>
          </div>
          {projectId && projectDetails && (
            <Button
              variant="outline"
              size="sm"
              className="flex items-center gap-2 whitespace-nowrap shrink-0 max-w-[300px]"
              title={`查看项目: ${projectDetails.name}`}
              asChild
            >
              <Link href={`/projects/${projectId}`} prefetch={false}>
                <FolderOpen className="h-4 w-4" />
                <span className="truncate">{projectDetails.name}</span>
              </Link>
            </Button>
          )}
        </div>

        {/* 筛选栏和操作按钮 */}
        <TaskFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedGroup={selectedGroup}
          onGroupChange={setSelectedGroup}
          projectGroups={projectGroups}
          selectedProject={selectedProject}
          onProjectChange={setSelectedProject}
          projects={projects}
          projectId={projectId}
          onCreateTask={() => setIsCreateDialogOpen(true)}
        />

        {/* 如果没有选择项目，显示提示信息 */}
        {!projectId && (
          <Card className="bg-[#1e293b] border-[#475569] p-8 text-center">
            <div className="text-gray-400 space-y-4">
              <p className="text-xl">请选择一个项目来查看任务看板</p>
              <p className="text-sm">从上方的项目选择器中选择一个项目，或访问项目页面后点击"查看看板"</p>
            </div>
          </Card>
        )}

        {/* 看板列 - 只有选择了项目才显示 */}
        {projectId && (
          <div className="flex gap-4 overflow-x-auto pb-4">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              {columns.map((column) => {
                const columnTasks = filterTasks(kanbanData[column.id] || []);

                return (
                  <DroppableColumn
                    key={column.id}
                    id={column.id}
                    title={column.title}
                    color={column.color}
                    icon={column.icon}
                    tasks={columnTasks}
                    getPriorityColor={getPriorityColor}
                    onEditTask={openEditDialog}
                    onDeleteTask={handleDeleteTask}
                    onTaskClick={handleTaskClick}
                    onNotebookClick={handleNotebookClick}
                  />
                );
              })}

              <DragOverlay>
                {activeId && getActiveTask() ? (
                  <div className="opacity-80">
                    <KanbanCard
                      task={getActiveTask()!}
                      getPriorityColor={getPriorityColor}
                      onEdit={openEditDialog}
                      onDelete={handleDeleteTask}
                    />
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>
        )}

        {/* 统计信息 */}
        <KanbanStats
          kanbanData={kanbanData}
          columns={columns}
          loading={loading}
          error={error}
        />

        {/* 创建任务对话框 */}
        <TaskCreateDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
          formData={formData}
          onFormDataChange={setFormData}
          onSubmit={handleCreateTask}
          isSubmitting={isSubmitting}
        />

        {/* 编辑任务对话框 */}
        <TaskEditDialog
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
          formData={formData}
          onFormDataChange={setFormData}
          onSubmit={handleEditTask}
          isSubmitting={isSubmitting}
        />

        {/* 任务详情对话框 */}
        {detailTaskId && (
          <TaskDetailDialog
            open={isDetailDialogOpen}
            onOpenChange={setIsDetailDialogOpen}
            taskId={detailTaskId}
            onUpdate={() => {
              reload();
            }}
          />
        )}
      </div>
    </ContextMenuProvider>
  );
}