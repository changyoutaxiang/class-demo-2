"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  ChevronLeft,
  Clock,
  CheckCircle2,
  AlertCircle,
  Pause,
  XCircle,
  MoreVertical,
  Edit,
  Trash2,
  ChevronDown,
  ChevronRight,
  User,
  Calendar,
  Target,
  Link2,
  BookOpen,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TaskStatus, TaskPriority } from "@/types/database";
import { toast } from "sonner";
import Link from "next/link";
import { getProject } from "@/lib/services/projects";
import { taskService } from "@/lib/services/tasks";
import { subtaskService } from "@/lib/services/subtasks";
import { Task, Subtask } from "@/types";
import { DependencyManager } from "@/components/subtask/dependency-manager";
import { TimeTracker } from "@/components/time/time-tracker";
import { TimeStats } from "@/components/time/time-stats";
import { ProjectDecomposeDialog } from "@/components/ai/project-decompose-dialog";
import { ProgressAnalysis } from "@/components/ai/progress-analysis";
import { AIAssistant } from "@/components/ai/ai-assistant";
import { Brain, Sparkles } from "lucide-react";

// 项目详情页面 - 显示任务列表
export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  
  const [project, setProject] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [expandedTasks, setExpandedTasks] = useState<string[]>([]);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isEditTaskOpen, setIsEditTaskOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [isCreateSubtaskOpen, setIsCreateSubtaskOpen] = useState(false);
  const [parentTaskId, setParentTaskId] = useState<string>("");

  // 依赖管理相关状态
  const [isDependencyOpen, setIsDependencyOpen] = useState(false);
  const [selectedSubtaskForDep, setSelectedSubtaskForDep] = useState<any>(null);
  const [currentTaskSubtasks, setCurrentTaskSubtasks] = useState<any[]>([]);

  // AI分解相关状态
  const [isAIDecomposeOpen, setIsAIDecomposeOpen] = useState(false);
  
  // 任务表单数据
  const [taskFormData, setTaskFormData] = useState({
    title: "",
    description: "",
    status: "todo" as TaskStatus,
    priority: "medium" as TaskPriority,
    assignee: "",
    start_date: "",
    due_date: "",
    estimated_hours: "",
  });

  // 子任务表单数据
  const [subtaskFormData, setSubtaskFormData] = useState({
    title: "",
    description: "",
    status: "todo" as TaskStatus,
    assignee: "",
    estimated_hours: "",
  });

  // ✅ 使用useCallback优化数据加载函数
  const loadData = useCallback(async () => {
    try {
      // 加载项目数据
      const projectData = await getProject(projectId);
      if (projectData) {
        // 计算项目进度
        const tasks = projectData.tasks || [];
        const totalTasks = tasks.length;
        const completedTasks = tasks.filter((t: any) => t.status === 'done').length;
        const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        setProject({
          ...projectData,
          group_name: projectData.project_groups?.name || '',
          progress,
          end_date: projectData.estimated_end_date,
        });

        // 设置任务数据
        const formattedTasks = tasks.map((task: any) => ({
          ...task,
          title: task.name,  // 映射 name 到 title
          assignee: task.owner,  // 映射 owner 到 assignee
          progress: task.subtasks ?
            Math.round((task.subtasks.filter((st: any) => st.status === 'done').length / task.subtasks.length) * 100) : 0,
          subtasks: task.subtasks?.map((st: any) => ({
            ...st,
            title: st.name,
            assignee: st.owner,
          })) || [],
        }));
        setTasks(formattedTasks);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
      toast.error('加载数据失败');
    }
  }, [projectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ✅ 使用useCallback优化任务展开状态切换
  const toggleTaskExpansion = useCallback((taskId: string) => {
    setExpandedTasks(prev =>
      prev.includes(taskId)
        ? prev.filter(id => id !== taskId)
        : [...prev, taskId]
    );
  }, []);

  // ✅ 使用useMemo缓存状态和优先级映射函数,避免每次渲染都重新创建
  const statusHelpers = useMemo(() => ({
    getStatusIcon: (status: string) => {
      const icons: Record<string, any> = {
        planning: Clock,
        todo: AlertCircle,
        in_progress: Target,
        done: CheckCircle2,
        blocked: XCircle,
        pending: Pause,
      };
      const Icon = icons[status] || Clock;
      return <Icon className="h-4 w-4" />;
    },
    getStatusColor: (status: string) => {
      const colors: Record<string, string> = {
        planning: "text-gray-500 bg-gray-500/10",
        todo: "text-yellow-500 bg-yellow-500/10",
        in_progress: "text-blue-500 bg-blue-500/10",
        done: "text-green-500 bg-green-500/10",
        blocked: "text-red-500 bg-red-500/10",
        pending: "text-orange-500 bg-orange-500/10",
      };
      return colors[status] || "text-gray-500 bg-gray-500/10";
    },
    getStatusName: (status: string) => {
      const names: Record<string, string> = {
        planning: "规划中",
        todo: "待办",
        in_progress: "进行中",
        done: "已完成",
        blocked: "阻塞中",
        pending: "搁置中",
      };
      return names[status] || status;
    },
    getPriorityColor: (priority: string) => {
      const colors: Record<string, string> = {
        urgent: "text-red-500 bg-red-500/10",
        high: "text-orange-500 bg-orange-500/10",
        medium: "text-blue-500 bg-blue-500/10",
        low: "text-gray-500 bg-gray-500/10",
      };
      return colors[priority] || "text-gray-500";
    },
  }), []);

  // ✅ 使用useCallback优化任务创建
  const handleCreateTask = useCallback(async () => {
    try {
      if (!taskFormData.title) {
        toast.error('请输入任务标题');
        return;
      }

      await taskService.createTask({
        project_id: projectId,
        name: taskFormData.title,
        description: taskFormData.description,
        status: taskFormData.status,
        priority: taskFormData.priority,
        owner: taskFormData.assignee,
        start_date: taskFormData.start_date || undefined,
        due_date: taskFormData.due_date || undefined,
        estimated_hours: taskFormData.estimated_hours ? parseInt(taskFormData.estimated_hours) : undefined,
      });

      toast.success("任务创建成功");
      setIsCreateTaskOpen(false);
      resetTaskForm();

      // 重新加载数据
      await loadData();
    } catch (error) {
      console.error('创建任务失败:', error);
      toast.error('创建任务失败');
    }
  }, [taskFormData, projectId, loadData]);

  // ✅ 使用useCallback优化任务编辑
  const handleEditTask = useCallback(async () => {
    try {
      if (!selectedTask || !taskFormData.title) {
        toast.error('请输入任务标题');
        return;
      }

      await taskService.updateTask(selectedTask.id, {
        name: taskFormData.title,
        description: taskFormData.description,
        status: taskFormData.status,
        priority: taskFormData.priority,
        owner: taskFormData.assignee,
        start_date: taskFormData.start_date || undefined,
        due_date: taskFormData.due_date || undefined,
        estimated_hours: taskFormData.estimated_hours ? parseInt(taskFormData.estimated_hours) : undefined,
      });

      toast.success("任务更新成功");
      setIsEditTaskOpen(false);
      setSelectedTask(null);
      resetTaskForm();

      // 重新加载数据
      await loadData();
    } catch (error) {
      console.error('更新任务失败:', error);
      toast.error('更新任务失败');
    }
  }, [selectedTask, taskFormData, loadData]);

  // ✅ 使用useCallback优化任务删除
  const handleDeleteTask = useCallback(async (taskId: string) => {
    try {
      if (confirm('确定要删除这个任务吗？')) {
        await taskService.deleteTask(taskId);
        toast.success("任务删除成功");

        // 重新加载数据
        await loadData();
      }
    } catch (error) {
      console.error('删除任务失败:', error);
      toast.error('删除任务失败');
    }
  }, [loadData]);

  // 创建子任务
  const handleCreateSubtask = async () => {
    try {
      if (!subtaskFormData.title || !parentTaskId) {
        toast.error('请输入子任务标题');
        return;
      }

      await subtaskService.createSubtask({
        task_id: parentTaskId,
        name: subtaskFormData.title,
        description: subtaskFormData.description,
        status: subtaskFormData.status,
        owner: subtaskFormData.assignee,
        estimated_hours: subtaskFormData.estimated_hours ? parseInt(subtaskFormData.estimated_hours) : undefined,
      });

      toast.success("子任务创建成功");
      setIsCreateSubtaskOpen(false);
      resetSubtaskForm();

      // 重新加载数据
      await loadData();
    } catch (error) {
      console.error('创建子任务失败:', error);
      toast.error('创建子任务失败');
    }
  };

  // ✅ 使用useCallback优化表单重置
  const resetTaskForm = useCallback(() => {
    setTaskFormData({
      title: "",
      description: "",
      status: "todo",
      priority: "medium",
      assignee: "",
      start_date: "",
      due_date: "",
      estimated_hours: "",
    });
  }, []);

  // ✅ 使用useCallback优化子任务表单重置
  const resetSubtaskForm = useCallback(() => {
    setSubtaskFormData({
      title: "",
      description: "",
      status: "todo",
      assignee: "",
      estimated_hours: "",
    });
  }, []);

  // 打开编辑任务对话框
  const openEditTaskDialog = (task: any) => {
    setSelectedTask(task);
    setTaskFormData({
      title: task.title,
      description: task.description || "",
      status: task.status,
      priority: task.priority,
      assignee: task.assignee || "",
      start_date: task.start_date || "",
      due_date: task.due_date || "",
      estimated_hours: task.estimated_hours || "",
    });
    setIsEditTaskOpen(true);
  };

  // 打开创建子任务对话框
  const openCreateSubtaskDialog = (taskId: string) => {
    setParentTaskId(taskId);
    resetSubtaskForm();
    setIsCreateSubtaskOpen(true);
  };

  // 编辑子任务相关状态和函数
  const [isEditSubtaskOpen, setIsEditSubtaskOpen] = useState(false);
  const [selectedSubtask, setSelectedSubtask] = useState<any>(null);

  // 打开编辑子任务对话框
  const handleEditSubtask = (subtask: any) => {
    setSelectedSubtask(subtask);
    setSubtaskFormData({
      title: subtask.title || subtask.name,
      description: subtask.description || '',
      status: subtask.status,
      assignee: subtask.assignee || subtask.owner || '',
      estimated_hours: subtask.estimated_hours?.toString() || '',
    });
    setIsEditSubtaskOpen(true);
  };

  // 更新子任务
  const handleUpdateSubtask = async () => {
    try {
      if (!selectedSubtask || !subtaskFormData.title) {
        toast.error('请输入子任务标题');
        return;
      }

      await subtaskService.updateSubtask(selectedSubtask.id, {
        name: subtaskFormData.title,
        description: subtaskFormData.description,
        status: subtaskFormData.status,
        owner: subtaskFormData.assignee,
        estimated_hours: subtaskFormData.estimated_hours ? parseInt(subtaskFormData.estimated_hours) : undefined,
      });

      toast.success('子任务更新成功');
      setIsEditSubtaskOpen(false);
      setSelectedSubtask(null);
      resetSubtaskForm();

      // 重新加载数据
      await loadData();
    } catch (error) {
      console.error('更新子任务失败:', error);
      toast.error('更新子任务失败');
    }
  };

  // 删除子任务
  const handleDeleteSubtask = async (subtaskId: string) => {
    try {
      if (confirm('确定要删除这个子任务吗？')) {
        await subtaskService.deleteSubtask(subtaskId);
        toast.success('子任务删除成功');

        // 重新加载数据
        await loadData();
      }
    } catch (error) {
      console.error('删除子任务失败:', error);
      toast.error('删除子任务失败');
    }
  };

  // 升级子任务为任务
  const handlePromoteSubtask = async (subtaskId: string) => {
    try {
      if (confirm('确定要将此子任务升级为独立任务吗？')) {
        await subtaskService.promoteToTask(subtaskId, projectId);
        toast.success('子任务已升级为任务');

        // 重新加载数据
        await loadData();
      }
    } catch (error) {
      console.error('升级子任务失败:', error);
      toast.error('升级子任务失败');
    }
  };

  // 处理AI分解结果
  const handleAIDecomposeConfirm = async (decomposition: any) => {
    try {
      // 批量创建任务和子任务
      for (const task of decomposition.tasks) {
        // 创建任务
        const newTask = await taskService.createTask({
          project_id: projectId,
          name: task.name,
          description: task.description,
          status: 'todo',
          priority: task.priority,
          estimated_hours: task.estimated_hours,
          owner: project.owner || '',
          position: tasks.length,
        });

        // 创建子任务
        if (task.subtasks && task.subtasks.length > 0 && newTask) {
          for (const subtask of task.subtasks) {
            await subtaskService.createSubtask({
              task_id: newTask.id,
              name: subtask.name,
              description: subtask.description,
              status: 'todo',
              priority: subtask.priority,
              estimated_hours: subtask.estimated_hours,
              owner: project.owner || '',
              position: 0,
            });
          }
        }
      }

      toast.success(`成功创建 ${decomposition.tasks.length} 个任务`);
      setIsAIDecomposeOpen(false);

      // 重新加载数据
      await loadData();
    } catch (error) {
      console.error('创建任务失败:', error);
      toast.error('创建任务失败，请重试');
    }
  };

  if (!project) {
    return <div className="text-white">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      {/* 页面标题栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.back()}
            className="text-gray-400 hover:text-white hover:bg-[#475569]"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div>
            <h2 className="text-3xl font-bold text-white">{project.name}</h2>
            <p className="text-gray-400 mt-1">{project.description}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/notebooks?project_id=${projectId}`}>
            <Button
              variant="outline"
              className="border-[#475569] text-gray-300 hover:bg-[#475569] hover:text-white"
            >
              <BookOpen className="h-4 w-4 mr-2" />
              项目记事本
            </Button>
          </Link>
          <Link href={`/kanban?projectId=${projectId}`}>
            <Button
              variant="outline"
              className="border-[#475569] text-gray-300 hover:bg-[#475569] hover:text-white"
            >
              <Target className="h-4 w-4 mr-2" />
              查看看板
            </Button>
          </Link>
          <Button
            onClick={() => setIsAIDecomposeOpen(true)}
            variant="outline"
            className="border-[#475569] text-gray-300 hover:bg-[#475569] hover:text-white"
          >
            <Brain className="h-4 w-4 mr-2" />
            AI分解
          </Button>
          <Button
            onClick={() => setIsCreateTaskOpen(true)}
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            新建任务
          </Button>
        </div>
      </div>

      {/* 项目信息卡片 */}
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardContent className="p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-gray-400">项目组</p>
              <p className="text-white font-medium">{project.group_name}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-gray-400">状态</p>
              <Badge className={getStatusColor(project.status)}>
                {getStatusName(project.status)}
              </Badge>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-gray-400">优先级</p>
              <Badge className={getPriorityColor(project.priority)}>
                {project.priority === "urgent" ? "紧急" :
                 project.priority === "high" ? "高" :
                 project.priority === "medium" ? "中" : "低"}
              </Badge>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-gray-400">进度</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-[#0f172a] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#3b82f6] transition-all"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>
                <span className="text-white text-sm">{project.progress}%</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
            <div className="space-y-1">
              <p className="text-sm text-gray-400">负责人</p>
              <p className="text-white font-medium">{project.owner}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-gray-400">开始日期</p>
              <p className="text-white font-medium">{project.start_date}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-gray-400">结束日期</p>
              <p className="text-white font-medium">{project.end_date}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI进度分析 */}
      <ProgressAnalysis projectId={projectId} projectName={project.name} />

      {/* AI助手 */}
      <AIAssistant projectId={projectId} />

      {/* 任务列表 */}
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white">任务列表</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {tasks.map((task) => (
            <div key={task.id} className="border border-[#475569] rounded-lg overflow-hidden">
              {/* 任务主体 */}
              <div className="p-4 bg-[#0f172a] hover:bg-[#475569]/20 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <button
                      onClick={() => toggleTaskExpansion(task.id)}
                      className="text-gray-400 hover:text-white transition-colors"
                    >
                      {expandedTasks.includes(task.id) ? (
                        <ChevronDown className="h-5 w-5" />
                      ) : (
                        <ChevronRight className="h-5 w-5" />
                      )}
                    </button>
                    <Badge className={getStatusColor(task.status)}>
                      {getStatusIcon(task.status)}
                      <span className="ml-1">{getStatusName(task.status)}</span>
                    </Badge>
                    <h3 className="text-white font-medium">{task.title}</h3>
                    <Badge className={getPriorityColor(task.priority)}>
                      {task.priority === "urgent" ? "紧急" :
                       task.priority === "high" ? "高" :
                       task.priority === "medium" ? "中" : "低"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 text-sm text-gray-400">
                      <User className="h-4 w-4" />
                      <span>{task.assignee}</span>
                    </div>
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
                          onClick={() => openEditTaskDialog(task)}
                          className="text-white hover:bg-[#475569]"
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          编辑任务
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => router.push(`/notebooks?task_id=${task.id}`)}
                          className="text-white hover:bg-[#475569]"
                        >
                          <BookOpen className="h-4 w-4 mr-2" />
                          任务记事本
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => openCreateSubtaskDialog(task.id)}
                          className="text-white hover:bg-[#475569]"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          添加子任务
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleDeleteTask(task.id)}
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
              {expandedTasks.includes(task.id) && (
                <div className="border-t border-[#475569] bg-[#0f172a]/50">
                  {/* 时间跟踪区域 */}
                  <div className="p-4 border-b border-[#475569]/50">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <TimeTracker
                        taskId={task.id}
                        taskName={task.title}
                        onTimeRecorded={(minutes) => {
                          toast.success(`记录了 ${minutes} 分钟`);
                          loadData(); // 刷新数据以更新时间统计
                        }}
                      />
                      <TimeStats taskId={task.id} />
                    </div>
                  </div>

                  {/* 子任务列表 */}
                  {task.subtasks && task.subtasks.length > 0 && (
                    <div>
                  {task.subtasks.map((subtask: any) => (
                    <div
                      key={subtask.id}
                      className="pl-12 pr-4 py-3 border-b border-[#475569]/50 last:border-b-0 hover:bg-[#475569]/10 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Badge className={`${getStatusColor(subtask.status)} text-xs`}>
                            {getStatusIcon(subtask.status)}
                            <span className="ml-1">{getStatusName(subtask.status)}</span>
                          </Badge>
                          <span className="text-white text-sm">{subtask.title}</span>
                          {subtask.dependencies && subtask.dependencies.length > 0 && (
                            <Link2 className="h-3 w-3 text-purple-400" title="有依赖关系" />
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-2 text-xs text-gray-400">
                            <User className="h-3 w-3" />
                            <span>{subtask.assignee}</span>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-gray-400 hover:text-white">
                                <MoreVertical className="h-3 w-3" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                              <DropdownMenuItem
                                onClick={() => handleEditSubtask(subtask)}
                                className="text-white hover:bg-[#475569]">
                                <Edit className="h-4 w-4 mr-2" />
                                编辑
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleDeleteSubtask(subtask.id)}
                                className="text-red-400 hover:bg-[#475569]">
                                <Trash2 className="h-4 w-4 mr-2" />
                                删除
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handlePromoteSubtask(subtask.id)}
                                className="text-blue-400 hover:bg-[#475569]">
                                <Target className="h-4 w-4 mr-2" />
                                升级为任务
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedSubtaskForDep(subtask);
                                  setCurrentTaskSubtasks(task.subtasks || []);
                                  setIsDependencyOpen(true);
                                }}
                                className="text-purple-400 hover:bg-[#475569]">
                                <Link2 className="h-4 w-4 mr-2" />
                                管理依赖
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </div>
                  ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          
          {tasks.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-400">暂无任务</p>
              <Button
                onClick={() => setIsCreateTaskOpen(true)}
                variant="outline"
                className="mt-4 border-[#475569] text-gray-300 hover:bg-[#475569]"
              >
                <Plus className="h-4 w-4 mr-2" />
                创建第一个任务
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 创建任务对话框 */}
      <Dialog open={isCreateTaskOpen} onOpenChange={setIsCreateTaskOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>创建新任务</DialogTitle>
            <DialogDescription className="text-gray-400">
              为项目添加新任务
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="task-title">任务标题</Label>
              <Input
                id="task-title"
                value={taskFormData.title}
                onChange={(e) => setTaskFormData({ ...taskFormData, title: e.target.value })}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-description">任务描述</Label>
              <Textarea
                id="task-description"
                value={taskFormData.description}
                onChange={(e) => setTaskFormData({ ...taskFormData, description: e.target.value })}
                className="bg-[#0f172a] border-[#475569] min-h-[100px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="task-status">状态</Label>
                <Select
                  value={taskFormData.status}
                  onValueChange={(value) => setTaskFormData({ ...taskFormData, status: value as TaskStatus })}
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
              <div className="space-y-2">
                <Label htmlFor="task-priority">优先级</Label>
                <Select
                  value={taskFormData.priority}
                  onValueChange={(value) => setTaskFormData({ ...taskFormData, priority: value as TaskPriority })}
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
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="task-assignee">负责人</Label>
                <Input
                  id="task-assignee"
                  value={taskFormData.assignee}
                  onChange={(e) => setTaskFormData({ ...taskFormData, assignee: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                  placeholder="输入负责人姓名"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-hours">预估工时（小时）</Label>
                <Input
                  id="task-hours"
                  type="number"
                  value={taskFormData.estimated_hours}
                  onChange={(e) => setTaskFormData({ ...taskFormData, estimated_hours: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                  placeholder="8"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="task-start">开始日期</Label>
                <Input
                  id="task-start"
                  type="date"
                  value={taskFormData.start_date}
                  onChange={(e) => setTaskFormData({ ...taskFormData, start_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-due">截止日期</Label>
                <Input
                  id="task-due"
                  type="date"
                  value={taskFormData.due_date}
                  onChange={(e) => setTaskFormData({ ...taskFormData, due_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateTaskOpen(false)}
              className="border-[#475569] text-gray-300 hover:bg-[#475569]"
            >
              取消
            </Button>
            <Button
              onClick={handleCreateTask}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 编辑任务对话框 - 复用创建对话框的结构 */}
      <Dialog open={isEditTaskOpen} onOpenChange={setIsEditTaskOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>编辑任务</DialogTitle>
            <DialogDescription className="text-gray-400">
              修改任务信息
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {/* 复用创建对话框的表单字段 */}
            <div className="space-y-2">
              <Label>任务标题</Label>
              <Input
                value={taskFormData.title}
                onChange={(e) => setTaskFormData({ ...taskFormData, title: e.target.value })}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="space-y-2">
              <Label>任务描述</Label>
              <Textarea
                value={taskFormData.description}
                onChange={(e) => setTaskFormData({ ...taskFormData, description: e.target.value })}
                className="bg-[#0f172a] border-[#475569] min-h-[100px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>状态</Label>
                <Select
                  value={taskFormData.status}
                  onValueChange={(value) => setTaskFormData({ ...taskFormData, status: value as TaskStatus })}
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
              <div className="space-y-2">
                <Label>优先级</Label>
                <Select
                  value={taskFormData.priority}
                  onValueChange={(value) => setTaskFormData({ ...taskFormData, priority: value as TaskPriority })}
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
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>负责人</Label>
                <Input
                  value={taskFormData.assignee}
                  onChange={(e) => setTaskFormData({ ...taskFormData, assignee: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                  placeholder="输入负责人姓名"
                />
              </div>
              <div className="space-y-2">
                <Label>预估工时（小时）</Label>
                <Input
                  type="number"
                  value={taskFormData.estimated_hours}
                  onChange={(e) => setTaskFormData({ ...taskFormData, estimated_hours: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                  placeholder="8"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>开始日期</Label>
                <Input
                  type="date"
                  value={taskFormData.start_date}
                  onChange={(e) => setTaskFormData({ ...taskFormData, start_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label>截止日期</Label>
                <Input
                  type="date"
                  value={taskFormData.due_date}
                  onChange={(e) => setTaskFormData({ ...taskFormData, due_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsEditTaskOpen(false)}
              className="border-[#475569] text-gray-300 hover:bg-[#475569]"
            >
              取消
            </Button>
            <Button
              onClick={handleEditTask}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 编辑子任务对话框 */}
      <Dialog open={isEditSubtaskOpen} onOpenChange={setIsEditSubtaskOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white">
          <DialogHeader>
            <DialogTitle>编辑子任务</DialogTitle>
            <DialogDescription className="text-gray-400">
              修改子任务信息
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label>子任务标题</Label>
              <Input
                value={subtaskFormData.title}
                onChange={(e) => setSubtaskFormData({ ...subtaskFormData, title: e.target.value })}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="space-y-2">
              <Label>描述</Label>
              <Textarea
                value={subtaskFormData.description}
                onChange={(e) => setSubtaskFormData({ ...subtaskFormData, description: e.target.value })}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>状态</Label>
                <Select
                  value={subtaskFormData.status}
                  onValueChange={(value) => setSubtaskFormData({ ...subtaskFormData, status: value as TaskStatus })}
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
              <div className="space-y-2">
                <Label>负责人</Label>
                <Input
                  value={subtaskFormData.assignee}
                  onChange={(e) => setSubtaskFormData({ ...subtaskFormData, assignee: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>预估工时（小时）</Label>
              <Input
                type="number"
                value={subtaskFormData.estimated_hours}
                onChange={(e) => setSubtaskFormData({ ...subtaskFormData, estimated_hours: e.target.value })}
                className="bg-[#0f172a] border-[#475569]"
                placeholder="4"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsEditSubtaskOpen(false);
                setSelectedSubtask(null);
                resetSubtaskForm();
              }}
              className="border-[#475569] text-gray-300 hover:bg-[#475569]"
            >
              取消
            </Button>
            <Button
              onClick={handleUpdateSubtask}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 创建子任务对话框 */}
      <Dialog open={isCreateSubtaskOpen} onOpenChange={setIsCreateSubtaskOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white">
          <DialogHeader>
            <DialogTitle>创建子任务</DialogTitle>
            <DialogDescription className="text-gray-400">
              为任务添加子任务
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label>子任务标题</Label>
              <Input
                value={subtaskFormData.title}
                onChange={(e) => setSubtaskFormData({ ...subtaskFormData, title: e.target.value })}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="space-y-2">
              <Label>描述</Label>
              <Textarea
                value={subtaskFormData.description}
                onChange={(e) => setSubtaskFormData({ ...subtaskFormData, description: e.target.value })}
                className="bg-[#0f172a] border-[#475569]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>状态</Label>
                <Select
                  value={subtaskFormData.status}
                  onValueChange={(value) => setSubtaskFormData({ ...subtaskFormData, status: value as TaskStatus })}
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
              <div className="space-y-2">
                <Label>负责人</Label>
                <Input
                  value={subtaskFormData.assignee}
                  onChange={(e) => setSubtaskFormData({ ...subtaskFormData, assignee: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>预估工时（小时）</Label>
              <Input
                type="number"
                value={subtaskFormData.estimated_hours}
                onChange={(e) => setSubtaskFormData({ ...subtaskFormData, estimated_hours: e.target.value })}
                className="bg-[#0f172a] border-[#475569]"
                placeholder="4"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateSubtaskOpen(false)}
              className="border-[#475569] text-gray-300 hover:bg-[#475569]"
            >
              取消
            </Button>
            <Button
              onClick={handleCreateSubtask}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 子任务依赖管理对话框 */}
      {selectedSubtaskForDep && (
        <DependencyManager
          open={isDependencyOpen}
          onOpenChange={setIsDependencyOpen}
          subtask={selectedSubtaskForDep}
          allSubtasks={currentTaskSubtasks}
        />
      )}

      {/* AI项目分解对话框 */}
      <ProjectDecomposeDialog
        open={isAIDecomposeOpen}
        onOpenChange={setIsAIDecomposeOpen}
        onConfirm={handleAIDecomposeConfirm}
        projectName={project.name}
        projectDescription={project.description || ''}
        projectGoals={project.goals || ''}
      />
    </div>
  );
}