"use client";
import { useState, useEffect, useCallback, useMemo, Suspense, Fragment } from "react";
import { useRouter } from "next/navigation";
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
  Users,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Target,
  Zap,
  Flame,
  Crown,
  Pin,
} from "lucide-react";
// 已移除：智能项目创建对话框组件
import { ProjectTemplateSelectorNew } from "@/components/project/project-template-selector-new";
import ProjectCardNeo from "@/components/projects/project-card-neo";
import { projectToCardSummary } from "@/components/projects/project-card-neo/transformers";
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
import { ProjectPriority, ProjectStatus, Project, ProjectGroup } from "@/types";
import { toast } from "sonner";
import {
  getProjects,
  getArchivedProjects,
  getProjectGroups,
  createProject,
  updateProject,
  deleteProject,
  toggleFeaturedProject,
  toggleCategoryPinned,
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
import { useMembersStore } from "@/lib/stores/members-store";
import { MemberRole } from "@/types/user";
// 已移除：项目过滤按钮组件
import { useFilterStore } from "@/lib/stores/filter-store";
import { TaskDetailDialog } from "@/components/task/task-detail-dialog";
// 内部组件
function ProjectsContent() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  // 已移除：智能创建对话框状态
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // 展开/折叠状态管理
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [allExpanded, setAllExpanded] = useState(false);
  // 归档视图切换
  const [showArchived, setShowArchived] = useState(false);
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
    okr_objective: "",
    okr_key_results_text: "",
    risk_register_text: "",
  });
  const parseKeyResults = useCallback((text: string) =>
    text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title, index) => ({ id: `kr-${index}`, title })),
    []
  );
  const parseRisks = useCallback((text: string) =>
    text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title, index) => ({ id: `risk-${index}`, title })),
    []
  );
  // 成员选择相关状态
  const [selectedMembers, setSelectedMembers] = useState<Array<{ userId: string; role: MemberRole }>>([]);
  const [tempUserId, setTempUserId] = useState<string>('');
  const [tempUserRole, setTempUserRole] = useState<MemberRole>('member');
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  // 获取store方法
  const { addProjectMember, getUserById, initialize } = useMembersStore();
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

      // 类型安全的数据转换 - 保留 tasks 和统计字段
      setProjects(projectList.map(item => ({
        id: item.id,
        name: item.name,
        description: item.description,
        project_group_id: item.project_group_id,
        status: item.status,
        priority: item.priority,
        start_date: item.start_date,
        estimated_end_date: item.estimated_end_date,
        owner: item.owner,
        budget: item.budget,
        okr_objective: item.okr_objective,
        okr_key_results: item.okr_key_results,
        risk_register: item.risk_register,
        is_featured: item.is_featured,
        is_category_pinned: item.is_category_pinned, // ✅ 关键：保留迷你卡片固定状态
        is_archived: item.is_archived,
        progress: item.progress,
        created_at: item.created_at,
        updated_at: item.updated_at,
        created_by: item.created_by,
        // 保留 tasks 数组和统计字段（用于任务进度计算）
        tasks: item.tasks || [],
        task_count: item.task_count || 0,
        active_task_count: item.active_task_count || 0,
        completed_tasks: item.completed_tasks || 0,
        // 保留预算相关字段（用于卡片显示和编辑回显）
        budget_detail: item.budget_detail,  // ✅ 关键: 保留budget_detail对象(来自project_budgets表)
        total_budget: item.total_budget,
        actual_cost: item.actual_cost,
        tasks_actual_cost: item.tasks_actual_cost,
        allocated_budget: item.allocated_budget,
        unallocated_budget: item.unallocated_budget,
        budget_utilization: item.budget_utilization,
        cost_performance: item.cost_performance,
        // ✅ 关键：保留项目文档数据（用于卡片文档区域显示）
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
    // 初始化 members store
    initialize();
    loadExpandedState();
    loadData();
  }, [loadData, loadExpandedState, initialize]); // ✅ 依赖稳定的函数引用
  // ✅ 使用useMemo缓存项目分组计算,避免每次渲染都重新计算
  const projectsByGroup = useMemo(() => {
    const grouped: Record<string, Project[]> = {};
    projectGroups.forEach((group: any) => {
      grouped[group.id] = projects.filter((project: any) => {
        const matchesGroup = project.project_group_id === group.id;
        const matchesSearch = searchQuery === "" ||
          (project.name && project.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (project.description && project.description.toLowerCase().includes(searchQuery.toLowerCase()));
        return matchesGroup && matchesSearch;
      });
    });
    return grouped;
  }, [projects, projectGroups, searchQuery]);

  // ✅ 使用useMemo缓存预览项目计算 - 优先显示已固定的项目
  const previewProjectsByGroup = useMemo(() => {
    const preview: Record<string, Project[]> = {};
    Object.keys(projectsByGroup).forEach(groupId => {
      const groupProjects = projectsByGroup[groupId];
      // 只显示已固定的项目（最多4个）
      const pinnedProjects = groupProjects.filter(p => (p as any).is_category_pinned);
      preview[groupId] = pinnedProjects.slice(0, 4);
    });
    return preview;
  }, [projectsByGroup]);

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
  // ✅ 状态颜色映射 - 使用useCallback缓存（与数据库约束一致）
  const getStatusColor = useCallback((status: string | null) => {  // ✅ 接受 null
    const colors: Record<string, string> = {
      planning: "bg-gray-500",
      in_progress: "bg-blue-500",
      completed: "bg-green-500",
      archived: "bg-yellow-500",
    };
    // ✅ 处理 null 值
    return (status && colors[status]) || "bg-gray-500";
  }, []);
  // ✅ 优先级颜色映射 - 使用useCallback缓存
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

  // ✅ 获取优先级标签文本 - 使用useCallback缓存
  const getPriorityLabel = useCallback((priority: string | null) => {
    const labels: Record<string, string> = {
      urgent: "紧急",
      high: "高",
      medium: "中",
      low: "低",
    };
    return (priority && labels[priority]) || "中";
  }, []);

  // ✅ 获取状态图标 - 使用useCallback缓存
  const getStatusIcon = useCallback((status: string | null) => {
    switch (status) {
      case 'in_progress':
        return <Target className="h-3 w-3" />;
      case 'completed':
        return <CheckCircle2 className="h-3 w-3" />;
      case 'planning':
        return <Calendar className="h-3 w-3" />;
      default:
        return <AlertCircle className="h-3 w-3" />;
    }
  }, []);

  // ✅ 计算项目完成进度 - 使用useCallback缓存
  const calculateProgress = useCallback((project: any) => {
    // 这里可以根据实际的任务数据来计算进度
    // 暂时返回模拟数据或0
    return project.progress || 0;
  }, []);

  // 项目组主题类型定义
  type GroupThemeType = 'tech' | 'vitality' | 'growth' | 'value' | 'wisdom';

  interface GroupTheme {
    name: string;
    container: string;
    text: string;
    badge: string;
    icon: string;
    bgIcon: React.ComponentType<{ className?: string }>;
    badgeText: string;
  }

  // 项目组渐变色主题定义 - 5套不同的渐变色方案
  const GROUP_GRADIENT_THEMES: Record<GroupThemeType, GroupTheme> = {
    tech: {
      // 主题1: 紫蓝青渐变 (原重要项目组色)
      name: "紫蓝科技风",
      container: "relative overflow-hidden bg-gradient-to-r from-purple-600/20 via-blue-600/20 to-cyan-600/20 p-[2px] rounded-lg transition-all duration-300",
      text: "text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 font-bold",
      badge: "bg-gradient-to-r from-purple-500/20 to-blue-500/20 border-purple-400/30 text-purple-300",
      icon: "text-purple-400",
      bgIcon: Flame,
      badgeText: "科技风"
    },
    vitality: {
      // 主题2: 橙红粉渐变 (活力/创新风格)
      name: "橙红活力风",
      container: "relative overflow-hidden bg-gradient-to-r from-orange-600/20 via-red-600/20 to-pink-600/20 p-[2px] rounded-lg transition-all duration-300",
      text: "text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-red-400 to-pink-400 font-bold",
      badge: "bg-gradient-to-r from-orange-500/20 to-red-500/20 border-orange-400/30 text-orange-300",
      icon: "text-orange-400",
      bgIcon: Zap,
      badgeText: "活力风"
    },
    growth: {
      // 主题3: 绿青蓝渐变 (自然/成长风格)
      name: "绿青成长风",
      container: "relative overflow-hidden bg-gradient-to-r from-green-600/20 via-emerald-600/20 to-teal-600/20 p-[2px] rounded-lg transition-all duration-300",
      text: "text-transparent bg-clip-text bg-gradient-to-r from-green-400 via-emerald-400 to-teal-400 font-bold",
      badge: "bg-gradient-to-r from-green-500/20 to-emerald-500/20 border-green-400/30 text-green-300",
      icon: "text-green-400",
      bgIcon: TrendingUp,
      badgeText: "成长风"
    },
    value: {
      // 主题4: 黄金橙渐变 (价值/财富风格)
      name: "黄金价值风",
      container: "relative overflow-hidden bg-gradient-to-r from-yellow-600/20 via-amber-600/20 to-orange-600/20 p-[2px] rounded-lg transition-all duration-300",
      text: "text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-400 font-bold",
      badge: "bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border-yellow-400/30 text-yellow-300",
      icon: "text-yellow-400",
      bgIcon: Crown,
      badgeText: "价值风"
    },
    wisdom: {
      // 主题5: 蓝靛紫渐变 (深邃/智慧风格)
      name: "蓝靛智慧风",
      container: "relative overflow-hidden bg-gradient-to-r from-blue-600/20 via-indigo-600/20 to-purple-600/20 p-[2px] rounded-lg transition-all duration-300",
      text: "text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 font-bold",
      badge: "bg-gradient-to-r from-blue-500/20 to-indigo-500/20 border-blue-400/30 text-blue-300",
      icon: "text-blue-400",
      bgIcon: Target,
      badgeText: "智慧风"
    }
  } as const;

  // 主题类型数组，用于循环分配
  const THEME_TYPES: GroupThemeType[] = ['vitality', 'growth', 'value', 'wisdom'];

  // 重要项目组关键词常量
  const IMPORTANT_GROUP_KEYWORDS = [
    '正面战场', '核心', '重点', '战略', 'FSD', '关键', '紧急'
  ] as const;

  // ✅ 判断是否是重要项目组 - 使用useCallback缓存
  const isImportantGroup = useCallback((groupName: string) => {
    return IMPORTANT_GROUP_KEYWORDS.some(keyword =>
      groupName.toLowerCase().includes(keyword.toLowerCase())
    );
  }, []);

  // ✅ 获取项目组样式类 - 基于索引分配不同渐变色主题（类型安全）
  const getGroupTitleStyles = useCallback((groupName: string, groupIndex: number): GroupTheme => {
    // 如果是重要项目组，优先使用科技风主题
    if (isImportantGroup(groupName)) {
      return GROUP_GRADIENT_THEMES.tech;
    }

    // 其他项目组使用循环分配的主题（排除tech主题）
    const themeType = THEME_TYPES[groupIndex % THEME_TYPES.length];
    return GROUP_GRADIENT_THEMES[themeType];
  }, [isImportantGroup]);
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
        description: formData.description,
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
        let successCount = 0;
        const failedMembers: string[] = [];
        for (const member of selectedMembers) {
          try {
            const result = await addProjectMember(newProject.id, member.userId, member.role);
            if (result) {
              successCount++;
            } else {
              // addProjectMember返回null表示用户已经是成员
              const user = getUserById(member.userId);
              failedMembers.push(user?.name || '未知用户');
            }
          } catch (error) {
            console.error('添加成员失败:', error);
            const user = getUserById(member.userId);
            failedMembers.push(user?.name || '未知用户');
          }
        }
        // 根据结果显示不同的提示
        if (successCount > 0 && failedMembers.length === 0) {
          toast.success(`项目创建成功，已添加 ${successCount} 名成员`);
        } else if (successCount > 0 && failedMembers.length > 0) {
          toast.success(`项目创建成功，已添加 ${successCount} 名成员`);
          toast.error(`以下成员添加失败: ${failedMembers.join(', ')}`);
        } else if (successCount === 0) {
          toast.warning(`项目创建成功，但所有成员添加失败`);
        }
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
      // 准备项目数据
      // budget和actual_cost保持字符串类型,由服务层处理转换
      const projectData = {
        name: formData.name,
        description: formData.description,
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

      // ✅ 乐观更新：立即更新本地状态，避免整页重新加载
      setProjects(prev => prev.map(p => {
        if (p.id === selectedProject.id) {
          // 类型安全的预算值转换
          const budgetValue = typeof projectData.budget === 'string'
            ? parseFloat(projectData.budget)
            : typeof projectData.budget === 'number'
            ? projectData.budget
            : null;
          const actualCostValue = typeof projectData.actual_cost === 'string'
            ? parseFloat(projectData.actual_cost)
            : typeof projectData.actual_cost === 'number'
            ? projectData.actual_cost
            : null;

          return {
            ...p,
            ...projectData,
            // 更新预算相关字段
            budget: budgetValue,
            total_budget: budgetValue,
            actual_cost: actualCostValue,
            // 完整同步 budget_detail 对象（保留所有必要字段）
            budget_detail: p.budget_detail ? {
              id: p.budget_detail.id,
              project_id: p.budget_detail.project_id,
              total_budget: budgetValue,
              actual_cost: actualCostValue,
              created_at: p.budget_detail.created_at,
              updated_at: new Date().toISOString(),
            } : undefined,
          } as Project; // ✅ 明确的类型断言
        }
        return p;
      }));

      await updateProject(selectedProject.id, projectData);
      // 同步成员列表 - 添加详细的错误处理和统计
      const { getProjectMembers, removeProjectMember: removeMember, updateMemberRole } = useMembersStore.getState();
      const existingMembers = getProjectMembers(selectedProject.id);
      const existingUserIds = existingMembers.map(m => m.user_id);
      const selectedUserIds = selectedMembers.map(m => m.userId);
      let removedCount = 0;
      let addedCount = 0;
      let updatedCount = 0;
      const failedOperations: string[] = [];
      // 删除被移除的成员
      for (const existingMember of existingMembers) {
        if (!selectedUserIds.includes(existingMember.user_id)) {
          try {
            const success = removeMember(selectedProject.id, existingMember.user_id);
            if (success) {
              removedCount++;
            } else {
              const user = getUserById(existingMember.user_id);
              failedOperations.push(`删除 ${user?.name || '未知用户'} 失败`);
            }
          } catch (error) {
            console.error('删除成员失败:', error);
            const user = getUserById(existingMember.user_id);
            failedOperations.push(`删除 ${user?.name || '未知用户'} 失败`);
          }
        }
      }
      // 添加新成员和更新角色
      for (const selectedMember of selectedMembers) {
        try {
          if (!existingUserIds.includes(selectedMember.userId)) {
            // 新成员
            const result = await addProjectMember(selectedProject.id, selectedMember.userId, selectedMember.role);
            if (result) {
              addedCount++;
            } else {
              const user = getUserById(selectedMember.userId);
              failedOperations.push(`添加 ${user?.name || '未知用户'} 失败（可能已存在）`);
            }
          } else {
            // 现有成员，检查角色是否变化
            const existingMember = existingMembers.find(m => m.user_id === selectedMember.userId);
            if (existingMember && existingMember.role !== selectedMember.role) {
              const result = updateMemberRole(selectedProject.id, selectedMember.userId, selectedMember.role);
              if (result) {
                updatedCount++;
              } else {
                const user = getUserById(selectedMember.userId);
                failedOperations.push(`更新 ${user?.name || '未知用户'} 角色失败`);
              }
            }
          }
        } catch (error) {
          console.error('成员操作失败:', error);
          const user = getUserById(selectedMember.userId);
          failedOperations.push(`操作 ${user?.name || '未知用户'} 失败`);
        }
      }
      // 构建详细的反馈消息
      const operations = [];
      if (addedCount > 0) operations.push(`添加 ${addedCount} 人`);
      if (removedCount > 0) operations.push(`移除 ${removedCount} 人`);
      if (updatedCount > 0) operations.push(`更新 ${updatedCount} 人角色`);
      if (failedOperations.length === 0) {
        if (operations.length > 0) {
          toast.success(`项目更新成功！成员变更: ${operations.join('、')}`);
        } else {
          toast.success("项目信息更新成功");
        }
      } else {
        if (operations.length > 0) {
          toast.success(`项目更新成功！成员变更: ${operations.join('、')}`);
        } else {
          toast.success("项目信息更新成功");
        }
        toast.warning(`部分成员操作失败:\n${failedOperations.join('\n')}`);
      }
      setIsEditDialogOpen(false);
      setSelectedProject(null);
      resetForm();
      // ✅ 移除 loadData()：已使用乐观更新，无需重新加载
    } catch (error) {
      console.error("更新项目失败:", error);
      toast.error("更新项目失败，请重试");

      // ❌ 更新失败，回滚乐观更新
      await loadData();
    } finally {
      setIsSubmitting(false);
    }
  };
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

  // ✅ 处理切换Category固定状态 - 使用乐观更新
  const handleToggleCategoryPinned = useCallback(async (projectId: string, isPinned: boolean, groupId: string) => {
    // 乐观更新：立即更新本地状态
    setProjects(prevProjects =>
      prevProjects.map(p =>
        p.id === projectId ? { ...p, is_category_pinned: isPinned } as Project : p
      )
    );
    toast.success(isPinned ? "已固定到迷你卡片" : "已取消固定");

    try {
      await toggleCategoryPinned(projectId, isPinned, groupId);
    } catch (error: unknown) {
      console.error("切换固定状态失败:", error);
      // 回滚：恢复原状态
      setProjects(prevProjects =>
        prevProjects.map(p =>
          p.id === projectId ? { ...p, is_category_pinned: !isPinned } as Project : p
        )
      );
      const errorMessage = (error as Error)?.message || "操作失败，请重试";
      if (errorMessage.includes('最多只能固定4个')) {
        toast.error("此项目组最多只能固定4个项目，请先取消其他固定项目");
      } else {
        toast.error(errorMessage);
      }
    }
  }, []);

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
    } catch (error: unknown) {
      console.error("归档项目失败:", error);
      // 回滚：恢复原状态
      setProjects(prevProjects =>
        prevProjects.map(p =>
          p.id === projectId ? { ...p, status: isArchived ? 'planning' : 'archived' } as Project : p
        )
      );
      toast.error((error as Error)?.message || "操作失败，请重试");
    }
  }, [router]);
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
      okr_objective: "",
      okr_key_results_text: "",
      risk_register_text: "",
    });
    setSelectedMembers([]);
    setTempUserId('');
    setTempUserRole('member');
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
  const openEditDialog = useCallback(async (project: Project) => {
    setSelectedProject(project);
    // ✅ 将 OKR 和风险数组转换回文本格式
    const keyResultsText = Array.isArray(project.okr_key_results)
      ? project.okr_key_results.map(kr => kr.title).join("\n")
      : "";
    const risksText = Array.isArray(project.risk_register)
      ? project.risk_register.map(r => r.title).join("\n")
      : "";

    // ✅ 修复预算字段回显逻辑: 与pickBudget函数保持一致的优先级
    // 1. 优先: budget_detail(来自project_budgets表,数据一致性最高)
    // 2. 降级: budget字段(项目基础字段)
    // 3. 最后: 计算字段(total_budget/actual_cost)
    const budgetValue =
      project.budget_detail?.total_budget ??
      project.budget ??
      project.total_budget ??
      null;

    const actualCostValue =
      project.budget_detail?.actual_cost ??
      project.actual_cost ??
      null;

    // ✅ 开发环境调试日志
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      console.debug(`[编辑对话框] 项目 ${project.id} 预算数据:`, {
        'budget_detail?.total_budget': project.budget_detail?.total_budget,
        'project.budget': project.budget,
        'project.total_budget': project.total_budget,
        '最终budgetValue': budgetValue,
        'budget_detail?.actual_cost': project.budget_detail?.actual_cost,
        'project.actual_cost': project.actual_cost,
        '最终actualCostValue': actualCostValue,
      });
    }

    setFormData({
      name: project.name,
      description: project.description || "",
      group_id: project.project_group_id || "",
      status: (project.status || "planning") as ProjectStatus,  // ✅ 类型断言
      priority: (project.priority || "medium") as ProjectPriority,  // ✅ 类型断言
      start_date: project.start_date || "",
      end_date: project.estimated_end_date || "",
      owner: project.owner || "",
      budget: budgetValue !== null && budgetValue !== undefined ? budgetValue.toString() : "",
      actual_cost: actualCostValue !== null && actualCostValue !== undefined ? actualCostValue.toString() : "",
      okr_objective: project.okr_objective || "",
      okr_key_results_text: keyResultsText,
      risk_register_text: risksText,
    });
    // 先打开对话框，显示加载状态
    setIsEditDialogOpen(true);
    setIsLoadingMembers(true);
    // 异步加载项目的现有成员 - 确保Store已初始化
    try {
      const store = useMembersStore.getState();
      // 显式触发初始化（如果需要）
      if (!store.initialized) {
        store.initialize();
      }
      // 使用setTimeout模拟异步加载，确保UI有时间渲染加载状态
      await new Promise(resolve => setTimeout(resolve, 100));
      const existingMembers = store.getProjectMembers(project.id);
      const membersList = existingMembers.map(member => ({
        userId: member.user_id,
        role: member.role,
      }));
      setSelectedMembers(membersList);
    } catch (error) {
      console.error('加载项目成员失败:', error);
      toast.error('加载项目成员失败');
      setSelectedMembers([]);
    } finally {
      setIsLoadingMembers(false);
    }
  }, []);
  return (
    <div className="space-y-6">
      {/* 页面标题和操作栏 - 响应式优化 */}
      <div className="space-y-4">
        {/* 标题区域 */}
        <div className="flex justify-between items-start gap-4">
          <div className="flex-1 min-w-0">
            {/* 已移除：页面主标题 h2 与副标题 p */}
          </div>
          {/* 移动端：只显示新建按钮 */}
          <div className="flex gap-2 sm:hidden shrink-0">
            <Button
              onClick={() => setIsCreateDialogOpen(true)}
              size="sm"
              className="bg-[#3b82f6] hover:bg-[#2563eb] text-white h-9"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
        {/* 操作按钮区域 - 桌面端显示 */}
        <div className="hidden sm:flex gap-2 flex-wrap">
          {/* 已移除：用户过滤按钮 */}
          <Button
            variant="outline"
            onClick={() => setShowArchived(!showArchived)}
            size="sm"
            className={`border-[#475569] ${
              showArchived
                ? "text-orange-400 bg-orange-500/10 hover:bg-orange-500/20"
                : "text-gray-300 hover:bg-[#475569]"
            }`}
            title={showArchived ? "查看活跃项目" : "查看归档项目"}
          >
            <Archive className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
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
            size="sm"
            onClick={() => setIsTemplateDialogOpen(true)}
            className="border-[#10b981] text-[#10b981] hover:bg-[#10b981] hover:text-white"
            title="从模板创建"
          >
            <BookTemplate className="h-4 w-4" />
          </Button>
          {/* 已移除：智能创建按钮 */}
          <Button
            onClick={() => setIsCreateDialogOpen(true)}
            size="sm"
            className="bg-[#3b82f6] hover:bg-[#2563eb] text-white"
            title="新建项目"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>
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
                {/* 项目组标题栏 - 带拉风背景效果 */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  aria-controls={`projects-${group.id}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleGroup(group.id);
                    }
                  }}
                  className={`flex items-center gap-3 p-4 cursor-pointer hover:bg-[#2a3649] transition-colors ${groupStyles.container}`}
                  onClick={() => toggleGroup(group.id)}
                >
                  <ChevronRight
                    className={`h-5 w-5 transition-transform duration-200 ${
                      isExpanded ? 'rotate-90' : ''
                    } ${groupStyles.icon}`}
                  />
                  <h3 className={`text-lg ${groupStyles.text}`}>
                    {group.name}
                  </h3>
                  <Badge variant="secondary" className={groupStyles.badge}>
                    {groupProjects.length} 个项目
                  </Badge>
                </div>

                {/* 折叠状态的项目预览 - 综合优化方案 */}
                {!isExpanded && hasProjects && (
                  <div className="px-4 pb-4 space-y-3">
                    {/* 项目预览卡片 */}
                    <div className="flex gap-2 overflow-x-auto scrollbar-thin scrollbar-thumb-[#475569] scrollbar-track-transparent">
                      {previewProjectsByGroup[group.id]?.map((project) => {
                        // 计算项目进度：已完成任务 / (总任务数 - 规划中 - 已搁置)
                        const tasks = (project as any).tasks || [];
                        const totalTasks = tasks.length;
                        const completedTasks = tasks.filter((t: any) => t.status === 'done').length;
                        const planningTasks = tasks.filter((t: any) => t.status === 'planning').length;
                        const onHoldTasks = tasks.filter((t: any) => t.status === 'on_hold').length;
                        const effectiveTasks = totalTasks - planningTasks - onHoldTasks;
                        const progressText = effectiveTasks > 0
                          ? `${completedTasks} / ${effectiveTasks}`
                          : '0 / 0';

                        return (
                          <div
                            key={project.id}
                            className="relative flex-shrink-0 w-80 p-2.5 bg-[#1e293b] rounded-lg border border-[#475569]/50 hover:border-[#64748b]/50 transition-all cursor-pointer hover:shadow-lg hover:shadow-[#475569]/20"
                            onClick={() => router.push(`/kanban?projectId=${project.id}`)}
                          >
                            {/* 图钉按钮 - 右上角 */}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="absolute top-1 right-1 h-6 w-6 text-red-500 hover:text-red-400 hover:bg-red-500/10 z-10"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (project.project_group_id) {
                                  void handleToggleCategoryPinned(
                                    project.id,
                                    false, // 取消固定
                                    project.project_group_id
                                  );
                                }
                              }}
                              title="取消固定"
                            >
                              <Pin className="h-3.5 w-3.5 fill-current" />
                            </Button>

                            {/* 1. 项目名称 + 进度 */}
                            <div className="flex items-center justify-between gap-2 mb-2 pr-6">
                              <h4 className="text-sm font-semibold text-white truncate flex-1">
                                {project.name}
                              </h4>
                              <span className="text-sm font-medium text-blue-400 shrink-0">
                                {progressText}
                              </span>
                            </div>

                            {/* 2. 项目目标 (OKR的O) */}
                            <div>
                              <p className="text-xs text-gray-400 line-clamp-2">
                                {project.okr_objective || '暂无目标描述'}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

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
                        {groupProjects.map((project: any) => {
                          const ownerUser = project.owner ? getUserById(project.owner) : null;
                          const summary = projectToCardSummary(project as Project, {
                            href: `/kanban?projectId=${project.id}`,
                            documents: (project as any).project_documents || [],
                            ownerOverride: ownerUser
                              ? {
                                  id: ownerUser.id,
                                  name: ownerUser.name || ownerUser.email || project.owner,
                                  avatar: ownerUser.avatar || null,
                                }
                              : undefined,
                          });

                          return (
                            <ProjectCardNeo
                              key={project.id}
                              data={summary}
                              onClick={() => router.push(`/kanban?projectId=${project.id}`)}
                              onViewDashboard={() => router.push(`/kanban?projectId=${project.id}`)}
                              onToggleFeatured={() =>
                                void handleToggleFeatured(project.id, !project.is_featured)
                              }
                              onToggleCategoryPinned={() =>
                                void handleToggleCategoryPinned(
                                  project.id,
                                  !(project as any).is_category_pinned,
                                  project.project_group_id
                                )
                              }
                              onArchive={() =>
                                void handleArchive(project.id, !project.is_archived)
                              }
                              onDelete={() => void handleDeleteProject(project.id)}
                              onEdit={() => {
                                void openEditDialog(project);
                              }}
                              onTaskClick={handleTaskClick}
                              onAddTask={() => handleCreateTask(project.id)}
                            />
                          );
                        })}
                      </div>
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
            <div className="space-y-2">
              <Label htmlFor="description">项目描述</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="描述项目的基本情况"
                className="bg-[#0f172a] border-[#475569] min-h-[80px]"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                      const user = getUserById(member.userId);
                      if (!user) return null;
                      return (
                        <div key={index} className="flex items-center justify-between p-2 bg-[#1e293b] rounded">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="text-sm truncate">{user.name}</span>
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
                    {projectGroups.map((group: any) => (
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
                placeholder="描述项目的基本情况"
                className="bg-[#0f172a] border-[#475569] min-h-[80px]"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-okr-objective">OKR 目标</Label>
                <Textarea
                  id="edit-okr-objective"
                  value={formData.okr_objective}
                  onChange={(e) => setFormData({ ...formData, okr_objective: e.target.value })}
                  placeholder="描述项目当前的主要目标"
                  className="bg-[#0f172a] border-[#475569] min-h-[100px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-okr-key-results">关键结果</Label>
                <Textarea
                  id="edit-okr-key-results"
                  value={formData.okr_key_results_text}
                  onChange={(e) => setFormData({ ...formData, okr_key_results_text: e.target.value })}
                  placeholder="每行一个关键结果"
                  className="bg-[#0f172a] border-[#475569] min-h-[100px]"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-risk-register">项目风险</Label>
              <Textarea
                id="edit-risk-register"
                value={formData.risk_register_text}
                onChange={(e) => setFormData({ ...formData, risk_register_text: e.target.value })}
                placeholder="每行一条风险记录"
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
                <Label htmlFor="edit-owner">项目负责人</Label>
                <UserSelector
                  value={formData.owner}
                  onValueChange={(value) => setFormData({ ...formData, owner: value })}
                  placeholder="选择项目负责人"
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
            {/* 成员管理区域 */}
            <div className="space-y-3 pt-2 border-t border-[#475569]">
              <Label>项目成员</Label>
              {isLoadingMembers ? (
                <div className="flex items-center justify-center py-8 bg-[#0f172a] rounded-lg border border-[#475569]">
                  <div className="flex items-center gap-2 text-gray-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">加载成员中...</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* 添加成员 */}
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <UserSelector
                        value={tempUserId}
                        onValueChange={setTempUserId}
                        projectId={selectedProject?.id}
                        excludeMembers={false}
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
                  {selectedMembers.length > 0 ? (
                    <div className="space-y-1 p-3 bg-[#0f172a] rounded-lg border border-[#475569] max-h-64 overflow-y-auto">
                      <div className="text-xs text-gray-400 mb-2">已选成员 ({selectedMembers.length})</div>
                      {selectedMembers.map((member, index) => {
                        const user = getUserById(member.userId);
                        if (!user) return null;
                        return (
                          <div key={index} className="flex items-center justify-between p-2 bg-[#1e293b] rounded">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <span className="text-sm truncate">{user.name}</span>
                              <Select
                                value={member.role}
                                onValueChange={(value) => {
                                  const updated = [...selectedMembers];
                                  updated[index] = { ...updated[index], role: value as MemberRole };
                                  setSelectedMembers(updated);
                                }}
                              >
                                <SelectTrigger className="h-6 w-24 bg-[#0f172a] border-[#475569] text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-[#1e293b] border-[#475569]">
                                  <SelectItem value="admin" className="text-white text-xs">管理员</SelectItem>
                                  <SelectItem value="member" className="text-white text-xs">成员</SelectItem>
                                  <SelectItem value="viewer" className="text-white text-xs">观察者</SelectItem>
                                </SelectContent>
                              </Select>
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
                  ) : (
                    <div className="p-4 bg-[#0f172a] rounded-lg border border-[#475569] text-center">
                      <Users className="h-8 w-8 text-gray-500 mx-auto mb-2" />
                      <p className="text-sm text-gray-400">暂无成员，请添加项目成员</p>
                    </div>
                  )}
                </div>
              )}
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
                projectGroups={projectGroups}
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
        onUpdate={handleTaskUpdate}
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
