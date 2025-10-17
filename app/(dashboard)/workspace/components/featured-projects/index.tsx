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
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { useState, useCallback, useTransition, useMemo } from 'react';
import type { MouseEvent } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from 'sonner';
import { toggleFeaturedProject, deleteProject, toggleArchiveProject } from '@/lib/services/projects';
import ProjectCardNeo from '@/components/projects/project-card-neo';
import { projectToCardSummary } from '@/components/projects/project-card-neo/transformers';
import type { Project, ProjectKeyResult } from '@/types';
import { useUser } from '@/contexts/auth-context';
import { useFilterStore } from '@/lib/stores/filter-store';
import { ProjectEditDialog } from '@/components/projects/project-edit-dialog';
import { TaskDetailDialog } from "@/components/task/task-detail-dialog";
import { useMembersStore } from "@/lib/stores/members-store";

interface FeaturedProjectsProps {
  initialData: Project[];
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

  // 任务详情对话框状态
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // TODO: 重新实现用户信息获取逻辑
  // const { getUserById } = useMembersStore();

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
              // TODO: 重新实现负责人信息获取逻辑
              // const ownerUser = project.owner ? getUserById(project.owner) : null;

              const summary = projectToCardSummary(project as Project, {
                href: `/kanban?projectId=${project.id}`,
                documents: (project as any).project_documents || [],
                // TODO: 重新实现 ownerOverride 逻辑
                // ownerOverride: ownerUser
                //   ? {
                //       id: ownerUser.id,
                //       name: ownerUser.name || ownerUser.email || project.owner,
                //       avatar: ownerUser.avatar || null,
                //     }
                //   : undefined,
              });

              return (
                <div key={project.id} role="listitem">
                  <ProjectCardNeo
                  data={summary}
                  onClick={() => router.push(`/kanban?projectId=${project.id}`)}
                  onViewDashboard={() => router.push(`/kanban?projectId=${project.id}`)}
                  onViewSandbox={() => router.push(`/projects/${project.id}/sandbox`)}
                  onAddTask={() => handleCreateTask(project.id)}
                  onToggleFeatured={() => {
                    void handleToggleFeatured(project.id, project.is_featured); // 使用项目的实际 is_featured 状态
                  }}
                  onEdit={() => {
                    void openEditDialog(project.id);
                  }}
                  onTaskClick={handleTaskClick}
                  onToggleKeyResultAchieved={(krId, isAchieved) =>
                    void handleToggleKeyResultAchieved(project.id, krId, isAchieved)
                  }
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
        onUpdate={() => {
          // 刷新项目数据
          refreshProjects();
        }}
      />
    </>
  );
}
