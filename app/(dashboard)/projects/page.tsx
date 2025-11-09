"use client";
import { useState, useEffect, useCallback, useMemo, useRef, Fragment, Suspense } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus,
  ChevronRight,
  FolderOpen,
  Loader2,
  Maximize2,
  Minimize2,
  BookTemplate,
  Archive,
  X,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Target,
  Zap,
  Flame,
  Crown,
} from "lucide-react";

// 🎯 Week 3 优化：组件拆分与懒加载
import ProjectHeader from "@/components/projects/project-header";
import ProjectGroupHeader from "@/components/projects/project-group-header";
import { getGroupTitleStyles, clearThemeCache } from "@/components/projects/group-theme";
// 已移除：智能项目创建对话框组件
import ProjectCardNeo from "@/components/projects/project-card-neo";
import { projectToCardSummary } from "@/components/projects/project-card-neo/transformers";
import { getCachedProjectSummary, clearProjectCache, clearAllProjectCache } from "@/lib/utils/project-cache";
import { preloadCriticalData, setupPreloadListeners, setupRoutePreloader } from '@/lib/utils/data-preloader';
import { ProjectPerformanceMonitor } from '@/components/performance/project-performance-monitor';

// 🎯 Week 2: 虚拟滚动优化 - 导入虚拟列表组件
import { ProjectsVirtualList } from '@/components/projects/projects-virtual-list';

// 懒加载大型对话框组件以优化首屏性能
const ProjectTemplateSelectorNew = dynamic(
  () => import("@/components/project/project-template-selector-new").then(mod => ({ default: mod.ProjectTemplateSelectorNew })),
  { loading: () => <div className="flex items-center justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>, ssr: false }
);

const ProjectEditDialog = dynamic(
  () => import("@/components/projects/project-edit-dialog").then(mod => ({ default: mod.ProjectEditDialog })),
  { loading: () => <div className="flex items-center justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>, ssr: false }
);
import {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  DropdownMenu,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  DropdownMenuContent,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  DropdownMenuItem,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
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
import { ProjectPriority, ProjectStatus, Project, ProjectGroup, ProjectKeyResult, ProjectRiskEntry, MemberRole } from "@/types";
import { toast } from "sonner";
import {
  getProjects,
  getArchivedProjects,
  getProjectGroups,
  createProject,
  deleteProject,
  toggleFeaturedProject,
  toggleArchiveProject,
} from "@/lib/services/projects";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserSelector } from "@/components/members/UserSelector";
// 已移除：项目过滤按钮组件
import { useFilterStore } from "@/lib/stores/filter-store";
import { useUser } from "@/contexts/auth-context";

// 懒加载任务详情对话框组件
const TaskDetailDialog = dynamic(
  () => import("@/components/task/task-detail").then(mod => ({ default: mod.TaskDetailDialog })),
  { loading: () => <div className="flex items-center justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>, ssr: false }
);
// 内部组件
function ProjectsContent() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);
  const [searchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  // 已移除：智能创建对话框状态
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // 展开/折叠状态管理
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [allExpanded, setAllExpanded] = useState(false);
  // 归档视图切换
  const [showArchived, setShowArchived] = useState(false);

  // 用户认证
  const user = useUser();
  const userId = user?.id;

  // 新建项目表单状态
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    group_id: "",
    status: "planning" as ProjectStatus,
    priority: "medium" as ProjectPriority,
    start_date: "",
    end_date: "",
    owner: "",
    budget: "",
    actual_cost: "",
    okr_objective: "",
    okr_key_results_text: "",
    risk_register_text: "",
  });
  const [selectedMembers, setSelectedMembers] = useState<Array<{ userId: string; role: MemberRole }>>([]);
  const [tempUserId, setTempUserId] = useState<string>('');
  const [tempUserRole, setTempUserRole] = useState<MemberRole>('member');

  // 辅助函数：解析关键结果
  const parseKeyResults = useCallback((text: string): ProjectKeyResult[] => {
    if (!text) return [];
    return text
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => ({ title: line }));
  }, []);

  // 辅助函数：解析风险
  const parseRisks = useCallback((text: string): ProjectRiskEntry[] => {
    if (!text) return [];
    return text
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => ({ title: line }));
  }, []);

  // 重置表单
  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      group_id: "",
      status: "planning",
      priority: "medium",
      start_date: "",
      end_date: "",
      owner: "",
      budget: "",
      actual_cost: "",
      okr_objective: "",
      okr_key_results_text: "",
      risk_register_text: "",
    });
    setSelectedMembers([]);
    setTempUserId('');
    setTempUserRole('member');
  }, []);
  // 获取过滤状态
  const { showOnlyMyProjects } = useFilterStore();

  // 任务详情对话框状态
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // 处理任务点击
  const handleTaskClick = useCallback((taskId: string) => {
    if (!taskId || typeof taskId !== 'string') {
      toast.error('无效的任务ID');
      return;
    }
    setSelectedTaskId(taskId);
    setTaskDetailOpen(true);
  }, []);

  // ✅ 加载展开状态 - SSR安全
  const loadExpandedState = useCallback(() => {
    if (typeof window === 'undefined') return; // SSR 安全检查

    try {
      const saved = localStorage.getItem("project-groups-expanded");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setExpandedGroups(new Set(parsed));
        }
      }
    } catch (error) {
      console.warn('Failed to load expanded state:', error);
      // 设置默认状态
      setExpandedGroups(new Set());
    }
  }, []);
  // ✅ 保存展开状态 - SSR安全
  const saveExpandedState = useCallback((groups: Set<string>) => {
    if (typeof window === 'undefined') return; // SSR 安全检查
    try {
      localStorage.setItem("project-groups-expanded", JSON.stringify(Array.from(groups)));
    } catch (error) {
      console.warn('Failed to save expanded state:', error);
    }
  }, []);
  // ✅ 使用useCallback包裹loadData，避免无限循环
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      // 并行加载项目组和项目（根据showArchived状态和过滤状态决定调用哪个函数）
      const [groups, projectList] = await Promise.all([
        getProjectGroups(),
        showArchived
          ? getArchivedProjects({ filterByCreatedBy: showOnlyMyProjects })
          : getProjects({ filterByCreatedBy: showOnlyMyProjects }),
      ]);
      setProjectGroups(groups);

      // 开发环境调试: 检查第一个项目的预算数据
      if (process.env.NODE_ENV === 'development' && projectList.length > 0) {
        console.log('[LoadData] 第一个项目的原始数据:', {
          name: projectList[0].name,
          budget_detail: projectList[0].budget_detail,
          actual_cost: projectList[0].actual_cost,
          total_budget: projectList[0].total_budget,
        });
      }

      // 类型安全的数据转换 - 保留所有字段，只覆盖必要的扩展字段
      setProjects(projectList.map(item => ({
        ...item,  // 保留所有原始字段
        owner_profile: (item as any).owner_profile || null,
        tasks: item.tasks || [],
        task_count: item.task_count || 0,
        active_task_count: item.active_task_count || 0,
        completed_tasks: item.completed_tasks || 0,
        budget_detail: item.budget_detail,
        total_budget: item.total_budget,
        actual_cost: item.actual_cost,
        tasks_actual_cost: item.tasks_actual_cost,
        allocated_budget: item.allocated_budget,
        unallocated_budget: item.unallocated_budget,
        budget_utilization: item.budget_utilization,
        cost_performance: item.cost_performance,
        project_documents: item.project_documents || []
      } as Project)));
      // 默认状态：所有项目组都折叠
      // 用户手动展开的状态会通过localStorage持久化
    } catch (error) {
      console.error("加载数据失败:", error);
      toast.error("加载数据失败，请刷新页面重试");
    } finally {
      setIsLoading(false);
    }
  }, [showArchived, showOnlyMyProjects]); // ✅ 依赖showArchived和showOnlyMyProjects
  // ✅ 合并useEffect，避免重复调用
  useEffect(() => {
    loadExpandedState();
    loadData();

      // 🎯 Week 3 优化：设置数据预加载
    if (userId) {
      // 预加载关键数据
      preloadCriticalData(userId);

      // 设置预加载监听器
      const cleanupPreload = setupPreloadListeners(userId);
      const cleanupRoutePreload = setupRoutePreloader();

      // 清理函数
      return () => {
        cleanupPreload();
        cleanupRoutePreload();
      };
    }
  }, [loadData, loadExpandedState, userId]);
  // ✅ 使用useMemo缓存项目分组计算,避免每次渲染都重新计算
  const projectsByGroup = useMemo(() => {
    const grouped: Record<string, Project[]> = {};
    projectGroups.forEach((group: any) => {
      grouped[group.id] = projects.filter((project: any) => {
        const matchesGroup = project.project_group_id === group.id;
        const matchesSearch = searchQuery === "" ||
          (project.name && project.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (project.okr_objective && project.okr_objective.toLowerCase().includes(searchQuery.toLowerCase()));
        return matchesGroup && matchesSearch;
      });
    });
    return grouped;
  }, [projects, projectGroups, searchQuery]);


  // 处理任务更新
  const handleTaskUpdate = useCallback(async () => {
    try {
      await loadData();
    } catch (error) {
      console.error('刷新失败:', error);
      toast.error('刷新失败，请手动刷新页面');
    }
  }, [loadData]);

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
  }, [expandedGroups, saveExpandedState]); // ✅ 添加saveExpandedState依赖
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
  }, [allExpanded, projectGroups, saveExpandedState]); // ✅ 添加saveExpandedState依赖
  // 处理创建项目
  const handleCreateProject = async () => {
    if (!formData.name || !formData.group_id) {
      toast.error("请填写必填字段");
      return;
    }
    setIsSubmitting(true);
    try {
      // 准备项目数据
      // budget和actual_cost保持字符串类型,由服务层处理转换
      const projectData = {
        name: formData.name,
        group_id: formData.group_id,
        status: formData.status,
        priority: formData.priority,
        start_date: formData.start_date,
        end_date: formData.end_date,
        owner: formData.owner,
        budget: formData.budget || undefined,
        actual_cost: formData.actual_cost || undefined,
        okr_objective: formData.okr_objective || undefined,
        okr_key_results: parseKeyResults(formData.okr_key_results_text),
        risk_register: parseRisks(formData.risk_register_text),
      };
      const newProject = await createProject(projectData);
      // 如果创建成功且有选中的成员，添加成员到项目
      if (newProject?.id && selectedMembers.length > 0) {
        // TODO: 使用新的 API 添加项目成员
        // const successCount = 0;
        // const failedMembers: string[] = [];
        // for (const member of selectedMembers) {
        //   try {
        //     const result = await addProjectMember(newProject.id, member.userId, member.role);
        //     if (result) {
        //       successCount++;
        //     } else {
        //       failedMembers.push('未知用户');
        //     }
        //   } catch (error) {
        //     console.error('添加成员失败:', error);
        //     failedMembers.push('未知用户');
        //   }
        // }
        // 根据结果显示不同的提示
        // TODO: 恢复成员添加功能后取消注释
        // if (successCount > 0 && failedMembers.length === 0) {
        //   toast.success(`项目创建成功，已添加 ${successCount} 名成员`);
        // } else if (successCount > 0 && failedMembers.length > 0) {
        //   toast.success(`项目创建成功，已添加 ${successCount} 名成员`);
        //   toast.error(`以下成员添加失败: ${failedMembers.join(', ')}`);
        // } else if (successCount === 0) {
        //   toast.warning(`项目创建成功，但所有成员添加失败`);
        // }
      } else {
        toast.success("项目创建成功");
      }
      setIsCreateDialogOpen(false);
      // 自动展开新建项目所在的组
      const newExpanded = new Set(expandedGroups);
      newExpanded.add(formData.group_id);
      setExpandedGroups(newExpanded);
      saveExpandedState(newExpanded);
      resetForm();
      await loadData();
      // 🎯 Week 1 任务 1.5: 清理所有项目缓存（创建新项目后）
      clearAllProjectCache();
      // 🎯 Week 3 优化：同时清理主题缓存
      clearThemeCache();
    } catch (error) {
      console.error("创建项目失败:", error);
      toast.error("创建项目失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };
  // 处理编辑项目（需在getStableCallbacks之前声明）
  // ✅ 处理删除项目 - 使用乐观更新
  const handleDeleteProject = useCallback(async (projectId: string) => {
    if (!confirm("确定要删除这个项目吗？")) {
      return;
    }

    // 保存旧状态用于回滚
    const prevProjects = projects;

    // 乐观更新：立即从列表中移除
    setProjects(prevProjects => prevProjects.filter(p => p.id !== projectId));
    toast.success("项目删除成功");

    try {
      await deleteProject(projectId);
      // 🎯 Week 1 任务 1.5: 清理项目缓存（数据变更后）
      clearProjectCache(projectId);
    } catch (error: unknown) {
      console.error("删除项目失败:", error);
      // 回滚到之前的状态
      setProjects(prevProjects);
      toast.error((error as Error)?.message || "删除项目失败，请重试");
    }
  }, [projects]);
  // ✅ 处理切换重点项目状态 - 使用乐观更新
  const handleToggleFeatured = useCallback(async (projectId: string, isFeatured: boolean) => {
    // 乐观更新：立即更新本地状态
    setProjects(prevProjects =>
      prevProjects.map(p =>
        p.id === projectId ? { ...p, is_featured: isFeatured } as Project : p
      )
    );
    toast.success(isFeatured ? "已标记为重点项目" : "已取消重点项目");

    try {
      await toggleFeaturedProject(projectId, isFeatured);
      // 刷新所有路由数据，确保仪表盘立即显示最新的重点项目
      router.refresh();
      // 🎯 Week 1 任务 1.5: 清理项目缓存（数据变更后）
      clearProjectCache(projectId);
    } catch (error: unknown) {
      console.error("切换重点项目状态失败:", error);
      // 回滚：恢复原状态
      setProjects(prevProjects =>
        prevProjects.map(p =>
          p.id === projectId ? { ...p, is_featured: !isFeatured } as Project : p
        )
      );
      toast.error((error as Error)?.message || "操作失败，请重试");
    }
  }, [router]);

  // ✅ 处理归档/恢复项目 - 使用乐观更新
  const handleArchive = useCallback(async (projectId: string, isArchived: boolean) => {
    // 乐观更新：立即更新本地状态
    setProjects(prevProjects =>
      prevProjects.map(p =>
        p.id === projectId ? { ...p, status: isArchived ? 'archived' : 'planning' } as Project : p
      )
    );
    toast.success(isArchived ? "项目已归档" : "项目已恢复");

    try {
      await toggleArchiveProject(projectId, isArchived);
      // 刷新所有路由数据
      router.refresh();
      // 🎯 Week 1 任务 1.5: 清理项目缓存（数据变更后）
      clearProjectCache(projectId);
    } catch (error: unknown) {
      console.error("归档项目失败:", error);
      // 回滚：恢复原状态
      setProjects(prevProjects =>
        prevProjects.map(p =>
          p.id === projectId ? { ...p, status: isArchived ? 'todo' : 'archived' } as Project : p
        )
      );
      toast.error((error as Error)?.message || "操作失败，请重试");
    }
  }, [router]);

  // ✅ 处理切换关键结果达成状态 - 使用乐观更新
  const handleToggleKeyResultAchieved = useCallback(async (projectId: string, krId: string, isAchieved: boolean) => {
    // 乐观更新：立即更新本地状态
    setProjects(prevProjects =>
      prevProjects.map(p => {
        if (p.id !== projectId) return p;

        // 更新关键结果的 isAchieved 状态
        const updatedKeyResults = (p.okr_key_results as ProjectKeyResult[] || []).map(kr =>
          kr.id === krId ? { ...kr, isAchieved } : kr
        );

        return { ...p, okr_key_results: updatedKeyResults } as Project;
      })
    );

    toast.success(isAchieved ? "🎉 恭喜！关键结果已达成" : "关键结果状态已更新");

    try {
      // 调用 API 更新数据库
      const response = await fetch(`/api/projects/${projectId}/key-results/${krId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAchieved })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || '更新失败');
      }
      // 🎯 Week 1 任务 1.5: 清理项目缓存（数据变更后）
      clearProjectCache(projectId);
    } catch (error: unknown) {
      console.error("切换关键结果状态失败:", error);
      // 回滚：恢复原状态
      setProjects(prevProjects =>
        prevProjects.map(p => {
          if (p.id !== projectId) return p;

          const updatedKeyResults = (p.okr_key_results as ProjectKeyResult[] || []).map(kr =>
            kr.id === krId ? { ...kr, isAchieved: !isAchieved } : kr
          );

          return { ...p, okr_key_results: updatedKeyResults } as Project;
        })
      );
      toast.error((error as Error)?.message || "操作失败，请重试");
    }
  }, []);
  // 已移除：智能项目创建成功回调
  // ✅ 处理模板项目创建成功 - 使用useCallback缓存
  const handleTemplateProjectCreated = useCallback(async (projectId: string) => {
    toast.success("模板项目创建成功");
    setIsTemplateDialogOpen(false);
    await loadData();
    // 跳转到新创建的项目看板
    router.push(`/kanban?projectId=${projectId}`);
  }, [router, loadData]); // ✅ 添加loadData依赖
  // ✅ 处理新建任务 - 使用useCallback缓存
  const handleCreateTask = useCallback((projectId: string) => {
    router.push(`/kanban?projectId=${projectId}&createTask=true`);
  }, [router]);

  // ✅ 打开编辑对话框 - 使用useCallback缓存
  const openEditDialog = useCallback((project: Project) => {
    setSelectedProject(project);
    setIsEditDialogOpen(true);
  }, []);

  // 🎯 Week 1 任务 1.3: 稳定回调工厂函数 - 使用useRef缓存Map避免重复创建
  const stableCallbacksRef = useRef(new Map<string, any>());

  const getStableCallbacks = useCallback((project: any) => {
    // 检查缓存中是否已存在该项目的稳定回调
    if (stableCallbacksRef.current.has(project.id)) {
      return stableCallbacksRef.current.get(project.id);
    }

    // 创建新的稳定回调集合
    const callbacks = {
      onClick: () => router.push(`/kanban?projectId=${project.id}`),
      onViewDashboard: () => router.push(`/kanban?projectId=${project.id}`),
      onViewSandbox: () => router.push(`/projects/${project.id}/sandbox`),
      onViewNotebook: () => router.push(`/notebooks?project_id=${project.id}`),
      onToggleFeatured: () => {
        void handleToggleFeatured(project.id, !project.is_featured);
      },
      onArchive: () => {
        void handleArchive(project.id, !project.is_archived);
      },
      onDelete: () => {
        void handleDeleteProject(project.id);
      },
      onEdit: () => {
        void openEditDialog(project);
      },
      onAddTask: () => handleCreateTask(project.id),
      onToggleKeyResultAchieved: (krId: string, isAchieved: boolean) =>
        void handleToggleKeyResultAchieved(project.id, krId, isAchieved),
    };

    // 缓存到Map中
    stableCallbacksRef.current.set(project.id, callbacks);

    return callbacks;
  }, [router, handleToggleFeatured, handleArchive, handleDeleteProject, handleCreateTask, handleToggleKeyResultAchieved, openEditDialog]);

  // 清理缓存（当数据重新加载时）
  useEffect(() => {
    return () => {
      stableCallbacksRef.current.clear();
    };
  }, [projects]);
  return (
    <div className="space-y-6">
      {/* 🎯 Week 3 优化：添加性能监控器 */}
      {process.env.NODE_ENV === 'development' && (
        <ProjectPerformanceMonitor
          detailed={true}
          onPerformanceWarning={(metric, value, threshold) => {
            console.warn(`[Performance] ${metric} warning: ${value} > ${threshold}`);
          }}
        />
      )}

      {/* 🎯 Week 3 优化：使用独立的ProjectHeader组件 */}
      <ProjectHeader
        showArchived={showArchived}
        onToggleArchived={() => setShowArchived(!showArchived)}
        onCreateProject={() => setIsCreateDialogOpen(true)}
        allExpanded={allExpanded}
        onToggleAllGroups={toggleAllGroups}
      />
      {/* 已移除：项目列表搜索输入框 */}
      {/* 加载状态 */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 text-[#3b82f6] animate-spin" />
        </div>
      )}
      {/* 项目组列表 */}
      {!isLoading && (
        <div className="space-y-4">
          {projectGroups.map((group: any, groupIndex: number) => {
            const groupProjects = projectsByGroup[group.id] || [];
            const isExpanded = expandedGroups.has(group.id);
            const hasProjects = groupProjects.length > 0;
            const groupStyles = getGroupTitleStyles(group.name, groupIndex);

            return (
              <Fragment key={group.id}>
                {/* 🎯 Week 3 优化：使用独立的ProjectGroupHeader组件 */}
                <ProjectGroupHeader
                  group={group}
                  groupIndex={groupIndex}
                  isExpanded={isExpanded}
                  projectCount={groupProjects.length}
                  onToggle={() => toggleGroup(group.id)}
                  onCreateProject={() => {
                    setFormData({ ...formData, group_id: group.id });
                    setIsCreateDialogOpen(true);
                  }}
                  theme={groupStyles}
                />


                {/* 项目卡片区域 - 添加动画效果 */}
                <div
                  className={`overflow-hidden transition-all duration-300 ease-in-out ${
                    isExpanded ? 'max-h-none opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  <div className="border-t border-[#475569] p-4">
                    {!hasProjects ? (
                      // 🎯 Week 3 优化：空状态也使用组件化处理
                      <div className="text-center py-8">
                        <FolderOpen className="h-10 w-10 text-gray-500 mx-auto mb-3" />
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
                      // 🎯 Week 2 集成: 使用虚拟滚动优化项目列表（项目数量 > 20 时启用）
                      <ProjectsVirtualList
                        projects={groupProjects}
                        groupName={group.name}
                        getStableCallbacks={getStableCallbacks}
                        onTaskClick={handleTaskClick}
                        togglingFeaturedId={null}
                      />
                    )}
                  </div>
                </div>
              </Fragment>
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
                    {projectGroups.map((group: any) => (
                      <SelectItem key={group.id} value={group.id} className="text-white">
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="okr_objective">OKR 目标</Label>
                <Textarea
                  id="okr_objective"
                  value={formData.okr_objective}
                  onChange={(e) => setFormData({ ...formData, okr_objective: e.target.value })}
                  placeholder="描述项目当前的主要目标"
                  className="bg-[#0f172a] border-[#475569] min-h-[100px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="okr_key_results">关键结果</Label>
                <Textarea
                  id="okr_key_results"
                  value={formData.okr_key_results_text}
                  onChange={(e) => setFormData({ ...formData, okr_key_results_text: e.target.value })}
                  placeholder="每行一个关键结果"
                  className="bg-[#0f172a] border-[#475569] min-h-[100px]"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="risk_register">项目风险</Label>
              <Textarea
                id="risk_register"
                value={formData.risk_register_text}
                onChange={(e) => setFormData({ ...formData, risk_register_text: e.target.value })}
                placeholder="每行一条风险记录"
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
                <Label htmlFor="owner">项目负责人</Label>
                <UserSelector
                  value={formData.owner}
                  onValueChange={(value) => setFormData({ ...formData, owner: value })}
                  placeholder="选择项目负责人"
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
            {/* 成员选择区域 */}
            <div className="space-y-3">
              <Label>项目成员（可选）</Label>
              <div className="space-y-2">
                {/* 添加成员 */}
                <div className="flex gap-2">
                  <div className="flex-1">
                    <UserSelector
                      value={tempUserId}
                      onValueChange={setTempUserId}
                      placeholder="选择成员"
                      className="bg-[#0f172a] border-[#475569]"
                    />
                  </div>
                  <Select value={tempUserRole} onValueChange={(value) => setTempUserRole(value as MemberRole)}>
                    <SelectTrigger className="w-32 bg-[#0f172a] border-[#475569]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1e293b] border-[#475569]">
                      <SelectItem value="admin" className="text-white">管理员</SelectItem>
                      <SelectItem value="member" className="text-white">成员</SelectItem>
                      <SelectItem value="viewer" className="text-white">观察者</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    onClick={() => {
                      if (!tempUserId) {
                        toast.warning("请先选择用户");
                        return;
                      }
                      if (selectedMembers.some(m => m.userId === tempUserId)) {
                        toast.warning("该用户已添加");
                        return;
                      }
                      setSelectedMembers([...selectedMembers, { userId: tempUserId, role: tempUserRole }]);
                      setTempUserId('');
                      setTempUserRole('member');
                      toast.success("成员已添加");
                    }}
                    disabled={!tempUserId}
                    className="bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {/* 已选成员列表 */}
                {selectedMembers.length > 0 && (
                  <div className="space-y-1 p-3 bg-[#0f172a] rounded-lg border border-[#475569]">
                    <div className="text-xs text-gray-400 mb-2">已选成员 ({selectedMembers.length})</div>
                    {selectedMembers.map((member, index) => {
                      return (
                        <div key={index} className="flex items-center justify-between p-2 bg-[#1e293b] rounded">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="text-sm truncate">成员 {index + 1}</span>
                            <Badge variant="outline" className="text-xs">
                              {member.role === 'admin' ? '管理员' : member.role === 'member' ? '成员' : '观察者'}
                            </Badge>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedMembers(selectedMembers.filter((_, i) => i !== index))}
                            className="h-6 w-6 p-0 text-gray-400 hover:text-white"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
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
      {/* 编辑项目对话框 - 使用统一组件 */}
      <ProjectEditDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        project={selectedProject}
        onSuccess={loadData}
      />
      {/* 已移除：智能项目创建对话框 */}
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
                projectGroups={projectGroups.map(g => ({ id: g.id, name: g.name }))}
                onProjectCreated={handleTemplateProjectCreated}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 任务详情对话框 */}
      <TaskDetailDialog
        open={taskDetailOpen}
        onOpenChange={(open) => {
          setTaskDetailOpen(open);
          if (!open) {
            // 延迟清理，等待对话框关闭动画完成
            setTimeout(() => setSelectedTaskId(null), 300);
          }
        }}
        taskId={selectedTaskId || ''}
        onTaskUpdate={handleTaskUpdate}
      />
    </div>
  );
}
// 使用useSearchParams的包装组件
function ProjectsPageWrapper() {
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
