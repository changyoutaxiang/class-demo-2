/**
 * 项目信息卡片组件
 *
 * 显示项目核心信息：
 * - 项目名称
 * - 负责人
 * - 优先级标签
 * - 预算信息
 * - 进度条
 * - 时间范围（开始时间 | 截止时间）
 */

'use client';

import { memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Calendar, DollarSign, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Project, Priority } from '@/types';

interface ProjectInfoCardProps {
  project: Project;
  owner: {
    name: string;
    avatar?: string | null;
  } | null;
  budget: {
    total: number | null;
    actual: number | null;
  };
  progress: number;
  className?: string;
}

// 优先级配置
const PRIORITY_CONFIG: Record<Priority, { label: string; className: string }> = {
  urgent: {
    label: '紧急',
    className: 'bg-red-500/10 text-red-400 border-red-400/30',
  },
  high: {
    label: '高',
    className: 'bg-orange-500/10 text-orange-400 border-orange-400/30',
  },
  medium: {
    label: '中',
    className: 'bg-blue-500/10 text-blue-400 border-blue-400/30',
  },
  low: {
    label: '低',
    className: 'bg-slate-500/10 text-slate-400 border-slate-400/30',
  },
};

// 格式化日期
const formatDate = (date?: string | null) => {
  if (!date) return '未设置';
  try {
    return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(new Date(date));
  } catch {
    return date.slice(0, 10);
  }
};

// 格式化预算
const formatBudget = (value: number | null) => {
  if (value === null || value === undefined) return '—';
  if (value >= 10000) {
    return `¥${(value / 10000).toFixed(1)}万`;
  }
  if (value >= 1000) {
    return `¥${(value / 1000).toFixed(1)}k`;
  }
  return `¥${value.toFixed(0)}`;
};

/**
 * 项目信息卡片
 */
export const ProjectInfoCard = memo(function ProjectInfoCard({
  project,
  owner,
  budget,
  progress,
  className,
}: ProjectInfoCardProps) {
  const priorityConfig = PRIORITY_CONFIG[project.priority as Priority] || PRIORITY_CONFIG.medium;

  return (
    <Card
      className={cn(
        'bg-gradient-to-br from-card to-secondary/20 border-white/10',
        className
      )}
    >
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-white">{project.name}</CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 负责人区域 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {owner ? (
              <>
                <Avatar className="h-8 w-8 ring-2 ring-primary/20">
                  <AvatarImage src={owner.avatar || undefined} alt={owner.name} />
                  <AvatarFallback className="text-xs">
                    {owner.name.slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm text-slate-300">{owner.name}</span>
              </>
            ) : (
              <>
                <User className="h-8 w-8 text-slate-500" />
                <span className="text-sm text-slate-500">未分配</span>
              </>
            )}
          </div>

          {/* 优先级徽章 */}
          <Badge variant="outline" className={cn('border', priorityConfig.className)}>
            {priorityConfig.label}
          </Badge>
        </div>

        {/* 预算信息 */}
        {budget.total !== null && budget.total > 0 && (
          <div className="flex items-center justify-between rounded-lg bg-slate-900/40 px-3 py-2 text-sm">
            <span className="flex items-center gap-2 text-slate-300">
              <DollarSign className="h-4 w-4" />
              预算
            </span>
            <span className="font-medium text-slate-100">
              {formatBudget(budget.actual)} / {formatBudget(budget.total)}
            </span>
          </div>
        )}

        {/* 进度条 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>项目进度</span>
            <span className="font-medium">{Math.round(progress)}%</span>
          </div>
          <Progress
            value={progress}
            className="h-2 bg-slate-800"
            indicatorClassName="bg-emerald-500"
          />
        </div>

        {/* 时间信息 */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-slate-400">
              <Calendar className="h-3 w-3" />
              <span>开始时间</span>
            </div>
            <div className="font-medium text-slate-200">
              {formatDate(project.start_date)}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1 text-slate-400">
              <Calendar className="h-3 w-3" />
              <span>截止时间</span>
            </div>
            <div className="font-medium text-slate-200">
              {formatDate(project.estimated_end_date)}
            </div>
          </div>
        </div>

        {/* 项目描述（如果有） */}
        {project.description && (
          <div className="rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 text-sm text-slate-300">
            {project.description}
          </div>
        )}
      </CardContent>
    </Card>
  );
});

ProjectInfoCard.displayName = 'ProjectInfoCard';

export default ProjectInfoCard;
