"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  Circle,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronRight,
  Calendar,
  User,
  Target,
  Link2,
  Play,
  History,
  FileText,
  Layout,
  MoreVertical,
} from "lucide-react";
import { TaskStatus, Priority, Task } from "@/types";
import { subtaskService } from "@/lib/services/subtasks";
import { taskService } from "@/lib/services/tasks";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { TimeTracker } from "@/components/time-tracking/time-tracker";
import { TimeEntriesList } from "@/components/time-tracking/time-entries-list";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActiveUsersIndicator, EditingWarning } from "@/components/collaboration/active-users-indicator";
import { useFormActivity } from "@/hooks/use-user-activity";
import { useIsUserEditing } from "@/store/collaboration-store";
import { TemplateSelector } from "@/components/notebook/template-selector";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { useRouter } from "next/navigation";
import { TaskTransferDialog } from "@/components/task/task-transfer-dialog";
import { SimpleAssigneeSelector } from "@/components/task/SimpleAssigneeSelector";

interface TaskDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string;
  onUpdate?: () => void;
}

interface Subtask {
  id: string;
  task_id: string;
  name: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  owner?: string;
  start_date?: string;
  due_date?: string;
  position: number;
  created_at: string;
}

export function TaskDetailDialog({
  open,
  onOpenChange,
  taskId,
  onUpdate,
}: TaskDetailDialogProps) {
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [dependencies, setDependencies] = useState<Record<string, unknown>[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [loading, setLoading] = useState(false);
  const [isEditingTask, setIsEditingTask] = useState(false);
  const [expandedSubtasks, setExpandedSubtasks] = useState<Set<string>>(new Set());
  const [showTimeTracker, setShowTimeTracker] = useState(false);
  const [activeTab, setActiveTab] = useState("subtasks");
  const [notebooks, setNotebooks] = useState<Record<string, unknown>[]>([]);
  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);

  // 任务编辑表单状态
  const [taskForm, setTaskForm] = useState({
    name: "",
    description: "",
    status: "todo" as TaskStatus,
    priority: "medium" as Priority,
    owner: "",
    assigned_to: null as string | null,
    start_date: "",
    due_date: "",
    estimated_hours: 0,
  });

  // 协作功能
  const isOtherUserEditing = useIsUserEditing(taskId, true);
  const {} = useFormActivity('task', taskId);

  // 子任务表单状态
  const [isCreatingSubtask, setIsCreatingSubtask] = useState(false);
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
  const [subtaskForm, setSubtaskForm] = useState({
    name: "",
    description: "",
    status: "todo" as TaskStatus,
    priority: "medium" as Priority,
    owner: "",
    start_date: "",
    due_date: "",
  });

  useEffect(() => {
    if (open && taskId) {
      loadTaskDetails();

      // 检测编辑模式
      const urlParams = new URLSearchParams(window.location.search);
      const editMode = urlParams.get('editMode') === 'true';
      setIsEditingTask(editMode);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, taskId]);

  // 当任务数据加载完成且为编辑模式时，填充表单
  useEffect(() => {
    if (task && isEditingTask) {
      setTaskForm({
        name: task.name || "",
        description: task.description || "",
        status: (task.status || "todo") as TaskStatus,
        priority: (task.priority || "medium") as Priority,
        owner: task.owner || "",
        assigned_to: task.assigned_to || null,
        start_date: task.start_date || "",
        due_date: task.due_date || "",
        estimated_hours: task.estimated_hours || 0,
      });
    }
  }, [task, isEditingTask]);

  const fetchNotebooks = async () => {
    try {
      const response = await fetch(`/api/notebooks?task_id=${taskId}`);
      if (response.ok) {
        const data = await response.json();
        setNotebooks(data);
      }
    } catch (error) {
      console.error('获取记事本失败:', error);
    }
  };

  const loadTaskDetails = async () => {
    setLoading(true);
    try {
      // 加载任务详情
      const taskData = await taskService.getTask(taskId);
      setTask(taskData);

      // 加载子任务
      const subtasksData = await subtaskService.getTaskSubtasks(taskId);
      setSubtasks(subtasksData as any);

      // 加载记事本
      await fetchNotebooks();

      // 加载依赖关系
      if (subtasksData.length > 0) {
        const deps = await Promise.all(
          subtasksData.map((st: any) => subtaskService.getSubtaskDependencies(st.id))
        );
        setDependencies(deps.flat());
      }
    } catch (error) {
      console.error("加载任务详情失败:", error);
      toast.error("加载任务详情失败");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSubtask = async () => {
    try {
      // 验证必填字段
      if (!subtaskForm.name || subtaskForm.name.trim() === '') {
        toast.error("请输入子任务名称");
        return;
      }

      const subtaskData = {
        task_id: taskId,
        name: subtaskForm.name.trim(),
        description: subtaskForm.description || '',
        status: subtaskForm.status || 'todo',
        priority: subtaskForm.priority || 'medium',
        owner: subtaskForm.owner || '',
        start_date: subtaskForm.start_date || undefined,
        due_date: subtaskForm.due_date || undefined,
      };

      console.log('创建子任务请求数据:', subtaskData);

      await subtaskService.createSubtask(subtaskData);
      toast.success("子任务创建成功");
      setIsCreatingSubtask(false);
      resetSubtaskForm();
      loadTaskDetails();
      onUpdate?.();
    } catch (error) {
      console.error("创建子任务失败:", error);
      const errorMessage = error instanceof Error ? error.message : "创建子任务失败";
      toast.error(errorMessage);
    }
  };

  const handleUpdateSubtask = async (subtaskId: string) => {
    try {
      const result = await subtaskService.updateSubtask(subtaskId, subtaskForm);
      if (result) {
        toast.success("子任务更新成功");
        setEditingSubtaskId(null);
        resetSubtaskForm();
        loadTaskDetails();
        onUpdate?.();
      } else {
        toast.info("没有需要更新的内容");
        setEditingSubtaskId(null);
      }
    } catch (error) {
      console.error("更新子任务失败:", error);
      const errorMessage = error instanceof Error ? error.message : "更新子任务失败";
      toast.error(errorMessage);
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    if (!confirm("确定要删除这个子任务吗？")) return;

    try {
      await subtaskService.deleteSubtask(subtaskId);
      toast.success("子任务删除成功");
      loadTaskDetails();
      onUpdate?.();
    } catch (error) {
      console.error("删除子任务失败:", error);
      toast.error("删除子任务失败");
    }
  };

  const handleToggleSubtaskStatus = async (subtask: Subtask) => {
    const nextStatus: Record<TaskStatus, TaskStatus> = {
      planning: "todo",
      todo: "in_progress",
      in_progress: "done",
      done: "todo",
    };

    try {
      await subtaskService.updateSubtaskStatus(subtask.id, nextStatus[subtask.status]);
      loadTaskDetails();
      onUpdate?.();
    } catch (error) {
      console.error("更新子任务状态失败:", error);
      toast.error("更新子任务状态失败");
    }
  };

  const resetSubtaskForm = () => {
    setSubtaskForm({
      name: "",
      description: "",
      status: "todo",
      priority: "medium",
      owner: "",
      start_date: "",
      due_date: "",
    });
  };

  // 保存任务编辑
  const handleSaveTask = async () => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskForm)
      });

      if (!response.ok) {
        throw new Error('保存失败');
      }

      toast.success('任务更新成功');
      onUpdate?.(); // 通知父组件刷新

      // 清除URL参数
      const url = new URL(window.location.href);
      url.searchParams.delete('editMode');
      window.history.pushState({}, '', url.toString());

      // 保存成功后自动关闭对话框
      onOpenChange(false);
    } catch (error) {
      console.error('保存任务失败:', error);
      toast.error('保存任务失败');
    }
  };

  // 快速更新任务字段（用于只读模式下修改负责人）
  const handleUpdateTask = async (updates: Partial<typeof taskForm>) => {
    // 保存旧值用于回滚
    const oldTask = task ? { ...task } : null;

    try {
      // 乐观更新 UI
      if (task) {
        setTask({ ...task, ...updates } as Task);
      }

      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...taskForm, ...updates })
      });

      if (!response.ok) {
        // 回滚 UI
        if (oldTask) {
          setTask(oldTask);
        }
        throw new Error('更新失败');
      }

      toast.success('任务更新成功');
      loadTaskDetails(); // 同步最新数据
      onUpdate?.(); // 通知父组件刷新
    } catch (error) {
      console.error('更新任务失败:', error);
      toast.error('更新任务失败');
    }
  };

  // 取消任务编辑
  const handleCancelEdit = () => {
    setIsEditingTask(false);
    // 清除URL参数
    const url = new URL(window.location.href);
    url.searchParams.delete('editMode');
    window.history.pushState({}, '', url.toString());

    // 重置表单为原始数据
    if (task) {
      setTaskForm({
        name: task.name || "",
        description: task.description || "",
        status: (task.status || "todo") as TaskStatus,
        priority: (task.priority || "medium") as Priority,
        owner: task.owner || "",
        assigned_to: task.assigned_to || null,
        start_date: task.start_date || "",
        due_date: task.due_date || "",
        estimated_hours: task.estimated_hours || 0,
      });
    }
  };

  const toggleSubtaskExpanded = (subtaskId: string) => {
    const newExpanded = new Set(expandedSubtasks);
    if (newExpanded.has(subtaskId)) {
      newExpanded.delete(subtaskId);
    } else {
      newExpanded.add(subtaskId);
    }
    setExpandedSubtasks(newExpanded);
  };

  const getStatusIcon = (status: TaskStatus) => {
    switch (status) {
      case "done":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "in_progress":
        return <Clock className="h-4 w-4 text-blue-500" />;
      default:
        return <Circle className="h-4 w-4 text-gray-400" />;
    }
  };

  const getPriorityColor = (priority: Priority | string | null) => {
    if (!priority) return "bg-gray-600 text-white";

    switch (priority) {
      case "urgent":
        return "bg-red-600 text-white";
      case "high":
        return "bg-orange-600 text-white";
      case "medium":
        return "bg-yellow-600 text-white";
      case "low":
        return "bg-gray-600 text-white";
      default:
        return "bg-gray-600 text-white";
    }
  };

  const getStatusName = (status: TaskStatus | string | null) => {
    if (!status) return "未设置";

    const names: Record<string, string> = {
      planning: "规划中",
      todo: "待办",
      in_progress: "进行中",
      done: "已完成",
    };
    return names[status] || status;
  };

  const getPriorityName = (priority: Priority | string | null) => {
    if (!priority) return "未设置";

    const names: Record<string, string> = {
      urgent: "紧急",
      high: "高",
      medium: "中",
      low: "低",
    };
    return names[priority] || priority;
  };

  if (!task) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        // 关闭对话框时重置编辑状态
        if (!open) {
          setIsEditingTask(false);
          // 清除URL参数
          const url = new URL(window.location.href);
          url.searchParams.delete('editMode');
          window.history.pushState({}, '', url.toString());
        }
        onOpenChange(open);
      }}
    >
      <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-4xl max-h-[80vh] overflow-y-auto" aria-describedby="task-detail-description">
        <DialogHeader>
          <div className="flex items-center justify-between pr-12">
            <DialogTitle className="text-xl flex items-center gap-2 flex-1">
              {isEditingTask ? (
                <Input
                  value={taskForm.name}
                  onChange={(e) => setTaskForm({ ...taskForm, name: e.target.value })}
                  className="bg-[#0f172a] border-[#475569] text-white"
                  placeholder="任务名称"
                />
              ) : (
                task.name
              )}
              {!isEditingTask && (
                <>
                  <Badge className={getPriorityColor(task.priority)}>
                    {getPriorityName(task.priority)}
                  </Badge>
                  <Badge variant="outline" className="border-gray-400 text-gray-300">
                    {getStatusName(task.status)}
                  </Badge>
                </>
              )}
            </DialogTitle>

            <div className="flex items-center gap-3 flex-shrink-0">
              {/* 协作状态指示器 */}
              <ActiveUsersIndicator
                resourceId={taskId}
                size="md"
                showActivity={true}
                maxUsers={3}
              />

              {isEditingTask ? (
                <>
                  <Button
                    size="sm"
                    onClick={handleSaveTask}
                    className="bg-[#3b82f6] hover:bg-[#2563eb]"
                  >
                    保存
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCancelEdit}
                  >
                    取消
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsEditingTask(true)}
                    className="border-gray-400 text-gray-300 hover:bg-[#475569]"
                  >
                    <Edit className="h-4 w-4 mr-1" />
                    编辑
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-gray-400 text-gray-300 hover:bg-[#475569]"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                      <DropdownMenuItem
                        onClick={() => setTransferDialogOpen(true)}
                        className="text-white hover:bg-[#475569]"
                      >
                        <Layout className="h-4 w-4 mr-2" />
                        转移任务
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </div>
          </div>

          {/* 编辑警告 */}
          {isOtherUserEditing && (
            <EditingWarning resourceId={taskId} className="mt-2" />
          )}

          {/* 任务描述 - 始终保持单一ID,动态更新内容 */}
          <DialogDescription
            id="task-detail-description"
            className={isEditingTask ? "sr-only" : "text-gray-400"}
          >
            {isEditingTask ? "编辑任务详情" : (task.description || "暂无描述")}
          </DialogDescription>

          {isEditingTask && (
            <div className="space-y-4">
              <div>
                <Label className="text-sm text-gray-300">任务描述</Label>
                <Textarea
                  value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  className="bg-[#0f172a] border-[#475569] text-white mt-1"
                  placeholder="任务描述（可选）"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm text-gray-300">优先级</Label>
                  <Select
                    value={taskForm.priority}
                    onValueChange={(value) => setTaskForm({ ...taskForm, priority: value as Priority })}
                  >
                    <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1e293b] border-[#475569]">
                      <SelectItem value="urgent">紧急</SelectItem>
                      <SelectItem value="high">高</SelectItem>
                      <SelectItem value="medium">中</SelectItem>
                      <SelectItem value="low">低</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-sm text-gray-300">状态</Label>
                  <Select
                    value={taskForm.status}
                    onValueChange={(value) => setTaskForm({ ...taskForm, status: value as TaskStatus })}
                  >
                    <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1e293b] border-[#475569]">
                      <SelectItem value="planning">规划中</SelectItem>
                      <SelectItem value="todo">待办</SelectItem>
                      <SelectItem value="in_progress">进行中</SelectItem>
                      <SelectItem value="done">已完成</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
        </DialogHeader>

        {/* 任务信息 */}
        <div className="py-4 border-b border-gray-700">
          {isEditingTask ? (
            <div className="space-y-4">
              {/* 责任人管理区域 */}
              <div>
                <Label className="text-sm text-gray-300 mb-2 block">任务负责人</Label>
                <SimpleAssigneeSelector
                  projectId={task.project_id || ''}
                  assignedTo={taskForm.assigned_to}
                  onChange={(userId) => setTaskForm({ ...taskForm, assigned_to: userId })}
                />
              </div>

              {/* 日期和工时信息 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm text-gray-300">完成日期</Label>
                  <Input
                    type="date"
                    value={taskForm.due_date}
                    onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                    className="bg-[#0f172a] border-[#475569] text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm text-gray-300">开始日期</Label>
                  <Input
                    type="date"
                    value={taskForm.start_date}
                    onChange={(e) => setTaskForm({ ...taskForm, start_date: e.target.value })}
                    className="bg-[#0f172a] border-[#475569] text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm text-gray-300">预估工时</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.5"
                    value={taskForm.estimated_hours}
                    onChange={(e) => setTaskForm({ ...taskForm, estimated_hours: Number(e.target.value) })}
                    className="bg-[#0f172a] border-[#475569] text-white mt-1"
                    placeholder="小时"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 责任人显示 */}
              <div>
                <Label className="text-sm text-gray-300 mb-2 block">任务负责人</Label>
                <SimpleAssigneeSelector
                  projectId={task.project_id || ''}
                  assignedTo={task.assigned_to}
                  onChange={(userId) => {
                    // 在只读模式下也允许快速修改负责人
                    handleUpdateTask({ assigned_to: userId });
                  }}
                />
              </div>

              {/* 日期和工时信息 */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-400">完成日期:</span>
                  <span>{task.due_date || "未设置"}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-400">预估工时:</span>
                  <span>{task.estimated_hours || 0} 小时</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Target className="h-4 w-4 text-gray-400" />
                  <span className="text-gray-400">实际工时:</span>
                  <span>{task.actual_hours || 0} 小时</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 时间跟踪按钮 */}
        <div className="flex gap-2">
          <Button
            onClick={() => setShowTimeTracker(!showTimeTracker)}
            variant="outline"
            className="flex-1"
          >
            <Play className="h-4 w-4 mr-2" />
            {showTimeTracker ? "隐藏时间跟踪" : "开始时间跟踪"}
          </Button>
          <Button
            onClick={() => setActiveTab(activeTab === "subtasks" ? "time-entries" : "subtasks")}
            variant="outline"
            className="flex-1"
          >
            <History className="h-4 w-4 mr-2" />
            {activeTab === "subtasks" ? "查看时间记录" : "查看子任务"}
          </Button>
        </div>

        {/* 时间跟踪器 */}
        {showTimeTracker && (
          <TimeTracker
            taskId={taskId}
            taskName={task.name}
            onClose={() => {
              setShowTimeTracker(false);
              loadTaskDetails();
            }}
          />
        )}

        {/* 标签页切换 */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 bg-[#0f172a]">
            <TabsTrigger value="subtasks" className="data-[state=active]:bg-[#1e293b]">
              子任务 ({subtasks.filter(st => st.status === "done").length}/{subtasks.length})
            </TabsTrigger>
            <TabsTrigger value="notebooks" className="data-[state=active]:bg-[#1e293b]">
              记事本 ({notebooks.length})
            </TabsTrigger>
            <TabsTrigger value="time-entries" className="data-[state=active]:bg-[#1e293b]">
              时间记录
            </TabsTrigger>
          </TabsList>

          {/* 子任务内容 */}
          <TabsContent value="subtasks" className="space-y-4">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">
              子任务 ({subtasks.filter(st => st.status === "done").length}/{subtasks.length})
            </h3>
            <Button
              size="sm"
              onClick={() => setIsCreatingSubtask(true)}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              <Plus className="h-4 w-4 mr-1" />
              添加子任务
            </Button>
          </div>

          {/* 子任务进度条 */}
          {subtasks.length > 0 && (
            <div>
              <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#3b82f6] transition-all"
                  style={{
                    width: `${(subtasks.filter(st => st.status === "done").length / subtasks.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* 子任务列表 */}
          <div className="space-y-2">
            {subtasks.map((subtask: any) => (
              <div
                key={subtask.id}
                className="bg-[#0f172a] rounded-lg border border-[#475569] p-3"
              >
                {editingSubtaskId === subtask.id ? (
                  // 编辑模式
                  <div className="space-y-3">
                    <Input
                      value={subtaskForm.name}
                      onChange={(e) => setSubtaskForm({ ...subtaskForm, name: e.target.value })}
                      className="bg-[#1e293b] border-[#475569]"
                      placeholder="子任务名称"
                    />
                    <Textarea
                      value={subtaskForm.description}
                      onChange={(e) => setSubtaskForm({ ...subtaskForm, description: e.target.value })}
                      className="bg-[#1e293b] border-[#475569]"
                      placeholder="子任务描述"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleUpdateSubtask(subtask.id)}
                        className="bg-[#3b82f6] hover:bg-[#2563eb]"
                      >
                        保存
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingSubtaskId(null);
                          resetSubtaskForm();
                        }}
                      >
                        取消
                      </Button>
                    </div>
                  </div>
                ) : (
                  // 显示模式
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-2 flex-1">
                        <button
                          onClick={() => handleToggleSubtaskStatus(subtask)}
                          className="mt-0.5"
                        >
                          {getStatusIcon(subtask.status)}
                        </button>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => toggleSubtaskExpanded(subtask.id)}
                              className="hover:text-blue-400"
                            >
                              {expandedSubtasks.has(subtask.id) ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </button>
                            <span className={cn(
                              subtask.status === "done" && "line-through text-gray-500"
                            )}>
                              {subtask.name}
                            </span>
                            <Badge className={cn("text-xs", getPriorityColor(subtask.priority))}>
                              {getPriorityName(subtask.priority)}
                            </Badge>
                          </div>
                          {expandedSubtasks.has(subtask.id) && (
                            <div className="mt-2 pl-6 space-y-2">
                              {subtask.description && (
                                <p className="text-sm text-gray-400">{subtask.description}</p>
                              )}
                              <div className="flex gap-4 text-xs text-gray-500">
                                {subtask.owner && (
                                  <span>负责人: {subtask.owner}</span>
                                )}
                                {subtask.due_date && (
                                  <span>完成: {subtask.due_date}</span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => {
                            setEditingSubtaskId(subtask.id);
                            setSubtaskForm({
                              name: subtask.name,
                              description: subtask.description || "",
                              status: subtask.status,
                              priority: subtask.priority,
                              owner: subtask.owner || "",
                              start_date: subtask.start_date || "",
                              due_date: subtask.due_date || "",
                            });
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-red-400 hover:text-red-500"
                          onClick={() => handleDeleteSubtask(subtask.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* 创建子任务表单 */}
            {isCreatingSubtask && (
              <div className="bg-[#0f172a] rounded-lg border border-[#475569] p-3 space-y-3">
                <Input
                  value={subtaskForm.name}
                  onChange={(e) => setSubtaskForm({ ...subtaskForm, name: e.target.value })}
                  className="bg-[#1e293b] border-[#475569]"
                  placeholder="子任务名称"
                  autoFocus
                />
                <Textarea
                  value={subtaskForm.description}
                  onChange={(e) => setSubtaskForm({ ...subtaskForm, description: e.target.value })}
                  className="bg-[#1e293b] border-[#475569]"
                  placeholder="子任务描述（可选）"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={subtaskForm.priority}
                    onValueChange={(value) => setSubtaskForm({ ...subtaskForm, priority: value as Priority })}
                  >
                    <SelectTrigger className="bg-[#1e293b] border-[#475569]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1e293b] border-[#475569]">
                      <SelectItem value="urgent">紧急</SelectItem>
                      <SelectItem value="high">高</SelectItem>
                      <SelectItem value="medium">中</SelectItem>
                      <SelectItem value="low">低</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    value={subtaskForm.owner}
                    onChange={(e) => setSubtaskForm({ ...subtaskForm, owner: e.target.value })}
                    className="bg-[#1e293b] border-[#475569]"
                    placeholder="负责人"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleCreateSubtask}
                    disabled={!subtaskForm.name}
                    className="bg-[#3b82f6] hover:bg-[#2563eb]"
                  >
                    创建
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setIsCreatingSubtask(false);
                      resetSubtaskForm();
                    }}
                  >
                    取消
                  </Button>
                </div>
              </div>
            )}

            {subtasks.length === 0 && !isCreatingSubtask && (
              <div className="text-center py-8 text-gray-400">
                <p>暂无子任务</p>
              </div>
            )}
          </div>
            </div>
          </TabsContent>

          {/* 记事本内容 */}
          <TabsContent value="notebooks" className="space-y-4">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">
                  任务记事本 ({notebooks.length})
                </h3>
                <Button
                  size="sm"
                  onClick={() => setTemplateSelectorOpen(true)}
                  className="bg-[#3b82f6] hover:bg-[#2563eb]"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  新建记事本
                </Button>
              </div>

              {/* 记事本列表 */}
              {notebooks.length > 0 ? (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3 pr-4">
                    {notebooks.map((notebook: any) => (
                      <div
                        key={notebook.id}
                        className="bg-[#0f172a] rounded-lg border border-[#475569] p-4 hover:bg-[#1e293b] transition-colors cursor-pointer"
                        onClick={() => router.push(`/notebooks/${notebook.id}`)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3 flex-1">
                            <FileText className="h-5 w-5 text-[#3b82f6] mt-1" />
                            <div className="flex-1">
                              <h4 className="font-medium text-white mb-1">
                                {notebook.title}
                              </h4>
                              {notebook.type && (
                                <Badge variant="secondary" className="mb-2">
                                  {notebook.type}
                                </Badge>
                              )}
                              {notebook.content && (
                                <p className="text-sm text-gray-400 line-clamp-2">
                                  {notebook.content.substring(0, 150)}...
                                </p>
                              )}
                              <p className="text-xs text-gray-500 mt-2">
                                更新于 {format(new Date(notebook.updated_at), 'PPP HH:mm', { locale: zhCN })}
                              </p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/notebooks/${notebook.id}`);
                            }}
                            className="text-gray-400 hover:text-white"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-12">
                  <FileText className="h-12 w-12 text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-400">
                    暂无记事本
                  </p>
                  <p className="text-sm text-gray-500 mt-2">
                    点击上方按钮创建任务相关的记事本
                  </p>
                </div>
              )}
            </div>

            {/* 模板选择器 */}
            <TemplateSelector
              open={templateSelectorOpen}
              onClose={() => {
                setTemplateSelectorOpen(false);
                fetchNotebooks();
              }}
              onSelect={() => {
                setTemplateSelectorOpen(false);
                fetchNotebooks();
              }}
              taskId={taskId}
            />
          </TabsContent>

          {/* 时间记录内容 */}
          <TabsContent value="time-entries">
            <TimeEntriesList taskId={taskId} limit={20} />
          </TabsContent>
        </Tabs>
      </DialogContent>

      {/* 任务转移对话框 */}
      {task && (
        <TaskTransferDialog
          open={transferDialogOpen}
          onOpenChange={setTransferDialogOpen}
          task={task}
          onTransferSuccess={() => {
            loadTaskDetails();
            onUpdate?.();
          }}
        />
      )}
    </Dialog>
  );
}