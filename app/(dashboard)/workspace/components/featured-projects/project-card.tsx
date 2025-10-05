/**
 * 重点项目卡片组件
 *
 * 展示单个重点项目的概览信息
 */

import Link from 'next/link';
import { format, parseISO, differenceInDays } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { Calendar, CheckCircle2, Circle, AlertCircle } from 'lucide-react';
import type { FeaturedProject } from '@/types/workspace';

interface ProjectCardProps {
  project: FeaturedProject;
}

/**
 * 根据项目状态返回对应的徽章样式
 */
function getStatusBadge(status: FeaturedProject['status']) {
  const statusConfig = {
    planning: {
      label: '规划中',
      className: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
    },
    active: {
      label: '进行中',
      className: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    },
    completed: {
      label: '已完成',
      className: 'bg-green-500/10 text-green-400 border-green-500/20',
    },
    on_hold: {
      label: '暂停',
      className: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    },
    cancelled: {
      label: '已取消',
      className: 'bg-red-500/10 text-red-400 border-red-500/20',
    },
  };

  const config = statusConfig[status] || statusConfig.planning;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${config.className}`}
    >
      {config.label}
    </span>
  );
}

/**
 * 根据截止日期计算剩余天数并返回提示样式
 */
function getDueDateInfo(endDate: string | null | undefined) {
  if (!endDate) return null;

  const today = new Date();
  const dueDate = parseISO(endDate);
  const daysRemaining = differenceInDays(dueDate, today);

  if (daysRemaining < 0) {
    return {
      text: `已逾期 ${Math.abs(daysRemaining)} 天`,
      className: 'text-red-400',
      icon: <AlertCircle className="w-3 h-3" />,
    };
  }

  if (daysRemaining === 0) {
    return {
      text: '今天截止',
      className: 'text-yellow-400',
      icon: <AlertCircle className="w-3 h-3" />,
    };
  }

  if (daysRemaining <= 7) {
    return {
      text: `还剩 ${daysRemaining} 天`,
      className: 'text-yellow-400',
      icon: <Calendar className="w-3 h-3" />,
    };
  }

  return {
    text: format(dueDate, 'MM月dd日', { locale: zhCN }),
    className: 'text-gray-400',
    icon: <Calendar className="w-3 h-3" />,
  };
}

export function ProjectCard({ project }: ProjectCardProps) {
  const dueDateInfo = getDueDateInfo(project.endDate);

  return (
    <Link
      href={`/projects/${project.id}`}
      className="block bg-[#0f172a] rounded-lg p-4 border border-[#475569] hover:border-blue-500/50 transition-all duration-200 hover:shadow-lg hover:shadow-blue-500/10"
    >
      {/* 卡片头部：项目名和状态 */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          {/* 项目组颜色标记 */}
          {project.projectGroup.color && (
            <div
              className="w-1 h-4 rounded-full mb-2"
              style={{ backgroundColor: project.projectGroup.color }}
              aria-label={`项目组: ${project.projectGroup.name}`}
            />
          )}

          <h3 className="text-base font-semibold text-white truncate mb-1">
            {project.name}
          </h3>

          <p className="text-xs text-gray-500">
            {project.projectGroup.name}
          </p>
        </div>

        {getStatusBadge(project.status)}
      </div>

      {/* 项目描述（截断） */}
      {project.description && (
        <p className="text-sm text-gray-400 line-clamp-2 mb-3 min-h-[2.5rem]">
          {project.description}
        </p>
      )}

      {/* 进度条 */}
      <div className="mb-3">
        <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
          <span>进度</span>
          <span className="font-medium">{project.progress}%</span>
        </div>
        <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full transition-all duration-300"
            style={{ width: `${project.progress}%` }}
            role="progressbar"
            aria-valuenow={project.progress}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>
      </div>

      {/* 卡片底部：任务统计和截止日期 */}
      <div className="flex items-center justify-between text-xs">
        {/* 任务统计 */}
        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-1 text-gray-400"
            title="已完成任务"
          >
            <CheckCircle2 className="w-3 h-3 text-green-400" />
            <span>{project.taskStats.completed}</span>
          </div>

          <div
            className="flex items-center gap-1 text-gray-400"
            title="进行中任务"
          >
            <Circle className="w-3 h-3 text-blue-400" />
            <span>{project.taskStats.inProgress}</span>
          </div>

          <div className="text-gray-500" title="总任务数">
            共 {project.taskStats.total}
          </div>
        </div>

        {/* 截止日期 */}
        {dueDateInfo && (
          <div
            className={`flex items-center gap-1 ${dueDateInfo.className}`}
            title="截止日期"
          >
            {dueDateInfo.icon}
            <span>{dueDateInfo.text}</span>
          </div>
        )}
      </div>
    </Link>
  );
}
