/**
 * 项目信息卡片组件
 *
 * 显示项目核心信息：
 * - 负责人和头像（支持更换头像）
 * - 预算信息
 * - 进度条（任务进度 + 时间进度时钟图标）
 * - 优先级标签
 * - 关键任务（蓝色高亮区域）
 * - 项目风险（琥珀色高亮区域，显示最高优先级风险）
 */

'use client';

import { memo, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User, Camera, Clock, Pin, AlertTriangle, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Project, Priority, ProjectRiskEntry } from '@/types';

interface ProjectInfoCardProps {
  project: Project;
  owner: {
    id: string;        // 用户 ID（来自 auth.users，用于权限检查和数据更新）
    name: string;
    avatar?: string | null;
  } | null;
  budget: {
    total: number | null;
    actual: number | null;
  };
  progress: number;           // 任务完成进度 (0-100)
  timeProgress?: number;      // 时间进度 (0-100)，可选
  keyTasks: string[];         // 关键任务列表（最多2个）
  risks?: ProjectRiskEntry[]; // 风险列表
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

// 风险严重程度权重（用于排序）
const SEVERITY_ORDER = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
} as const;

/**
 * 项目信息卡片
 */
export const ProjectInfoCard = memo(function ProjectInfoCard({
  project,
  owner,
  budget,
  progress,
  timeProgress = 0,
  keyTasks,
  risks = [],
  className,
}: ProjectInfoCardProps) {
  const priorityConfig = PRIORITY_CONFIG[project.priority as Priority] || PRIORITY_CONFIG.medium;

  // 🎨 智能颜色选择：时钟在绿色进度条上时使用白色，在灰色背景上时使用蓝色
  const isClockOnProgress = timeProgress <= progress;
  const clockColor = isClockOnProgress ? 'text-white' : 'text-sky-400';
  const clockShadow = isClockOnProgress
    ? 'drop-shadow-[0_0_6px_rgba(255,255,255,0.9)]'
    : 'drop-shadow-[0_0_4px_rgba(56,189,248,0.6)]';

  // 获取最高优先级的风险（使用 reduce 避免修改原数组）
  const topRisk = useMemo(() => {
    if (risks.length === 0) return null;

    return risks.reduce<ProjectRiskEntry | null>((highest, current) => {
      if (!highest) return current;
      const currentScore = SEVERITY_ORDER[current.impact || 'low'];
      const highestScore = SEVERITY_ORDER[highest.impact || 'low'];
      return currentScore > highestScore ? current : highest;
    }, null);
  }, [risks]);

  // 处理更换负责人头像
  const handleChangeAvatar = () => {
    // 边界检查：确保有负责人
    if (!owner) {
      toast.warning('请先分配项目负责人');
      return;
    }

    // TODO: 未来实现完整的头像更换功能
    // 1. 添加权限检查（只有项目管理员或负责人本人可以更换）
    // 2. 实现文件上传（参考 app/(dashboard)/settings/page.tsx 的 handleAvatarChange）
    // 3. 图片压缩和验证（类型、大小限制）
    // 4. 更新数据库（auth.users 表或项目成员表）

    toast.info('功能开发中', {
      description: '更换负责人头像功能正在开发中，敬请期待！',
      duration: 3000,
    });

    // 开发环境调试日志（包含完整信息）
    if (process.env.NODE_ENV === 'development') {
      console.log('[ProjectInfoCard] 更换头像:', {
        ownerId: owner.id,
        ownerName: owner.name,
        projectId: project.id,
        projectName: project.name,
      });
    }
  };

  return (
    <Card
      className={cn(
        'bg-gradient-to-br from-card to-secondary/20 border-white/10 h-full flex flex-col',
        className
      )}
    >
      <CardContent className="space-y-3 p-4 pb-2 flex-1 flex flex-col justify-start">
        {/* 调试信息 - 开发环境显示 */}
        {process.env.NODE_ENV === 'development' && (
          <div className="text-xs text-yellow-400 bg-yellow-400/10 p-2 rounded">
            <div>关键任务调试: {JSON.stringify(keyTasks, null, 2)}</div>
            <div>长度: {keyTasks.length}</div>
            <div>索引0: {keyTasks[0] || 'undefined'}</div>
            <div>索引1: {keyTasks[1] || 'undefined'}</div>
          </div>
        )}

        {/* 负责人姓名 + 右上角信息 */}
        <div className="flex items-start justify-between">
          {/* 负责人姓名 - 左侧 */}
          <div className="flex-1">
            {owner ? (
              <div className="text-3xl font-bold text-slate-200 leading-none">
                {owner.name}
              </div>
            ) : (
              <div className="text-base text-slate-500">
                未分配负责人
              </div>
            )}
          </div>

          {/* 右上角信息 */}
          <div className="flex flex-col items-end gap-2 text-xs">
            {/* 状态和紧急度 - 平行陈列 */}
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-slate-600 text-slate-300">
                {project.status === 'planning' && '规划中'}
                {project.status === 'in_progress' && '进行中'}
                {project.status === 'completed' && '已完成'}
                {project.status === 'archived' && '已归档'}
              </Badge>
              <Badge variant="outline" className={cn('border', priorityConfig.className)}>
                {priorityConfig.label}
              </Badge>
            </div>

            {/* 起止日期 */}
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-slate-300">
                {project.start_date && project.estimated_end_date ? (
                  <>
                    {new Date(project.start_date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                    {' - '}
                    {new Date(project.estimated_end_date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                  </>
                ) : (
                  '未设置'
                )}
              </span>
            </div>
          </div>
        </div>

        {/* 进度条 - 仅显示进度条本身 */}
        <div className="relative">
          <Progress
            value={progress}
            className="h-2 bg-slate-800"
            indicatorClassName="bg-emerald-500"
          />
          {/* 时钟图标：叠加在进度条上，表示时间进度 */}
          {timeProgress > 0 && (
            <div
              className="absolute top-1/2 -translate-y-1/2 z-20 pointer-events-none"
              style={{ left: `${timeProgress}%` }}
              role="img"
              aria-label={`时间进度：${Math.round(timeProgress)}%`}
            >
              <Clock className={cn('h-3.5 w-3.5 -translate-x-1/2', clockColor, clockShadow)} />
            </div>
          )}
        </div>

        {/* 间距容器：将进度条与下方内容分开 */}
        <div className="h-3"></div>

        {/* 关键任务区域 - 2个坑位垂直排列 */}
        <div className="space-y-3">
          {/* 坑位1 */}
          <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 px-3 py-2.5">
            <div className="flex items-start gap-2">
              <Pin className="h-4 w-4 text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <div className="font-medium text-blue-400 text-sm">关键任务</div>
                <div className="text-slate-300 text-sm leading-relaxed">
                  {keyTasks[0] || '待设定'}
                </div>
              </div>
            </div>
          </div>

          {/* 坑位2 */}
          <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 px-3 py-2.5">
            <div className="flex items-start gap-2">
              <Pin className="h-4 w-4 text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <div className="font-medium text-blue-400 text-sm">关键任务</div>
                <div className="text-slate-300 text-sm leading-relaxed">
                  {keyTasks[1] || '待设定'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 项目风险区域 */}
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="font-medium text-amber-400 text-sm">项目风险</div>
              {topRisk ? (
                <div>
                  <div className="text-amber-100 text-sm font-medium">
                    {topRisk.title}
                  </div>
                  {topRisk.description && (
                    <div className="text-amber-200/80 text-xs leading-relaxed">
                      {topRisk.description}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-slate-400 text-sm">暂无风险</div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

ProjectInfoCard.displayName = 'ProjectInfoCard';

export default ProjectInfoCard;
