"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  useDroppable,
} from "@dnd-kit/core";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Pause,
  XCircle,
  Plus,
  Target,
  User,
  Calendar,
  Search,
  Filter,
  Edit,
  Trash2,
  MoreVertical,
  Loader2,
} from "lucide-react";
import { DroppableColumn } from "@/components/kanban/droppable-column";
import { KanbanCard } from "@/components/kanban/kanban-card";
import { Task, TaskStatus } from "@/types";
import { useKanbanTasks } from "@/hooks/use-tasks";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { taskService } from "@/lib/services/tasks";
import { getProject } from "@/lib/services/projects";
import { validateTaskBudget } from "@/lib/utils/budget";
import { ContextMenuProvider } from "@/components/ui/context-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TaskDetailDialog } from "@/components/task/task-detail-dialog";
import { usePageContext } from "@/contexts/page-context";

// 内部组件
function KanbanContent({ projectId }: { projectId: string | null }) {
  const router = useRouter();
  const { setCurrentProject, clearContext } = usePageContext();

  // 使用真实数据Hook
  const { kanbanData, loading, error, moveTask, reload } = useKanbanTasks(projectId || undefined);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [projectGroups, setProjectGroups] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>(projectId || '');
  const [projectDetails, setProjectDetails] = useState<any>(null);

  // 任务CRUD相关状态
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 任务详情对话框状态
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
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

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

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
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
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

  // 状态列配置
  const columns: Array<{
    id: TaskStatus;
    title: string;
    color: string;
    icon: any;
  }> = [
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
  ];

  // 获取优先级颜色
  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      urgent: "text-red-500 bg-red-500/10 border-red-500/20",
      high: "text-orange-500 bg-orange-500/10 border-orange-500/20",
      medium: "text-blue-500 bg-blue-500/10 border-blue-500/20",
      low: "text-gray-500 bg-gray-500/10 border-gray-500/20",
    };
    return colors[priority] || "text-gray-500";
  };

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

    // 判断目标列 - 检查是否是列的ID（状态）
    let targetColumn: TaskStatus = sourceColumn;

    // 检查是否拖到了列上（列的ID就是状态名）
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

      // 计算新位置
      const targetTasks = kanbanData[targetColumn];
      const targetPosition = targetTasks.length;

      // 调用移动任务函数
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

  // 过滤任务
  const filterTasks = (columnTasks: any[]) => {
    return columnTasks.filter((task) => {
      const matchesSearch =
        task.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });
  };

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
      reload(); // 重新加载看板数据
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

  // 处理删除任务
  const handleDeleteTask = async (taskId: string) => {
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
  };

  // 处理任务点击，打开详情对话框
  const handleTaskClick = (taskId: string) => {
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
  };

  // 重置表单
  const resetForm = () => {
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
  };

  // 打开编辑对话框
  const openEditDialog = (task: any) => {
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
  };

  return (
    <ContextMenuProvider>
      <div className="space-y-6">
      {/* 页面标题和筛选栏 */}
      <div>
        <h2 className="text-3xl font-bold text-white">看板视图</h2>
        <p className="text-gray-400 mt-1">拖拽任务卡片更新状态</p>
      </div>

      {/* 筛选栏和操作按钮 */}
      <div className="flex gap-4 items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            type="search"
            placeholder="搜索任务..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-[#1e293b] border-[#475569] text-white placeholder-gray-400"
          />
        </div>

        <Select value={selectedGroup} onValueChange={setSelectedGroup}>
          <SelectTrigger className="w-[200px] bg-[#1e293b] border-[#475569] text-white">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="选择项目组" />
          </SelectTrigger>
          <SelectContent className="bg-[#1e293b] border-[#475569]">
            <SelectItem value="all" className="text-white">所有项目组</SelectItem>
            {projectGroups.map((group) => (
              <SelectItem key={group.id} value={group.name} className="text-white">
                {group.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={selectedProject || "none"}
          onValueChange={(value) => {
            if (value === "none") {
              setSelectedProject("");
              window.location.href = '/kanban';
            } else {
              setSelectedProject(value);
              window.location.href = `/kanban?projectId=${value}`;
            }
          }}
        >
          <SelectTrigger className="w-[250px] bg-[#1e293b] border-[#475569] text-white">
            <SelectValue placeholder="选择项目查看任务" />
          </SelectTrigger>
          <SelectContent className="bg-[#1e293b] border-[#475569]">
            <SelectItem value="none" className="text-white">未选择项目</SelectItem>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id} className="text-white">
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* 新建任务按钮 - 只有选择了项目才显示 */}
        {projectId && (
          <Button
            onClick={() => setIsCreateDialogOpen(true)}
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            新建任务
          </Button>
        )}
      </div>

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
                onNotebookClick={(taskId) => router.push(`/notebooks?task_id=${taskId}`)}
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
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-400">
              总计: {Object.values(kanbanData).flat().length} 个任务
              {loading && ' (加载中...)'}
              {error && ' (加载失败)'}
            </div>
            <div className="flex gap-4 text-sm">
              {columns.map((column) => {
                const Icon = column.icon;
                return (
                  <div key={column.id} className="flex items-center gap-1">
                    <Icon className="h-3 w-3 text-gray-400" />
                    <span className="text-gray-400">{column.title}:</span>
                    <span className="text-white">{kanbanData[column.id]?.length || 0}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 创建任务对话框 */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>创建新任务</DialogTitle>
            <DialogDescription className="text-gray-400">
              为项目添加新的任务
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">任务名称 *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                  placeholder="输入任务名称"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">状态</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value as TaskStatus })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="planning" className="text-white">规划中</SelectItem>
                    <SelectItem value="todo" className="text-white">待办</SelectItem>
                    <SelectItem value="in_progress" className="text-white">进行中</SelectItem>
                    <SelectItem value="done" className="text-white">已完成</SelectItem>
                    <SelectItem value="blocked" className="text-white">阻塞中</SelectItem>
                    <SelectItem value="pending" className="text-white">搁置中</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">任务描述</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="bg-[#0f172a] border-[#475569] min-h-[100px]"
                placeholder="详细描述任务内容"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="priority">优先级</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) => setFormData({ ...formData, priority: value as "urgent" | "high" | "medium" | "low" })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="urgent" className="text-white">紧急</SelectItem>
                    <SelectItem value="high" className="text-white">高</SelectItem>
                    <SelectItem value="medium" className="text-white">中</SelectItem>
                    <SelectItem value="low" className="text-white">低</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner">负责人</Label>
                <Input
                  id="owner"
                  value={formData.owner}
                  onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                  placeholder="任务负责人"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start_date">开始日期</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="due_date">截止日期</Label>
                <Input
                  id="due_date"
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateDialogOpen(false)}
              className="border-[#475569] text-gray-300 hover:bg-[#475569]"
            >
              取消
            </Button>
            <Button
              type="submit"
              onClick={handleCreateTask}
              disabled={isSubmitting}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  创建中...
                </>
              ) : (
                "创建"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 编辑任务对话框 */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>编辑任务</DialogTitle>
            <DialogDescription className="text-gray-400">
              修改任务信息
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">任务名称 *</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-status">状态</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value as TaskStatus })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="planning" className="text-white">规划中</SelectItem>
                    <SelectItem value="todo" className="text-white">待办</SelectItem>
                    <SelectItem value="in_progress" className="text-white">进行中</SelectItem>
                    <SelectItem value="done" className="text-white">已完成</SelectItem>
                    <SelectItem value="blocked" className="text-white">阻塞中</SelectItem>
                    <SelectItem value="pending" className="text-white">搁置中</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">任务描述</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="bg-[#0f172a] border-[#475569] min-h-[100px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-priority">优先级</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) => setFormData({ ...formData, priority: value as "urgent" | "high" | "medium" | "low" })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="urgent" className="text-white">紧急</SelectItem>
                    <SelectItem value="high" className="text-white">高</SelectItem>
                    <SelectItem value="medium" className="text-white">中</SelectItem>
                    <SelectItem value="low" className="text-white">低</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-owner">负责人</Label>
                <Input
                  id="edit-owner"
                  value={formData.owner}
                  onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-start_date">开始日期</Label>
                <Input
                  id="edit-start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-due_date">截止日期</Label>
                <Input
                  id="edit-due_date"
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-estimated_cost">预估成本 (元)</Label>
                <Input
                  id="edit-estimated_cost"
                  type="number"
                  placeholder="0"
                  value={formData.estimated_cost}
                  onChange={(e) => setFormData({ ...formData, estimated_cost: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-actual_cost">实际成本 (元)</Label>
                <Input
                  id="edit-actual_cost"
                  type="number"
                  placeholder="0"
                  value={formData.actual_cost}
                  onChange={(e) => setFormData({ ...formData, actual_cost: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditDialogOpen(false)}
              className="border-[#475569] text-gray-300 hover:bg-[#475569]"
            >
              取消
            </Button>
            <Button
              type="submit"
              onClick={handleEditTask}
              disabled={isSubmitting}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  保存中...
                </>
              ) : (
                "保存"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

// 使用useSearchParams的包装组件
function KanbanPageWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId');

  return <KanbanContent projectId={projectId} />;
}

// 主页面组件
export default function KanbanPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-screen">
        <div className="text-white flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          加载中...
        </div>
      </div>
    }>
      <KanbanPageWrapper />
    </Suspense>
  );
}