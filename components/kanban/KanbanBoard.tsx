"use client";

import { useEffect, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
// Zustand 5 默认使用浅比较，不需要 shallow 导出
import { Card } from "@/components/ui/card";
import {
  AlertCircle,
  CheckCircle2,
  Target,
} from "lucide-react";
import { DroppableColumn } from "@/components/kanban/droppable-column";
import { UnifiedKanbanCard } from "@/components/kanban/unified-kanban-card";
import { TaskFilters } from "@/components/kanban/TaskFilters";
import { TaskCreateDialog } from "@/components/kanban/TaskCreateDialog";
import { TaskEditDialog } from "@/components/kanban/TaskEditDialog";
import { TaskDetailDialog } from "@/components/task/task-detail";
import { TaskStatus, Project } from "@/types";
import { useKanbanTasks } from "@/hooks/use-tasks";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { taskService } from "@/lib/services/tasks";
import { getProject } from "@/lib/services/projects";
import { ContextMenuProvider } from "@/components/ui/context-menu";
import { usePageContext } from "@/contexts/page-context";
import { useKanbanProjectStore } from "@/lib/stores/kanban-project-store";
import { useKanbanUIStore } from "@/lib/stores/kanban-ui-store";

interface KanbanBoardProps {
  projectId: string | null;
  project?: any;
  tasks?: any[];
  keyTaskIds?: string[];
  onKeyTaskUpdate?: (newKeyTaskIds: string[]) => void; // 关键任务更新回调
  onKeyTaskSuccess?: () => void; // 关键任务更新成功回调
}

export function KanbanBoard({ projectId, project, tasks = [], keyTaskIds = [], onKeyTaskUpdate, onKeyTaskSuccess }: KanbanBoardProps) {
  const router = useRouter();
  const { setCurrentProject, clearContext } = usePageContext();

  // ✅ 内部使用 useSearchParams，避免每次渲染创建新对象
  const currentSearchParams = useSearchParams();

  // 使用真实数据Hook
  const { kanbanData, moveTask, reload } = useKanbanTasks(projectId || undefined);

  // ========== Store 状态 ==========
  // 项目与筛选状态 - 拆分为独立 selector 避免返回新对象
  const selectedGroup = useKanbanProjectStore((state) => state.selectedGroup);
  const selectedProject = useKanbanProjectStore((state) => state.selectedProject);
  const projectGroups = useKanbanProjectStore((state) => state.projectGroups);
  const projects = useKanbanProjectStore((state) => state.projects);
  // ✅ 使用 props 传递的 project 数据，而不是 store 中的数据
  const projectDetails = project;
  const setSelectedGroup = useKanbanProjectStore((state) => state.setSelectedGroup);
  const setSelectedProject = useKanbanProjectStore((state) => state.setSelectedProject);
  const setProjectGroups = useKanbanProjectStore((state) => state.setProjectGroups);
  const setProjects = useKanbanProjectStore((state) => state.setProjects);
  const setProjectDetails = useKanbanProjectStore((state) => state.setProjectDetails);
  const setKeyTask = useKanbanProjectStore((state) => state.setKeyTask);

  // UI状态 - 拆分为独立 selector 避免返回新对象
  const activeId = useKanbanUIStore((state) => state.activeId);
  const isCreateDialogOpen = useKanbanUIStore((state) => state.isCreateDialogOpen);
  const isEditDialogOpen = useKanbanUIStore((state) => state.isEditDialogOpen);
  const isDetailDialogOpen = useKanbanUIStore((state) => state.isDetailDialogOpen);
  const selectedTask = useKanbanUIStore((state) => state.selectedTask);
  const detailTaskId = useKanbanUIStore((state) => state.detailTaskId);
  const isSubmitting = useKanbanUIStore((state) => state.isSubmitting);
  const isTogglingKeyTask = useKanbanUIStore((state) => state.isTogglingKeyTask);
  const formData = useKanbanUIStore((state) => state.formData);
  const setActiveId = useKanbanUIStore((state) => state.setActiveId);
  const openCreateDialog = useKanbanUIStore((state) => state.openCreateDialog);
  const closeCreateDialog = useKanbanUIStore((state) => state.closeCreateDialog);
  const openEditDialog = useKanbanUIStore((state) => state.openEditDialog);
  const closeEditDialog = useKanbanUIStore((state) => state.closeEditDialog);
  const openDetailDialog = useKanbanUIStore((state) => state.openDetailDialog);
  const closeDetailDialog = useKanbanUIStore((state) => state.closeDetailDialog);
  const setSelectedTask = useKanbanUIStore((state) => state.setSelectedTask);
  const setFormData = useKanbanUIStore((state) => state.setFormData);
  const resetFormData = useKanbanUIStore((state) => state.resetFormData);
  const setIsSubmitting = useKanbanUIStore((state) => state.setIsSubmitting);
  const setIsTogglingKeyTask = useKanbanUIStore((state) => state.setIsTogglingKeyTask);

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
  ], []);

  // ✅ 获取优先级颜色 - 使用useCallback缓存函数引用
  const getPriorityColor = useCallback((priority: string | null) => {  // ✅ 接受 null
    const colors: Record<string, string> = {
      urgent: "text-red-500 bg-red-500/10 border-red-500/20",
      high: "text-orange-500 bg-orange-500/10 border-orange-500/20",
      medium: "text-blue-500 bg-blue-500/10 border-blue-500/20",
      low: "text-gray-500 bg-gray-500/10 border-gray-500/20",
    };
    // ✅ 处理 null 值
    return (priority && colors[priority]) || "text-gray-500";
  }, []);

  // 加载项目组数据
  useEffect(() => {
    const loadProjectGroups = async () => {
      const { data} = await supabase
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
        const group = projectGroups.find((g: any) => g.name === selectedGroup);
        if (group) {
          query.eq('project_group_id', group.id);
        }
      }

      const { data } = await query;
      if (data) {
        setProjects(data as unknown as Project[]);
      }
    };

    if (projectGroups.length > 0) {
      loadProjects();
    }
  }, [selectedGroup, projectGroups]);

  // 处理createTask URL参数 - 自动打开创建任务对话框
  useEffect(() => {
    if (currentSearchParams && projectId) {
      const createTask = currentSearchParams.get('createTask') === 'true';
      if (createTask) {
        openCreateDialog();
        // 清理URL参数，避免重复打开
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('createTask');
          window.history.replaceState({}, '', url.toString());
        }
      }
    }
  }, [currentSearchParams, projectId, openCreateDialog]);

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
    const validStatuses: TaskStatus[] = ["todo", "in_progress", "done"];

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
      console.info(`Moving task from ${sourceColumn} to ${targetColumn}`);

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
    return columnTasks;
  }, []);

  // 处理创建任务
  const handleCreateTask = async () => {
    if (!formData.name || !projectId) {
      toast.error("请填写任务名称");
      return;
    }

    // 预算验证
    if (formData.estimated_cost && projectDetails) {
      // TODO: Re-implement budget validation if needed
      // const estimatedCost = parseFloat(formData.estimated_cost);
      // if (estimatedCost > 0) {
      //   // Budget validation logic here
      // }
    }

    setIsSubmitting(true);
    try {
      await taskService.createTask({
        project_id: projectId,
        name: formData.name,
        description: formData.description,
        status: formData.status,
        priority: formData.priority,
        assigned_to: formData.assigned_to,
        estimated_hours: formData.estimated_hours || undefined,
        due_date: formData.due_date || undefined,
        doc_url: formData.doc_url || undefined,
        estimated_cost: formData.estimated_cost ? parseFloat(formData.estimated_cost) : undefined,
        actual_cost: formData.actual_cost ? parseFloat(formData.actual_cost) : undefined,
      });

      toast.success("任务创建成功");
      closeCreateDialog();
      resetFormData();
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
    // TODO: Re-implement budget validation for update if needed
    // if (formData.estimated_cost && projectDetails) {
    //   const estimatedCost = parseFloat(formData.estimated_cost);
    //   if (estimatedCost > 0) {
    //     // Budget validation logic here
    //   }
    // }

    setIsSubmitting(true);
    try {
      const updates = {
        name: formData.name,
        description: formData.description,
        status: formData.status,
        priority: formData.priority,
        assigned_to: formData.assigned_to || null,
        estimated_hours: formData.estimated_hours || undefined,
        due_date: formData.due_date || undefined,
        doc_url: formData.doc_url || undefined,
        estimated_cost: formData.estimated_cost ? parseFloat(formData.estimated_cost) : undefined,
        actual_cost: formData.actual_cost ? parseFloat(formData.actual_cost) : undefined,
      };

      await taskService.updateTask(selectedTask.id, updates);

      toast.success("任务更新成功");
      closeEditDialog();
      setSelectedTask(null);
      resetFormData();
      await reload();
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
    openDetailDialog(taskId);
  }, [openDetailDialog]);

  // ✅ 处理记事本跳转 - 使用useCallback缓存
  const handleNotebookClick = useCallback((taskId: string) => {
    router.push(`/notebooks?task_id=${taskId}`);
  }, [router]);

  // 处理标记/取消关键任务（支持最多2个）
  const handleToggleKeyTask = useCallback(async (taskId: string) => {
    if (!projectId) return;

    // ✅ 防止双击：如果正在处理中，直接返回
    if (isTogglingKeyTask) {
      toast.warning('操作进行中，请稍候...');
      return;
    }

    // 获取当前关键任务列表（使用 props 传递的最新数据）
    const currentKeyTaskIds = keyTaskIds || [];
    const isCurrentlyKeyTask = currentKeyTaskIds.includes(taskId);
    console.log('【看板调试】当前关键任务ID列表:', currentKeyTaskIds);

    // 保存原始状态用于回滚
    const originalProjectDetails = projectDetails;

    try {
      // ✅ 设置加载状态
      setIsTogglingKeyTask(true);

      let newKeyTaskIds: string[];

      if (isCurrentlyKeyTask) {
        // 取消关键任务：从列表中移除
        newKeyTaskIds = currentKeyTaskIds.filter(id => id !== taskId);
      } else {
        // 标记关键任务：检查数量限制
        console.log('【关键任务调试】当前数量:', currentKeyTaskIds.length, '任务ID:', taskId);
        if (currentKeyTaskIds.length >= 2) {
          console.log('【关键任务调试】拒绝添加 - 数量限制');
          toast.error('关键任务已达上限', {
            description: '请先取消一个关键任务，再选择新的',
            duration: 3000,
          });
          setIsTogglingKeyTask(false);
          return;
        }
        // 添加到关键任务列表
        newKeyTaskIds = [...currentKeyTaskIds, taskId];
      }

      // ✅ 乐观更新：立即更新 UI
      // 调用回调函数通知父组件更新 props 数据
      if (onKeyTaskUpdate) {
        console.log('【看板调试】乐观更新关键任务:', newKeyTaskIds);
        onKeyTaskUpdate(newKeyTaskIds);
      }
      // 同时更新 store（兼容性）
      if (projectDetails) {
        setProjectDetails({
          ...projectDetails,
          key_tasks: newKeyTaskIds,
        });
      }

      // 调用 API 更新项目的 key_tasks
      console.log('【看板调试】更新关键任务:', newKeyTaskIds, '项目ID:', projectId);
      const response = await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key_tasks: newKeyTaskIds }),
      });
      console.log('【看板调试】API响应状态:', response.status);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '更新失败');
      }

      // 成功：刷新任务列表
      await reload();

      const taskName = Object.values(kanbanData).flat().find((t: any) => t.id === taskId)?.name || '';
      if (isCurrentlyKeyTask) {
        toast.success(`已取消关键任务标记`);
      } else {
        toast.success(`已标记为关键任务 📌`, {
          description: taskName,
        });
      }

      // ✅ 成功：清除乐观状态
      if (onKeyTaskSuccess) {
        onKeyTaskSuccess();
      }
    } catch (error) {
      // ✅ 错误回滚：恢复原始状态
      console.error('标记关键任务失败:', error);
      setProjectDetails(originalProjectDetails);
      toast.error(error instanceof Error ? error.message : '操作失败，请重试');
      // ✅ 错误：清除乐观状态（恢复原状）
      if (onKeyTaskSuccess) {
        onKeyTaskSuccess();
      }
    } finally {
      // ✅ 无论成功或失败，都要释放加载状态
      setIsTogglingKeyTask(false);
    }
  }, [projectId, projectDetails, isTogglingKeyTask, kanbanData, reload, setProjectDetails]);

  // ✅ 打开编辑对话框 - 使用useCallback缓存
  const handleOpenEditDialog = useCallback((task: any) => {
    setSelectedTask(task);
    setFormData({
      name: task.name,
      description: task.description || "",
      status: task.status,
      priority: task.priority,
      assigned_to: task.assigned_to || null,
      estimated_hours: task.estimated_hours || 0,
      due_date: task.due_date || "",
      doc_url: task.doc_url || "",
      estimated_cost: task.estimated_cost ? task.estimated_cost.toString() : "",
      actual_cost: task.actual_cost ? task.actual_cost.toString() : "",
    });
    openEditDialog();
  }, [setSelectedTask, setFormData, openEditDialog]);

  return (
    <ContextMenuProvider>
      <div className="space-y-6">
        {/* 筛选栏和操作按钮 */}
        <TaskFilters
          selectedGroup={selectedGroup}
          onGroupChange={setSelectedGroup}
          projectGroups={projectGroups}
          selectedProject={selectedProject}
          onProjectChange={setSelectedProject}
          projects={projects}
          projectId={projectId}
          onCreateTask={openCreateDialog}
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
          <div
            className="flex gap-3 sm:gap-4 lg:gap-6 overflow-x-auto pb-4 px-2 sm:px-4 scroll-smooth"
            style={{
              scrollbarWidth: 'thin',
              WebkitOverflowScrolling: 'touch' // iOS 流畅滚动
            }}
          >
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
                    keyTaskIds={keyTaskIds || []}
                    getPriorityColor={getPriorityColor}
                    onEditTask={handleOpenEditDialog}
                    onDeleteTask={handleDeleteTask}
                    onTaskClick={handleTaskClick}
                    onNotebookClick={handleNotebookClick}
                    onUpdate={reload}
                    onToggleKeyTask={handleToggleKeyTask}
                  />
                );
              })}

              <DragOverlay>
                {activeId && getActiveTask() ? (
                  <div className="opacity-80">
                    <UnifiedKanbanCard
                      task={getActiveTask()!}
                      onEdit={handleOpenEditDialog}
                      onDelete={handleDeleteTask}
                      onUpdate={reload}
                    />
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>
        )}

        {/* 创建任务对话框 */}
        <TaskCreateDialog
          open={isCreateDialogOpen}
          onOpenChange={(open) => !open && closeCreateDialog()}
          formData={formData}
          onFormDataChange={setFormData}
          onSubmit={handleCreateTask}
          isSubmitting={isSubmitting}
          projectId={selectedProject}
        />

        {/* 编辑任务对话框 */}
        <TaskEditDialog
          open={isEditDialogOpen}
          onOpenChange={(open) => !open && closeEditDialog()}
          formData={formData}
          onFormDataChange={setFormData}
          onSubmit={handleEditTask}
          isSubmitting={isSubmitting}
          projectId={selectedProject}
        />

        {/* 任务详情对话框 */}
        {detailTaskId && (
          <TaskDetailDialog
            open={isDetailDialogOpen}
            onOpenChange={(open) => !open && closeDetailDialog()}
            taskId={detailTaskId}
            onTaskUpdate={() => {
              reload();
            }}
          />
        )}
      </div>
    </ContextMenuProvider>
  );
}