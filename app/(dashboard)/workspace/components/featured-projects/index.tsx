/**
 * 重点项目模块 (Client Component)
 *
 * 职责：
 * - 展示用户标记的重点项目（最多6个）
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
import { useState, useCallback, useTransition } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Zap } from 'lucide-react';
import { toast } from 'sonner';
import { toggleFeaturedProject } from '@/lib/services/projects';
import type { FeaturedProject } from '@/types/workspace';

interface FeaturedProjectsProps {
  initialData: FeaturedProject[];
}

// 常量定义
const MAX_FEATURED_PROJECTS = 6;

export function FeaturedProjects({ initialData }: FeaturedProjectsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [projects, setProjects] = useState(initialData);
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);

  // 取消重点项目 - 使用乐观更新
  const handleToggleFeatured = useCallback(async (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (togglingFeaturedId) return;

    setTogglingFeaturedId(projectId);

    // 乐观更新：立即从UI中移除项目，使用函数式更新保存旧状态
    let previousProjects: FeaturedProject[] = [];
    setProjects(prev => {
      previousProjects = prev;
      return prev.filter(p => p.id !== projectId);
    });

    try {
      await toggleFeaturedProject(projectId, false);
      toast.success("已取消重点项目");

      // 使用 startTransition 进行非阻塞刷新（同步其他可能的数据变化）
      startTransition(() => {
        router.refresh();
      });
    } catch (error) {
      console.error('取消重点项目失败:', {
        projectId,
        errorType: error?.constructor?.name || 'Unknown',
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      });

      // 回滚乐观更新
      setProjects(previousProjects);

      // 区分错误类型给出不同提示
      if (error instanceof Error) {
        if (error.message.includes('网络') || error.message.includes('Network')) {
          toast.error('网络连接失败，请检查网络后重试');
        } else if (error.message.includes('权限') || error.message.includes('Permission')) {
          toast.error('没有操作权限，请联系管理员');
        } else {
          toast.error(error.message || '操作失败，请重试');
        }
      } else {
        toast.error('操作失败，请重试');
      }
    } finally {
      setTogglingFeaturedId(null);
    }
  }, [togglingFeaturedId, router, startTransition]);

  // 空状态处理 - 使用本地状态
  if (!projects || projects.length === 0) {
    return (
      <Card className="bg-[#1e293b] border-[#475569] min-h-[320px]">
        <CardHeader className="pb-4">
          <CardTitle className="text-white flex items-center gap-2">
            <span className="text-2xl">⚡</span>
            <span>重点项目</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-gray-400">
            <span className="text-4xl mb-3">⚡</span>
            <p className="text-center">暂无重点项目</p>
            <p className="text-sm text-gray-500 mt-2">
              在项目列表中点击闪电图标可标记重点项目（最多{MAX_FEATURED_PROJECTS}个）
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4 border-[#475569] text-gray-300 hover:bg-[#475569]"
              onClick={() => router.push('/projects')}
            >
              前往项目列表
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1e293b] border-[#475569] min-h-[320px]">
      <CardHeader className="pb-4">
        <CardTitle className="text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">⚡</span>
            <span>重点项目</span>
          </div>
          <Badge variant="secondary" className="font-normal">
            {projects.length}/{MAX_FEATURED_PROJECTS}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((project) => (
            <div
              key={project.id}
              className="bg-[#0f172a] rounded-lg p-4 hover:bg-[#475569]/20 transition-colors cursor-pointer group border border-[#475569] hover:border-[#3b82f6]"
              onClick={() => router.push(`/kanban?projectId=${project.id}`)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-start gap-2 flex-1 min-w-0">
                  <div className="flex-1 min-w-0">
                    <h4 className="text-white font-medium truncate group-hover:text-[#3b82f6] transition-colors">
                      {project.name}
                    </h4>
                    <p className="text-xs text-gray-400 mt-1">
                      {project.projectGroup.name || '未分组'}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0 text-yellow-500 hover:text-yellow-600 hover:bg-yellow-500/10 transition-all"
                    onClick={(e) => handleToggleFeatured(project.id, e)}
                    disabled={togglingFeaturedId === project.id}
                    title="取消重点项目"
                  >
                    {togglingFeaturedId === project.id ? (
                      <div className="h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Zap className="h-3 w-3 fill-yellow-500" />
                    )}
                  </Button>
                </div>
                <Badge className={`text-xs shrink-0 ml-2 ${
                  project.priority === 'urgent' ? 'bg-red-500/20 text-red-500' :
                  project.priority === 'high' ? 'bg-orange-500/20 text-orange-500' :
                  project.priority === 'medium' ? 'bg-blue-500/20 text-blue-500' :
                  'bg-gray-500/20 text-gray-500'
                }`}>
                  {project.priority === 'urgent' ? '紧急' :
                   project.priority === 'high' ? '高' :
                   project.priority === 'medium' ? '中' : '低'}
                </Badge>
              </div>

              <div className="space-y-1 mb-3">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">进度</span>
                  <span className="text-white">{project.progress || 0}%</span>
                </div>
                <div className="h-1.5 bg-[#1e293b] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${project.progress || 0}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1 text-gray-400">
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{project.taskStats.completed || 0}/{project.taskStats.total || 0} 任务</span>
                </div>
                <div className={`flex items-center gap-1 ${
                  project.status === 'active' ? 'text-blue-500' :
                  project.status === 'completed' ? 'text-green-500' :
                  'text-gray-400'
                }`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${
                    project.status === 'active' ? 'bg-blue-500' :
                    project.status === 'completed' ? 'bg-green-500' :
                    'bg-gray-400'
                  }`} />
                  <span>
                    {project.status === 'planning' ? '规划中' :
                     project.status === 'active' ? '进行中' :
                     project.status === 'completed' ? '已完成' :
                     project.status === 'on_hold' ? '搁置中' : '已取消'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 提示：最多显示数量 */}
        {projects.length === MAX_FEATURED_PROJECTS && (
          <p className="text-xs text-gray-500 text-center mt-4">
            最多显示 {MAX_FEATURED_PROJECTS} 个重点项目
          </p>
        )}
      </CardContent>
    </Card>
  );
}
