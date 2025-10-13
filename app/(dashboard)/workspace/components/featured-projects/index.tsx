/**
 * 重点项目模块 (Client Component)
 *
 * 职责：
 * - 展示用户标记的重点项目（最多10个，支持多用户）
 * - 提供项目概览信息：进度、任务统计、状态
 * - 支持快速跳转到项目看板
 * - 支持取消重点项目标记
 *
 * 改为客户端组件的原因：
 * - 需要交互功能（取消重点项目）
 * - 需要状态管理（loading状态）
 * - 需要路由跳转（router.push）
 */

"use client";

import { useRouter } from 'next/navigation';
import { useState, useCallback, useTransition, useMemo } from 'react';
import type { MouseEvent } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from 'sonner';
import { toggleFeaturedProject, updateProject, getProjectGroups, deleteProject, toggleArchiveProject } from '@/lib/services/projects';
import ProjectCardNeo from '@/components/projects/project-card-neo';
import { projectToCardSummary } from '@/components/projects/project-card-neo/transformers';
import type { Project } from '@/types';
import { useUser } from '@/store/auth-store';
import { useFilterStore } from '@/lib/stores/filter-store';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { ProjectStatus as DBProjectStatus } from "@/types";
import { Priority as ProjectPriority } from "@/types";
import { Loader2, Plus, X, Users } from "lucide-react";
import { TaskDetailDialog } from "@/components/task/task-detail-dialog";

interface FeaturedProjectsProps {
  initialData: Project[];
}

// 项目组类型定义
interface ProjectGroup {
  id: string;
  name: string;
  color?: string | null;
}

// 常量定义 - 最多显示 10 个重点项目（支持多用户场景）
const MAX_FEATURED_PROJECTS = 10;

// 优先级颜色映射（与项目管理页面保持一致）
const getPriorityColor = (priority: string | null) => {
  switch (priority) {
    case "urgent":
      return "bg-red-500/10 text-red-400 border-red-500/20";
    case "high":
      return "bg-orange-500/10 text-orange-400 border-orange-500/20";
    case "medium":
      return "bg-blue-500/10 text-blue-400 border-blue-500/20";
    case "low":
      return "bg-gray-500/10 text-gray-400 border-gray-500/20";
    default:
      return "bg-gray-500/10 text-gray-400 border-gray-500/20";
  }
};

// 状态颜色映射（与项目管理页面保持一致）
const getStatusColor = (status: string | null) => {
  switch (status) {
    case "planning":
      return "bg-gray-500";
    case "in_progress":
      return "bg-blue-500";
    case "completed":
      return "bg-green-500";
    case "archived":
      return "bg-yellow-500";
    default:
      return "bg-gray-500";
  }
};

export function FeaturedProjects({ initialData }: FeaturedProjectsProps) {
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isPending, startTransition] = useTransition();
  const [allProjects, setAllProjects] = useState(initialData);
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);

  // 获取当前用户和过滤状态
  const user = useUser();
  const { showOnlyMyProjects, setShowOnlyMyProjects } = useFilterStore();

  // 客户端过滤项目 - 使用 useMemo 避免不必要的重新计算
  const projects = useMemo(() => {
    // 如果用户未登录,返回空数组(安全考虑)
    if (!user) {
      console.warn('[工作台] 用户未登录,无法显示重点项目');
      return [];
    }

    // 如果不过滤,返回全部项目
    if (!showOnlyMyProjects) {
      return allProjects;
    }

    // 过滤出当前用户创建的项目(通过 created_by 字段)
    const userId = user.id;
    return allProjects.filter(project => project.created_by === userId);
  }, [allProjects, showOnlyMyProjects, user?.id]); // 只依赖 user.id,避免不必要的重新计算

  // 编辑对话框相关状态
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);

  // 表单数据
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    group_id: "",
    status: "planning" as DBProjectStatus,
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

  // 成员选择相关状态
  const [selectedMembers, setSelectedMembers] = useState<Array<{ userId: string; role: MemberRole }>>([]);
  const [tempUserId, setTempUserId] = useState<string>('');
  const [tempUserRole, setTempUserRole] = useState<MemberRole>('member');
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);

  // 任务详情对话框状态
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // 获取store方法
  const { addProjectMember, getUserById } = useMembersStore();

  // 处理任务点击
  const handleTaskClick = useCallback((taskId: string) => {
    if (!taskId || typeof taskId !== 'string') {
      toast.error('无效的任务ID');
      return;
    }
    setSelectedTaskId(taskId);
    setTaskDetailOpen(true);
  }, []);

  // 加载项目组数据
  const loadProjectGroups = useCallback(async () => {
    try {
      const groups = await getProjectGroups();
      if (!groups || groups.length === 0) {
        toast.warning('暂无项目组，请先在项目管理页面创建项目组');
      }
      setProjectGroups(groups || []);
    } catch (error) {
      console.error('加载项目组失败:', error);
      toast.error('加载项目组失败，请稍后重试');
      setProjectGroups([]); // 确保状态一致
    }
  }, []);

  // 重置表单
  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      description: "",
      group_id: "",
      status: "planning" as DBProjectStatus,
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
    setSelectedMembers([]);
    setTempUserId('');
    setTempUserRole('member');
  }, []);

  // 刷新项目数据
  const refreshProjects = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router, startTransition]);

  // 打开编辑对话框
  const openEditDialog = useCallback(async (projectId: string, e?: MouseEvent) => {
    e?.stopPropagation?.();

    // 查找项目
    const project = projects.find(p => p.id === projectId);
    if (!project) {
      toast.error('项目不存在');
      return;
    }

    setSelectedProject(project);

    // ✅ 将 OKR 和风险数组转换回文本格式（与项目管理页面保持一致）
    const keyResultsText = Array.isArray(project.okr_key_results)
      ? project.okr_key_results.map(kr => kr.title).join("\n")
      : "";
    const risksText = Array.isArray(project.risk_register)
      ? project.risk_register.map(r => r.title).join("\n")
      : "";

    // ✅ 修复预算字段回显逻辑: 与项目管理页面保持一致的优先级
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
      console.debug(`[工作台编辑对话框] 项目 ${project.id} 数据回显:`, {
        'project.name': project.name,
        'project.description': project.description,
        'project.project_group_id': project.project_group_id,
        'project.status': project.status,
        'project.priority': project.priority,
        'project.start_date': project.start_date,
        'project.estimated_end_date': project.estimated_end_date,
        'project.owner': project.owner,
        '预算数据': {
          'budget_detail?.total_budget': project.budget_detail?.total_budget,
          'project.budget': project.budget,
          'project.total_budget': project.total_budget,
          '最终budgetValue': budgetValue,
        }
      });
    }

    setFormData({
      name: project.name,
      description: project.description || "",
      group_id: project.project_group_id || "",
      status: (project.status || "planning") as DBProjectStatus,
      priority: (project.priority || "medium") as ProjectPriority,
      start_date: project.start_date || "",
      end_date: project.estimated_end_date || "",
      owner: project.owner || "",
      budget: budgetValue !== null && budgetValue !== undefined ? budgetValue.toString() : "",
      actual_cost: actualCostValue !== null && actualCostValue !== undefined ? actualCostValue.toString() : "",
      okr_objective: project.okr_objective || "",
      okr_key_results_text: keyResultsText,
      risk_register_text: risksText,
    });

    // 加载项目组数据
    await loadProjectGroups();

    // 先打开对话框，显示加载状态
    setIsEditDialogOpen(true);
    setIsLoadingMembers(true);

    // 异步加载项目的现有成员
    try {
      const store = useMembersStore.getState();
      if (!store.initialized) {
        // 等待 initialize 完成
        await store.initialize();
      }

      const existingMembers = store.getProjectMembers(projectId);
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
  }, [projects, loadProjectGroups]);

  // 辅助函数：将字符串转换为数字（处理空字符串和无效数字）
  const parseNumber = (value: string): number | undefined => {
    if (!value || value.trim() === '') return undefined;
    const num = parseFloat(value);
    return isNaN(num) ? undefined : num;
  };

  // 处理编辑项目
  const handleEditProject = useCallback(async () => {
    if (!selectedProject || !formData.name) {
      toast.error("请填写必填字段");
      return;
    }

    // 日期验证：结束日期不能早于开始日期
    if (formData.start_date && formData.end_date) {
      const startDate = new Date(formData.start_date);
      const endDate = new Date(formData.end_date);
      if (endDate < startDate) {
        toast.error("结束日期不能早于开始日期");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const parseKeyResults = (text: string) =>
        text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((title, index) => ({ id: `kr-${index}`, title }));

      const parseRisks = (text: string) =>
        text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((title, index) => ({ id: `risk-${index}`, title }));

      // 准备项目数据（将空字符串转换为 undefined，避免数据库日期字段错误）
      const projectData = {
        name: formData.name,
        description: formData.description || undefined,
        group_id: formData.group_id || undefined,
        status: formData.status,
        priority: formData.priority,
        start_date: formData.start_date || undefined,
        end_date: formData.end_date || undefined,
        owner: formData.owner || undefined,
        budget: parseNumber(formData.budget),        // 字符串转数字
        actual_cost: parseNumber(formData.actual_cost), // 字符串转数字
        okr_objective: formData.okr_objective || undefined,
        okr_key_results: parseKeyResults(formData.okr_key_results_text),
        risk_register: parseRisks(formData.risk_register_text),
      };

      // ✅ 乐观更新：立即更新本地状态，避免整页刷新
      setAllProjects(prev => prev.map(p => {
        if (p.id === selectedProject.id) {
          // 类型安全的预算值转换
          const budgetValue = typeof projectData.budget === 'string'
            ? parseFloat(projectData.budget)
            : projectData.budget;
          const actualCostValue = typeof projectData.actual_cost === 'string'
            ? parseFloat(projectData.actual_cost)
            : projectData.actual_cost;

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
          } as Project;
        }
        return p;
      }));

      await updateProject(selectedProject.id, projectData);

      // 同步成员列表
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

      // 构建反馈消息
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
      // ✅ 移除 refreshProjects()：已使用乐观更新，无需整页刷新
    } catch (error) {
      console.error("更新项目失败:", error);
      toast.error("更新项目失败，请重试");

      // ❌ 更新失败，回滚乐观更新
      refreshProjects();
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedProject, formData, selectedMembers, addProjectMember, getUserById, resetForm, refreshProjects]);

  // 切换重点项目状态
  const handleToggleFeatured = useCallback(async (projectId: string, isFeatured: boolean) => {
    if (togglingFeaturedId) return;

    setTogglingFeaturedId(projectId);

    // 如果是取消重点项目，使用乐观更新
    let previousProjects: Project[] = [];
    if (isFeatured) {
      // 取消重点项目 - 乐观更新
      setAllProjects(prev => {
        previousProjects = prev;
        return prev.filter(p => p.id !== projectId);
      });
    }

    try {
      await toggleFeaturedProject(projectId, !isFeatured);
      toast.success(isFeatured ? "已取消重点项目" : "已设为重点项目");

      // 刷新数据
      startTransition(() => {
        router.refresh();
      });
    } catch (error) {
      console.error('切换重点项目状态失败:', error);

      // 如果是取消重点，回滚乐观更新
      if (isFeatured) {
        setAllProjects(previousProjects);
      }

      toast.error((error as Error)?.message || '操作失败，请重试');
    } finally {
      setTogglingFeaturedId(null);
    }
  }, [togglingFeaturedId, router, startTransition]);

  // 删除项目
  const handleDelete = useCallback(async (projectId: string) => {
    if (!confirm('确定要删除这个项目吗？此操作不可撤销。')) {
      return;
    }

    try {
      await deleteProject(projectId);
      toast.success('项目已删除');
      refreshProjects();
    } catch (error) {
      console.error('删除项目失败:', error);
      toast.error((error as Error)?.message || '删除失败，请重试');
    }
  }, [refreshProjects]);

  // 归档/恢复项目
  const handleArchive = useCallback(async (projectId: string, isArchived: boolean) => {
    try {
      await toggleArchiveProject(projectId, !isArchived);
      toast.success(isArchived ? '项目已恢复' : '项目已归档');
      refreshProjects();
    } catch (error) {
      console.error('归档/恢复项目失败:', error);
      toast.error((error as Error)?.message || '操作失败，请重试');
    }
  }, [refreshProjects]);

  // 处理新建任务
  const handleCreateTask = useCallback((projectId: string) => {
    // 跳转到看板页面并传递项目ID，看板页面会自动打开新建任务对话框
    router.push(`/kanban?projectId=${projectId}&createTask=true`);
  }, [router]);

  // 空状态处理 - 使用本地状态
  if (projects.length === 0) {
    // 检查是否是过滤导致的空状态
    const isFilteredEmpty = showOnlyMyProjects && allProjects.length > 0;

    return (
      <Card className="bg-[#1e293b] border-[#475569] min-h-[320px]">
        <CardContent className="pt-6">
          <div className="flex-col items-center justify-center py-12 text-gray-400">
            <span className="text-4xl mb-3">
              {isFilteredEmpty ? '🔍' : '⚡'}
            </span>
            <p className="text-center">
              {isFilteredEmpty ? '没有找到您创建的重点项目' : '暂无重点项目'}
            </p>
            <p className="text-sm text-gray-500 mt-2">
              {isFilteredEmpty
                ? '尝试切换到"全部项目"查看其他成员的重点项目'
                : `在项目列表中点击闪电图标可标记重点项目(最多${MAX_FEATURED_PROJECTS}个)`
              }
            </p>
            {isFilteredEmpty ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-4 border-[#475569] text-gray-300 hover:bg-[#475569]"
                onClick={() => setShowOnlyMyProjects(false)}
              >
                显示全部项目
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="mt-4 border-[#475569] text-gray-300 hover:bg-[#475569]"
                onClick={() => router.push('/projects')}
              >
                前往项目列表
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="bg-[#1e293b] border-[#475569] min-h-[320px]">
        <CardContent className="pt-6">
          <div
            className="grid gap-4 sm:gap-5 lg:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
            role="list"
            aria-label="重点项目列表"
          >
            {projects.map((project: any) => {
              // 获取负责人信息（与项目管理页面保持一致）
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
                <div key={project.id} role="listitem">
                  <ProjectCardNeo
                  data={summary}
                  onClick={() => router.push(`/kanban?projectId=${project.id}`)}
                  onViewDashboard={() => router.push(`/kanban?projectId=${project.id}`)}
                  onAddTask={() => handleCreateTask(project.id)}
                  onToggleFeatured={() => {
                    void handleToggleFeatured(project.id, project.is_featured); // 使用项目的实际 is_featured 状态
                  }}
                  onEdit={() => {
                    void openEditDialog(project.id);
                  }}
                  onTaskClick={handleTaskClick}
                  isTogglingFeatured={togglingFeaturedId === project.id}
                  />
                </div>
              );
            })}
          </div>

          {/* 提示：最多显示数量 */}
          {projects.length === MAX_FEATURED_PROJECTS && (
            <p className="text-xs text-gray-500 text-center mt-4">
              最多显示 {MAX_FEATURED_PROJECTS} 个重点项目
            </p>
          )}
        </CardContent>
      </Card>

      {/* 编辑项目对话框 */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-2xl max-h-[90vh] overflow-y-auto">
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
                onValueChange={(value) => setFormData({ ...formData, status: value as DBProjectStatus })}
              >
                <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1e293b] border-[#475569]">
                  <SelectItem value="planning" className="text-white">规划中</SelectItem>
                  <SelectItem value="in_progress" className="text-white">进行中</SelectItem>
                  <SelectItem value="completed" className="text-white">已完成</SelectItem>
                  <SelectItem value="archived" className="text-white">已归档</SelectItem>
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
            disabled={isSubmitting}
            className="bg-[#3b82f6] hover:bg-[#2563eb]"
          >
            {isSubmitting ? '保存中...' : '保存'}
          </Button>
        </DialogFooter>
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
        onUpdate={() => {
          // 刷新项目数据
          refreshProjects();
        }}
      />
    </>
  );
}
