/**
 * 重点项目卡片组件（完全复刻项目管理页面的样式）
 *
 * 展示单个重点项目的概览信息
 */

'use client';

import { memo } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, Users, Zap, MoreVertical, Edit, Archive, Trash2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NotebookButton } from '@/components/notebook/NotebookButton';
import type { FeaturedProject } from '@/types/workspace';

interface ProjectCardProps {
  project: FeaturedProject;
  onToggleFeatured?: (projectId: string, e: React.MouseEvent) => void;
  isTogglingFeatured?: boolean;
  onEdit?: (projectId: string, e: React.MouseEvent) => void;
}

/**
 * 根据优先级返回对应的徽章样式
 */
function getPriorityBadge(priority: FeaturedProject['priority']) {
  const priorityConfig = {
    urgent: {
      label: '紧急',
      className: 'bg-red-500/10 text-red-400 border-red-500/20',
    },
    high: {
      label: '高',
      className: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    },
    medium: {
      label: '中',
      className: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    },
    low: {
      label: '低',
      className: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
    },
  };

  const config = priorityConfig[priority] || priorityConfig.medium;
  return <span className={`px-2 py-0.5 text-xs rounded border ${config.className}`}>{config.label}</span>;
}

/**
 * 根据状态返回对应的圆点颜色
 */
function getStatusColor(status: FeaturedProject['status']) {
  const statusColors = {
    planning: 'bg-gray-500',
    in_progress: 'bg-blue-500',
    completed: 'bg-green-500',
    archived: 'bg-yellow-500',
  };
  return statusColors[status] || 'bg-gray-500';
}

/**
 * 根据状态返回对应的文字
 */
function getStatusText(status: FeaturedProject['status']) {
  const statusText = {
    planning: '规划中',
    in_progress: '进行中',
    completed: '已完成',
    archived: '已归档',
  };
  return statusText[status] || '规划中';
}

/**
 * 重点项目卡片组件（使用 memo 优化性能）
 */
export const ProjectCard = memo(function ProjectCard({ project, onToggleFeatured, isTogglingFeatured, onEdit }: ProjectCardProps) {
  return (
    <div className="relative bg-[#0f172a] border border-[#475569] rounded-lg overflow-hidden hover:border-blue-500 transition-all group">
      {/* 卡片头部：项目名称 + 优先级徽章 + 操作按钮 */}
      <div className="p-4 pb-3">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex-1 min-w-0">
            <Link href={`/kanban?projectId=${project.id}`}>
              <h3 className="font-medium text-white group-hover:text-blue-400 transition-colors line-clamp-2 cursor-pointer">
                {project.name}
              </h3>
            </Link>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {/* 闪电图标按钮 - 取消重点项目 */}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-yellow-500 hover:text-yellow-600 hover:bg-yellow-500/10"
              onClick={(e) => onToggleFeatured?.(project.id, e)}
              disabled={isTogglingFeatured}
              title="取消重点项目"
            >
              {isTogglingFeatured ? (
                <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <Zap className="h-4 w-4 fill-yellow-500" />
              )}
            </Button>
            {/* 笔记本按钮 */}
            <NotebookButton
              projectId={project.id}
              projectTitle={project.name}
              size="sm"
              className="h-8 w-8 text-gray-400 hover:text-white"
            />
            {/* 更多操作菜单 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-gray-400 hover:text-white"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit?.(project.id, e);
                  }}
                  className="text-white hover:bg-[#475569]"
                >
                  <Edit className="h-4 w-4 mr-2" />
                  编辑
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    window.location.href = '/projects';
                  }}
                  className="text-orange-400 hover:bg-[#475569]"
                >
                  <Archive className="h-4 w-4 mr-2" />
                  归档项目
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    window.location.href = '/projects';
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
        <div className="flex items-center justify-start">
          {getPriorityBadge(project.priority)}
        </div>
      </div>

      {/* 卡片内容 */}
      <div className="px-4 pb-4 space-y-3">
        {/* 进度条 */}
        <div className="space-y-1">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400" id={`progress-label-${project.id}`}>进度</span>
            <span className="text-white" id={`progress-value-${project.id}`}>{project.progress ?? 0}%</span>
          </div>
          <div
            className="h-2 bg-slate-600 rounded-full overflow-hidden border border-slate-500"
            role="progressbar"
            aria-labelledby={`progress-label-${project.id}`}
            aria-valuenow={project.progress ?? 0}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-describedby={`progress-value-${project.id}`}
          >
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-300 shadow-sm"
              style={{
                width: `${project.progress ?? 0}%`,
              }}
              data-progress={project.progress}
              data-project={project.name}
            />
          </div>
          {/* 🔍 调试信息 */}
          {project.name === 'IUR培训' && (
            <div className="text-xs text-yellow-400 mt-1">
              DEBUG: progress={project.progress}, completed={project.taskStats.completed}, active={project.taskStats.active}, total={project.taskStats.total}
            </div>
          )}
        </div>

        {/* 其他信息区域 */}
        <div className="space-y-3 pt-2">
          {/* 任务进度 */}
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <span className="text-gray-400">任务进度</span>
            </div>
            <span className="text-white" title={`活动任务数: ${project.taskStats.active}, 总任务数: ${project.taskStats.total}`}>
              {project.taskStats.completed}/{project.taskStats.active ?? project.taskStats.total}
            </span>
          </div>

          {/* 负责人信息 */}
          <div className="grid grid-cols-1 gap-2">
            {project.owner ? (
              <div className="flex items-center gap-2 text-sm">
                <Avatar className="w-5 h-5">
                  <AvatarImage src={project.owner.avatar || undefined} alt={project.owner.name} />
                  <AvatarFallback className="bg-blue-500/10 text-blue-400 text-[10px]">
                    {project.owner.name.slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-gray-400">{project.owner.name}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-gray-400" />
                <span className="text-gray-400">未分配负责人</span>
              </div>
            )}

            {/* 日期信息 */}
            {(project.endDate || project.startDate) && (
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-gray-400" />
                <span className="text-gray-400">
                  {project.endDate || project.startDate}
                </span>
              </div>
            )}

            {/* 状态信息 */}
            <div className="flex items-center gap-2 text-sm">
              <div className={`w-2 h-2 rounded-full ${getStatusColor(project.status)}`} />
              <span className="text-gray-400">{getStatusText(project.status)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // 自定义比较函数：当关键属性相同时返回 true（跳过重新渲染）
  // 不比较函数引用（onEdit、onToggleFeatured），因为父组件可能每次都创建新函数
  return (
    prevProps.project.id === nextProps.project.id &&
    prevProps.project.name === nextProps.project.name &&
    prevProps.project.progress === nextProps.project.progress &&
    prevProps.project.taskStats.completed === nextProps.project.taskStats.completed &&
    prevProps.project.taskStats.active === nextProps.project.taskStats.active &&
    prevProps.isTogglingFeatured === nextProps.isTogglingFeatured
    // 不比较 onEdit 和 onToggleFeatured 函数引用
  );
});
