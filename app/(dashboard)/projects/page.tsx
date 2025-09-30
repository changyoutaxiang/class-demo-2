"use client";

import { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus,
  Search,
  ChevronRight,
  MoreVertical,
  Calendar,
  Users,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  Clock,
  Edit,
  Trash2,
  FolderOpen,
  Loader2,
  Maximize2,
  Minimize2,
  Sparkles,
  DollarSign,
  BookTemplate,
} from "lucide-react";
import { NotebookButton } from "@/components/notebook/NotebookButton";
import { SmartProjectCreator } from "@/components/ai/SmartProjectCreator";
import { ProjectTemplateSelectorNew } from "@/components/project/project-template-selector-new";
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
import { Badge } from "@/components/ui/badge";
import { ProjectPriority, ProjectStatus } from "@/types/database";
import { toast } from "sonner";
import {
  getProjects,
  getProjectGroups,
  createProject,
  updateProject,
  deleteProject,
} from "@/lib/services/projects";
import { formatBudget, getBudgetUtilizationColor } from "@/lib/utils/budget";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// 内部组件
function ProjectsContent() {
  const router = useRouter();
  const [projects, setProjects] = useState<any[]>([]);
  const [projectGroups, setProjectGroups] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isSmartCreateDialogOpen, setIsSmartCreateDialogOpen] = useState(false);
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 展开/折叠状态管理
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [allExpanded, setAllExpanded] = useState(false);

  // 表单数据
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    group_id: "",
    status: "planning" as ProjectStatus,
    priority: "medium" as ProjectPriority,
    start_date: "",
    end_date: "",
    owner: "",
    budget: "", // 项目预算
    actual_cost: "", // 项目实际成本
  });

  // 加载项目组和项目数据
  useEffect(() => {
    loadData();
    loadExpandedState();
  }, []);

  // 加载展开状态
  const loadExpandedState = () => {
    const saved = localStorage.getItem("project-groups-expanded");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setExpandedGroups(new Set(parsed));
      } catch (e) {
        // 默认展开有项目的组
      }
    }
  };

  // 保存展开状态
  const saveExpandedState = (groups: Set<string>) => {
    localStorage.setItem("project-groups-expanded", JSON.stringify(Array.from(groups)));
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      // 并行加载项目组和项目
      const [groups, projectList] = await Promise.all([
        getProjectGroups(),
        getProjects(),
      ]);

      setProjectGroups(groups);
      setProjects(projectList);

      // 初始化展开状态：有项目的组默认展开
      if (expandedGroups.size === 0) {
        const groupsWithProjects = new Set(
          groups
            .filter((g: any) =>
              projectList.some((p: any) => p.project_group_id === g.id)
            )
            .map((g: any) => g.id)
        );
        setExpandedGroups(groupsWithProjects);
        saveExpandedState(groupsWithProjects);
      }
    } catch (error) {
      console.error("加载数据失败:", error);
      toast.error("加载数据失败，请刷新页面重试");
    } finally {
      setIsLoading(false);
    }
  };

  // ✅ 使用useMemo缓存项目分组计算,避免每次渲染都重新计算
  const projectsByGroup = useMemo(() => {
    const grouped: Record<string, any[]> = {};

    projectGroups.forEach((group) => {
      grouped[group.id] = projects.filter((project) => {
        const matchesGroup = project.project_group_id === group.id;
        const matchesSearch = searchQuery === "" ||
          project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          project.description?.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesGroup && matchesSearch;
      });
    });

    return grouped;
  }, [projects, projectGroups, searchQuery]);

  // ✅ 切换项目组展开状态 - 使用useCallback缓存
  const toggleGroup = useCallback((groupId: string) => {
    const newExpanded = new Set(expandedGroups);
    if (newExpanded.has(groupId)) {
      newExpanded.delete(groupId);
    } else {
      newExpanded.add(groupId);
    }
    setExpandedGroups(newExpanded);
    saveExpandedState(newExpanded);
  }, [expandedGroups]);

  // ✅ 全部展开/折叠 - 使用useCallback缓存
  const toggleAllGroups = useCallback(() => {
    if (allExpanded) {
      setExpandedGroups(new Set());
      saveExpandedState(new Set());
    } else {
      const allGroupIds = new Set(projectGroups.map(g => g.id));
      setExpandedGroups(allGroupIds);
      saveExpandedState(allGroupIds);
    }
    setAllExpanded(!allExpanded);
  }, [allExpanded, projectGroups]);

  // ✅ 状态颜色映射 - 使用useCallback缓存
  const getStatusColor = useCallback((status: string) => {
    const colors: Record<string, string> = {
      planning: "bg-gray-500",
      in_progress: "bg-blue-500",
      completed: "bg-green-500",
      on_hold: "bg-yellow-500",
      cancelled: "bg-red-500",
    };
    return colors[status] || "bg-gray-500";
  }, []);

  // ✅ 优先级颜色映射 - 使用useCallback缓存
  const getPriorityColor = useCallback((priority: string) => {
    const colors: Record<string, string> = {
      urgent: "text-red-500 bg-red-500/10 border-red-500/20",
      high: "text-orange-500 bg-orange-500/10 border-orange-500/20",
      medium: "text-blue-500 bg-blue-500/10 border-blue-500/20",
      low: "text-gray-500 bg-gray-500/10 border-gray-500/20",
    };
    return colors[priority] || "text-gray-500";
  }, []);

  // 处理创建项目
  const handleCreateProject = async () => {
    if (!formData.name || !formData.group_id) {
      toast.error("请填写必填字段");
      return;
    }

    setIsSubmitting(true);
    try {
      // 转换budget和actual_cost为数字
      // 注意：parseFloat("")返回NaN，需要特殊处理
      const budgetValue = formData.budget && formData.budget !== ""
        ? parseFloat(formData.budget)
        : undefined; // 使用undefined而不是0，让数据库使用默认值

      const actualCostValue = formData.actual_cost && formData.actual_cost !== ""
        ? parseFloat(formData.actual_cost)
        : undefined;

      const projectData = {
        ...formData,
        budget: budgetValue,
        actual_cost: actualCostValue,
      };

      console.log('创建项目前的数据处理:', {
        原始budget: formData.budget,
        转换后budget: budgetValue,
        原始actual_cost: formData.actual_cost,
        转换后actual_cost: actualCostValue
      });

      await createProject(projectData);
      toast.success("项目创建成功");
      setIsCreateDialogOpen(false);

      // 自动展开新建项目所在的组
      const newExpanded = new Set(expandedGroups);
      newExpanded.add(formData.group_id);
      setExpandedGroups(newExpanded);
      saveExpandedState(newExpanded);

      resetForm();
      await loadData();
    } catch (error) {
      console.error("创建项目失败:", error);
      toast.error("创建项目失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 处理编辑项目
  const handleEditProject = async () => {
    if (!selectedProject || !formData.name) {
      toast.error("请填写必填字段");
      return;
    }

    setIsSubmitting(true);
    try {
      // 转换budget和actual_cost为数字
      // 注意：parseFloat("")返回NaN，需要特殊处理
      const budgetValue = formData.budget && formData.budget !== ""
        ? parseFloat(formData.budget)
        : undefined;

      const actualCostValue = formData.actual_cost && formData.actual_cost !== ""
        ? parseFloat(formData.actual_cost)
        : undefined;

      const projectData = {
        ...formData,
        budget: budgetValue,
        actual_cost: actualCostValue,
      };

      console.log('更新项目前的数据处理:', {
        原始budget: formData.budget,
        转换后budget: budgetValue,
        原始actual_cost: formData.actual_cost,
        转换后actual_cost: actualCostValue
      });

      await updateProject(selectedProject.id, projectData);
      toast.success("项目更新成功");
      setIsEditDialogOpen(false);
      setSelectedProject(null);
      resetForm();
      await loadData();
    } catch (error) {
      console.error("更新项目失败:", error);
      toast.error("更新项目失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ✅ 处理删除项目 - 使用useCallback缓存
  const handleDeleteProject = useCallback(async (projectId: string) => {
    if (!confirm("确定要删除这个项目吗？")) {
      return;
    }

    try {
      await deleteProject(projectId);
      toast.success("项目删除成功");
      await loadData();
    } catch (error) {
      console.error("删除项目失败:", error);
      toast.error("删除项目失败，请重试");
    }
  }, []);

  // ✅ 重置表单 - 使用useCallback缓存
  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      description: "",
      group_id: "",
      status: "planning",
      priority: "medium",
      start_date: "",
      end_date: "",
      owner: "",
      budget: "",
      actual_cost: "",
    });
  }, []);

  // ✅ 处理智能项目创建成功 - 使用useCallback缓存
  const handleSmartProjectCreated = useCallback(async (projectId: string) => {
    toast.success("AI项目创建成功");
    setIsSmartCreateDialogOpen(false);
    await loadData();

    // 跳转到新创建的项目看板
    router.push(`/kanban?projectId=${projectId}`);
  }, [router]);

  // ✅ 处理模板项目创建成功 - 使用useCallback缓存
  const handleTemplateProjectCreated = useCallback(async (projectId: string) => {
    toast.success("模板项目创建成功");
    setIsTemplateDialogOpen(false);
    await loadData();

    // 跳转到新创建的项目看板
    router.push(`/kanban?projectId=${projectId}`);
  }, [router]);

  // ✅ 打开编辑对话框 - 使用useCallback缓存
  const openEditDialog = useCallback((project: any) => {
    setSelectedProject(project);
    setFormData({
      name: project.name,
      description: project.description || "",
      group_id: project.project_group_id,
      status: project.status,
      priority: project.priority,
      start_date: project.start_date || "",
      end_date: project.estimated_end_date || "",
      owner: project.owner || "",
      budget: project.budget ? project.budget.toString() : "",
      actual_cost: project.actual_cost ? project.actual_cost.toString() : "",
    });
    setIsEditDialogOpen(true);
  }, []);

  return (
    <div className="space-y-6">
      {/* 页面标题和操作栏 */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-white">项目管理</h2>
          <p className="text-gray-400 mt-1">管理所有项目和任务</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={toggleAllGroups}
            className="border-[#475569] text-gray-300 hover:bg-[#475569]"
            title={allExpanded ? "全部折叠" : "全部展开"}
          >
            {allExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsTemplateDialogOpen(true)}
            className="border-[#10b981] text-[#10b981] hover:bg-[#10b981] hover:text-white"
          >
            <BookTemplate className="h-4 w-4 mr-2" />
            从模板创建
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsSmartCreateDialogOpen(true)}
            className="border-[#a855f7] text-[#a855f7] hover:bg-[#a855f7] hover:text-white"
          >
            <Sparkles className="h-4 w-4 mr-2" />
            智能创建
          </Button>
          <Button
            onClick={() => setIsCreateDialogOpen(true)}
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            新建项目
          </Button>
        </div>
      </div>

      {/* 搜索栏 */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
        <Input
          type="search"
          placeholder="搜索所有项目..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 bg-[#1e293b] border-[#475569] text-white placeholder-gray-400"
        />
      </div>

      {/* 加载状态 */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 text-[#3b82f6] animate-spin" />
        </div>
      )}

      {/* 项目组列表 */}
      {!isLoading && (
        <div className="space-y-4">
          {projectGroups.map((group) => {
            const groupProjects = projectsByGroup[group.id] || [];
            const isExpanded = expandedGroups.has(group.id);
            const hasProjects = groupProjects.length > 0;

            return (
              <div key={group.id} className="bg-[#1e293b] rounded-lg border border-[#475569]">
                {/* 项目组标题栏 */}
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-[#2a3649] transition-colors"
                  onClick={() => toggleGroup(group.id)}
                >
                  <div className="flex items-center gap-3">
                    <ChevronRight
                      className={`h-5 w-5 text-gray-400 transition-transform duration-200 ${
                        isExpanded ? 'rotate-90' : ''
                      }`}
                    />
                    <h3 className="text-lg font-semibold text-white">{group.name}</h3>
                    <Badge variant="secondary" className="bg-[#475569] text-gray-300">
                      {groupProjects.length} 个项目
                    </Badge>
                  </div>
                  {group.description && (
                    <p className="text-sm text-gray-400">{group.description}</p>
                  )}
                </div>

                {/* 项目卡片区域 - 添加动画效果 */}
                <div
                  className={`overflow-hidden transition-all duration-300 ease-in-out ${
                    isExpanded ? 'max-h-none opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  <div className="border-t border-[#475569] p-4">
                    {!hasProjects ? (
                      <div className="text-center py-8">
                        <FolderOpen className="h-10 w-10 text-gray-500 mx-auto mb-3" />
                        <p className="text-gray-400 mb-3">该项目组暂无项目</p>
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFormData({ ...formData, group_id: group.id });
                            setIsCreateDialogOpen(true);
                          }}
                          className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
                        >
                          <Plus className="h-3 w-3 mr-1" />
                          在此组创建项目
                        </Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {groupProjects.map((project) => (
                          <Card
                            key={project.id}
                            className="bg-[#0f172a] border-[#475569] hover:border-[#3b82f6] transition-colors cursor-pointer"
                            onClick={() => router.push(`/kanban?projectId=${project.id}`)}
                          >
                            <CardHeader className="pb-3">
                              <div className="flex justify-between items-start">
                                <div className="space-y-2">
                                  <CardTitle className="text-white hover:text-[#3b82f6] text-lg">
                                    {project.name}
                                  </CardTitle>
                                  <div className="flex items-center gap-2 mt-2">
                                    <Badge className={`${getPriorityColor(project.priority)} text-xs`}>
                                      {project.priority === "urgent" ? "紧急" :
                                       project.priority === "high" ? "高" :
                                       project.priority === "medium" ? "中" : "低"}
                                    </Badge>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1">
                                  <NotebookButton
                                    projectId={project.id}
                                    projectTitle={project.name}
                                  />
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="text-gray-400 hover:text-white"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <MoreVertical className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                                      <DropdownMenuItem
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openEditDialog(project);
                                        }}
                                        className="text-white hover:bg-[#475569]"
                                      >
                                        <Edit className="h-4 w-4 mr-2" />
                                        编辑
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteProject(project.id);
                                        }}
                                        className="text-red-400 hover:bg-[#475569]"
                                      >
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        删除
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                              <p className="text-gray-400 text-sm line-clamp-2">
                                {project.description || "暂无描述"}
                              </p>

                              {/* 进度条 */}
                              <div className="space-y-1">
                                <div className="flex justify-between text-sm">
                                  <span className="text-gray-400">进度</span>
                                  <span className="text-white">{project.progress || 0}%</span>
                                </div>
                                <div className="h-2 bg-[#1e293b] rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 transition-all"
                                    style={{ width: `${project.progress || 0}%` }}
                                  />
                                </div>
                              </div>

                              {/* 统计信息 */}
                              <div className="space-y-3 pt-2">
                                <div className="flex items-center justify-between text-sm">
                                  <div className="flex items-center gap-2">
                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                    <span className="text-gray-400">任务进度</span>
                                  </div>
                                  <span className="text-white">
                                    {project.completed_tasks || 0}/{project.task_count || 0}
                                  </span>
                                </div>

                                {/* 预算分配信息 */}
                                {project.budget && project.budget > 0 && (
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between text-sm">
                                      <div className="flex items-center gap-2">
                                        <DollarSign className="h-4 w-4 text-green-500" />
                                        <span className="text-gray-400">预算</span>
                                      </div>
                                      <span className="text-white">
                                        {formatBudget(project.budget)}
                                      </span>
                                    </div>

                                    {/* 预算使用率条 */}
                                    <div className="space-y-1">
                                      <div className="flex justify-between text-xs">
                                        <span className="text-gray-500">已分配</span>
                                        <span className={`${getBudgetUtilizationColor(project.budget_utilization || 0)}`}>
                                          {project.budget_utilization?.toFixed(1) || 0}%
                                        </span>
                                      </div>
                                      <div className="h-1.5 bg-[#1e293b] rounded-full overflow-hidden">
                                        <div
                                          className={`h-full transition-all ${
                                            (project.budget_utilization || 0) <= 50 ? 'bg-slate-400' :
                                            (project.budget_utilization || 0) <= 80 ? 'bg-slate-500' :
                                            (project.budget_utilization || 0) <= 100 ? 'bg-indigo-500' :
                                            'bg-red-500'
                                          }`}
                                          style={{ width: `${Math.min(project.budget_utilization || 0, 100)}%` }}
                                        />
                                      </div>
                                    </div>

                                    {/* 预算详情 */}
                                    <div className="flex justify-between text-xs">
                                      <div className="flex items-center gap-1">
                                        <span className="text-gray-500">已分配:</span>
                                        <span className="text-gray-300">
                                          {formatBudget(project.allocated_budget || 0)}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <span className="text-gray-500">未分配:</span>
                                        <span className="text-gray-300">
                                          {formatBudget(project.unallocated_budget || 0)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* 其他信息 */}
                                <div className="grid grid-cols-1 gap-2">
                                  {project.owner && (
                                    <div className="flex items-center gap-2 text-sm">
                                      <Users className="h-4 w-4 text-blue-500" />
                                      <span className="text-gray-400">{project.owner}</span>
                                    </div>
                                  )}
                                  {(project.start_date || project.estimated_end_date) && (
                                    <div className="flex items-center gap-2 text-sm">
                                      <Calendar className="h-4 w-4 text-gray-400" />
                                      <span className="text-gray-400">
                                        {project.estimated_end_date || project.start_date}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className={`w-2 h-2 rounded-full ${getStatusColor(project.status)}`} />
                                    <span className="text-gray-400">
                                      {project.status === "planning" ? "规划中" :
                                       project.status === "in_progress" ? "进行中" :
                                       project.status === "completed" ? "已完成" :
                                       project.status === "on_hold" ? "搁置中" : "已取消"}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 创建项目对话框 */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>创建新项目</DialogTitle>
            <DialogDescription className="text-gray-400">
              填写项目基本信息
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">项目名称</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="group">项目组</Label>
                <Select
                  value={formData.group_id}
                  onValueChange={(value) => setFormData({ ...formData, group_id: value })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue placeholder="选择项目组" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    {projectGroups.map((group) => (
                      <SelectItem key={group.id} value={group.id} className="text-white">
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">项目描述</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="bg-[#0f172a] border-[#475569] min-h-[100px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="status">状态</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value as ProjectStatus })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="planning" className="text-white">规划中</SelectItem>
                    <SelectItem value="in_progress" className="text-white">进行中</SelectItem>
                    <SelectItem value="completed" className="text-white">已完成</SelectItem>
                    <SelectItem value="on_hold" className="text-white">搁置中</SelectItem>
                    <SelectItem value="cancelled" className="text-white">已取消</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="priority">优先级</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) => setFormData({ ...formData, priority: value as ProjectPriority })}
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
                <Label htmlFor="end_date">结束日期</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="owner">负责人</Label>
                <Input
                  id="owner"
                  value={formData.owner}
                  onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="budget">项目预算 (元)</Label>
                <Input
                  id="budget"
                  type="number"
                  placeholder="0"
                  value={formData.budget}
                  onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="actual_cost">实际成本 (元)</Label>
                <Input
                  id="actual_cost"
                  type="number"
                  placeholder="0"
                  value={formData.actual_cost}
                  onChange={(e) => setFormData({ ...formData, actual_cost: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div></div>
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
              onClick={handleCreateProject}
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

      {/* 编辑项目对话框 */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>编辑项目</DialogTitle>
            <DialogDescription className="text-gray-400">
              修改项目信息
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">项目名称</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-group">项目组</Label>
                <Select
                  value={formData.group_id}
                  onValueChange={(value) => setFormData({ ...formData, group_id: value })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue placeholder="选择项目组" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    {projectGroups.map((group) => (
                      <SelectItem key={group.id} value={group.id} className="text-white">
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">项目描述</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="bg-[#0f172a] border-[#475569] min-h-[100px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-status">状态</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value as ProjectStatus })}
                >
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="planning" className="text-white">规划中</SelectItem>
                    <SelectItem value="in_progress" className="text-white">进行中</SelectItem>
                    <SelectItem value="completed" className="text-white">已完成</SelectItem>
                    <SelectItem value="on_hold" className="text-white">搁置中</SelectItem>
                    <SelectItem value="cancelled" className="text-white">已取消</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-priority">优先级</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) => setFormData({ ...formData, priority: value as ProjectPriority })}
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
                <Label htmlFor="edit-end_date">结束日期</Label>
                <Input
                  id="edit-end_date"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-owner">负责人</Label>
                <Input
                  id="edit-owner"
                  value={formData.owner}
                  onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-budget">项目预算 (元)</Label>
                <Input
                  id="edit-budget"
                  type="number"
                  placeholder="0"
                  value={formData.budget}
                  onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-actual-cost">实际成本 (元)</Label>
                <Input
                  id="edit-actual-cost"
                  type="number"
                  placeholder="0"
                  value={formData.actual_cost}
                  onChange={(e) => setFormData({ ...formData, actual_cost: e.target.value })}
                  className="bg-[#0f172a] border-[#475569]"
                />
              </div>
              <div></div>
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
              onClick={handleEditProject}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 智能项目创建对话框 */}
      {isSmartCreateDialogOpen && (
        <SmartProjectCreator
          onProjectCreated={handleSmartProjectCreated}
          onClose={() => setIsSmartCreateDialogOpen(false)}
        />
      )}

      {/* 模板项目创建对话框 */}
      <Dialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
        <DialogContent className="bg-[#0f172a] border-[#475569] text-white !w-[95vw] !max-w-none !h-[95vh] !max-h-none overflow-hidden p-0">
          <div className="h-full flex flex-col">
            <DialogHeader className="p-6 pb-4 border-b border-[#475569]">
              <DialogTitle className="flex items-center gap-3 text-2xl">
                <BookTemplate className="h-6 w-6 text-[#10b981]" />
                从模板创建项目
              </DialogTitle>
              <DialogDescription className="text-gray-400 text-base mt-2">
                选择预设模板快速创建项目结构
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 scrollbar-thin scrollbar-thumb-[#475569] scrollbar-track-[#1e293b]" style={{ maxHeight: 'calc(95vh - 120px)' }}>
              <ProjectTemplateSelectorNew
                projectGroups={projectGroups}
                onProjectCreated={handleTemplateProjectCreated}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// 使用useSearchParams的包装组件
function ProjectsPageWrapper() {
  const searchParams = useSearchParams();
  // 目前projects页面不使用searchParams，但保留以备后用
  return <ProjectsContent />;
}

// 主页面组件
export default function ProjectsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen">
      <div className="text-white flex items-center gap-2">
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        加载中...
      </div>
    </div>}>
      <ProjectsPageWrapper />
    </Suspense>
  );
}