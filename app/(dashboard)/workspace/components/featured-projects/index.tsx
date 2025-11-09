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
import dynamic from 'next/dynamic';
import { useState, useCallback, useTransition, useMemo, useEffect } from 'react';
import type { MouseEvent } from 'react';
import { Button } from "@/components/ui/button";
import { toast } from 'sonner';
import { toggleFeaturedProject, deleteProject, toggleArchiveProject } from '@/lib/services/projects';
import type { Project, ProjectKeyResult } from '@/types';
import { useUser } from '@/contexts/auth-context';
import { useFilterStore } from '@/lib/stores/filter-store';
import { projectToCardSummary } from '@/components/projects/project-card-neo/transformers';
import { getCachedProjectSummary } from '@/lib/utils/project-cache';

interface FeaturedProjectsProps {
  initialData: Project[];
}

// 常量定义 - 最多显示 10 个重点项目（支持多用户场景）
const MAX_FEATURED_PROJECTS = 10;

const ProjectCardNeo = dynamic(
  () => import('@/components/projects/project-card-neo').then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <div className="h-full min-h-[220px] rounded-xl bg-gradient-to-br from-[#12223f]/60 to-[#0f172a]/80 backdrop-blur-sm animate-pulse" />
    ),
  }
);

const ProjectEditDialog = dynamic(
  () => import('@/components/projects/project-edit-dialog').then((mod) => mod.ProjectEditDialog),
  { ssr: false }
);

const TaskDetailDialog = dynamic(
  () => import('@/components/task/task-detail').then((mod) => mod.TaskDetailDialog),
  { ssr: false }
);

export function FeaturedProjects({ initialData }: FeaturedProjectsProps) {
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isPending, startTransition] = useTransition();
  const [allProjects, setAllProjects] = useState(initialData);
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);

  // ✅ 关键修复: 当 initialData 变化时(比如 router.refresh() 后),同步更新本地 state
  useEffect(() => {
    setAllProjects(initialData);
  }, [initialData]);

  // 获取当前用户和过滤状态
  const user = useUser();
  const userId = user?.id;
  const isAuthenticated = Boolean(user);
  const { showOnlyMyProjects, setShowOnlyMyProjects } = useFilterStore();

  // 客户端过滤项目 - 使用 useMemo 避免不必要的重新计算
  const projects = useMemo(() => {
    // 如果用户未登录,返回空数组(安全考虑)
    if (!isAuthenticated || !userId) {
      console.warn('[工作台] 用户未登录,无法显示重点项目');
      return [];
    }

    // 如果不过滤,返回全部项目
    if (!showOnlyMyProjects) {
      return allProjects;
    }

    // 过滤出当前用户创建的项目(通过 created_by 字段)
    return allProjects.filter(project => project.created_by === userId);
  }, [allProjects, showOnlyMyProjects, userId, isAuthenticated]);

  // 编辑对话框相关状态
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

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


  // 刷新项目数据
  const refreshProjects = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router, startTransition]);

  // 打开编辑对话框
  const openEditDialog = useCallback((projectId: string, e?: MouseEvent) => {
    e?.stopPropagation?.();

    // 查找项目
    const project = projects.find(p => p.id === projectId);
    if (!project) {
      toast.error('项目不存在');
      return;
    }

    setSelectedProject(project);
    setIsEditDialogOpen(true);
  }, [projects]);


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

      if (!isFeatured) {
        setAllProjects(prev =>
          prev.map(project =>
            project.id === projectId ? { ...project, is_featured: true } : project
          )
        );
      }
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
  }, [togglingFeaturedId]);

  // 处理新建任务
  const handleCreateTask = useCallback((projectId: string) => {
    // 跳转到看板页面并传递项目ID，看板页面会自动打开新建任务对话框
    router.push(`/kanban?projectId=${projectId}&createTask=true`);
  }, [router]);

  // 处理切换关键结果达成状态 - 使用乐观更新
  const handleToggleKeyResultAchieved = useCallback(async (projectId: string, krId: string, isAchieved: boolean) => {
    // 乐观更新：立即更新本地状态
    setAllProjects(prevProjects =>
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
    } catch (error: unknown) {
      console.error("切换关键结果状态失败:", error);
      // 回滚：恢复原状态
      setAllProjects(prevProjects =>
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

  // 处理删除项目
  const handleDeleteProject = useCallback(async (projectId: string) => {
    if (!confirm("确定要删除这个项目吗？此操作不可恢复！")) {
      return;
    }

    // 保存旧状态用于回滚
    const prevProjects = allProjects;

    // 乐观更新：立即从列表中移除
    setAllProjects(prevProjects => prevProjects.filter(p => p.id !== projectId));
    toast.success("项目删除成功");

    try {
      await deleteProject(projectId);
      // 刷新路由数据
      router.refresh();
    } catch (error: unknown) {
      console.error("删除项目失败:", error);
      // 回滚
      setAllProjects(prevProjects);
      toast.error((error as Error)?.message || "删除失败，请重试");
    }
  }, [allProjects, router]);

  // 处理归档/取消归档项目
  const handleArchive = useCallback(async (projectId: string, isArchived: boolean) => {
    // 乐观更新：立即更新本地状态
    setAllProjects(prevProjects =>
      prevProjects.map(p =>
        p.id === projectId ? { ...p, status: isArchived ? 'archived' : 'planning', is_archived: isArchived } as Project : p
      )
    );
    toast.success(isArchived ? "项目已归档" : "项目已恢复");

    try {
      await toggleArchiveProject(projectId, isArchived);
      // 刷新路由数据
      router.refresh();
    } catch (error: unknown) {
      console.error("归档项目失败:", error);
      // 回滚：恢复原状态
      setAllProjects(prevProjects =>
        prevProjects.map(p =>
          p.id === projectId ? { ...p, status: isArchived ? 'planning' : 'archived', is_archived: !isArchived } as Project : p
        )
      );
      toast.error((error as Error)?.message || "操作失败，请重试");
    }
  }, [router]);

  // 1.10 创建稳定的回调工厂
  const createStableCallbacks = useCallback((project: Project) => {
    return {
      onViewDashboard: () => router.push(`/kanban?projectId=${project.id}`),
      onViewSandbox: () => router.push(`/projects/${project.id}/sandbox`),
      onViewNotebook: () => router.push(`/notebooks?project_id=${project.id}`),
      onToggleFeatured: () => {
        void handleToggleFeatured(project.id, project.is_featured);
      },
      onEdit: () => {
        void openEditDialog(project.id);
      },
      onArchive: () => {
        void handleArchive(project.id, !(project.status === 'archived'));
      },
      onDelete: () => {
        void handleDeleteProject(project.id);
      },
      onAddTask: () => handleCreateTask(project.id),
      onToggleKeyResultAchieved: (krId: string, isAchieved: boolean) =>
        void handleToggleKeyResultAchieved(project.id, krId, isAchieved),
    };
  }, [router, handleToggleFeatured, handleArchive, handleDeleteProject, handleCreateTask, handleToggleKeyResultAchieved, openEditDialog]);

  const projectSummaries = useMemo(() => {
    return projects.map(project => ({
      project,
      summary: getCachedProjectSummary(
        project as Project,
        {
          href: `/kanban?projectId=${project.id}`,
          documents: (project as any).project_documents || [],
        },
        projectToCardSummary
      ),
    }));
  }, [projects]);

  // 空状态处理 - 使用本地状态
  if (projects.length === 0) {
    // 检查是否是过滤导致的空状态
    const isFilteredEmpty = showOnlyMyProjects && allProjects.length > 0;

    return (
      <section className="space-y-4">
        {/* 模块标题 */}
        <div className="flex items-center gap-3 pb-3 border-b border-white/5">
          <h2 className="text-lg font-semibold text-white">⚡ 重点项目</h2>
        </div>

        {/* 空状态内容 */}
        <div className="flex flex-col items-center justify-center py-12 text-gray-400">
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
      </section>
    );
  }

  return (
    <>
      <section className="space-y-4">
        {/* 模块标题 */}
        <div className="flex items-center gap-3 pb-3 border-b border-white/5">
          <h2 className="text-lg font-semibold text-white">⚡ 重点项目</h2>
          <span className="text-xs text-gray-500">
            {projects.length} / {MAX_FEATURED_PROJECTS}
          </span>
        </div>

        {/* 项目网格 */}
        <div
          className="grid gap-4 grid-cols-3"
          role="list"
          aria-label="重点项目列表"
        >
          {projectSummaries.map(({ project, summary }) => {
            // 1.11 为每个项目创建稳定的回调
            const callbacks = createStableCallbacks(project);

            return (
              <div key={project.id} role="listitem">
                <ProjectCardNeo
                  data={summary}
                  onClick={() => router.push(`/kanban?projectId=${project.id}`)} // onClick 可以不稳定，因为通常只在点击时触发
                  onTaskClick={handleTaskClick} // 已经是稳定的
                  isTogglingFeatured={togglingFeaturedId === project.id}
                  {...callbacks} // 1.12 传递稳定的回调
                />
              </div>
            );
          })}
        </div>

        {/* 提示：最多显示数量 */}
        {projects.length === MAX_FEATURED_PROJECTS && (
          <p className="text-xs text-gray-500 text-center pt-2">
            已达到最多显示数量
          </p>
        )}
      </section>

      {/* 编辑项目对话框 - 使用统一组件 */}
      <ProjectEditDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        project={selectedProject}
        onSuccess={refreshProjects}
      />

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
        onTaskUpdate={() => {
          // 刷新项目数据
          refreshProjects();
        }}
      />
    </>
  );
}
