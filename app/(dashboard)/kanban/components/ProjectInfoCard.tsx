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
import { User, Camera, Clock, Pin, AlertTriangle } from 'lucide-react';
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
  keyTask?: string | null;    // 关键任务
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
  timeProgress = 0,
  keyTask,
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
        'bg-gradient-to-br from-card to-secondary/20 border-white/10',
        className
      )}
    >
      <CardContent className="space-y-4 p-6">
        {/* 负责人和预算同一行 */}
        <div className="flex items-center justify-between">
          {/* 左侧：负责人区域 */}
          <div className="flex items-center gap-2">
            {owner ? (
              <>
                <Avatar className="h-8 w-8 ring-2 ring-primary/20">
                  <AvatarImage src={owner.avatar || undefined} alt={owner.name} />
                  <AvatarFallback className="text-xs">
                    {owner.name.slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                {/* 相机图标按钮（悬停时放大） */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 p-0 text-slate-400 hover:text-slate-200 hover:scale-110 transition-all duration-200"
                  onClick={handleChangeAvatar}
                  aria-label="更换负责人头像"
                >
                  <Camera className="h-4 w-4" />
                </Button>
                <span className="text-sm text-slate-300">{owner.name}</span>
              </>
            ) : (
              <>
                <User className="h-8 w-8 text-slate-500" />
                <span className="text-sm text-slate-500">未分配</span>
              </>
            )}
          </div>

          {/* 右侧：预算信息 */}
          <div className="text-sm font-medium text-slate-100">
            {budget.total !== null && budget.total > 0
              ? formatBudget(budget.total)
              : '未设置预算'}
          </div>
        </div>

        {/* 进度条和优先级 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>项目进度</span>
            <div className="flex items-center gap-2">
              <span className="font-medium">{Math.round(progress)}%</span>
              <Badge variant="outline" className={cn('border', priorityConfig.className)}>
                {priorityConfig.label}
              </Badge>
            </div>
          </div>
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
        </div>

        {/* 关键任务区域 */}
        <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 px-3 py-2.5">
          <div className="flex items-start gap-2">
            <Pin className="h-4 w-4 text-blue-400 mt-0.5 flex-shrink-0" />
            <div className="space-y-1 flex-1">
              <div className="font-medium text-blue-400 text-sm">关键任务</div>
              <div className="text-slate-300 text-sm leading-relaxed">
                {keyTask || '暂无关键任务'}
              </div>
            </div>
          </div>
        </div>

        {/* 项目风险区域 */}
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 flex-shrink-0" />
            <div className="space-y-1 flex-1">
              <div className="font-medium text-amber-400 text-sm">项目风险</div>
              {topRisk ? (
                <div className="space-y-1">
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
