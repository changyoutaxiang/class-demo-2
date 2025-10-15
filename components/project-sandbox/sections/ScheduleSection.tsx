'use client'

/**
 * 节奏与里程碑模块
 * 显示时间轴和里程碑标牌
 */

import { Calendar, Flag, CheckCircle2, Clock, AlertTriangle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import type { SandboxSchedule, SandboxMilestone } from '@/types/project-sandbox'

interface ScheduleSectionProps {
  data: SandboxSchedule
}

export function ScheduleSection({ data }: ScheduleSectionProps) {
  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <h3 className="mb-6 text-xl font-bold text-white">节奏与里程碑</h3>

      {/* 时间轴 */}
      <div className="mb-8 rounded-lg border border-white/5 bg-white/5 p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-500" />
            <span className="font-semibold text-white">项目时间线</span>
          </div>
          <span className="text-sm text-slate-400">
            进度: {data.timeline.progressPercentage}%
          </span>
        </div>

        {/* 日期信息 */}
        <div className="mb-4 grid grid-cols-3 gap-4 text-sm">
          <div>
            <span className="text-slate-500">开始日期</span>
            <p className="mt-1 font-medium text-white">
              {data.timeline.startDate
                ? new Date(data.timeline.startDate).toLocaleDateString('zh-CN')
                : '未设置'}
            </p>
          </div>
          <div>
            <span className="text-slate-500">计划完成</span>
            <p className="mt-1 font-medium text-white">
              {data.timeline.plannedEndDate
                ? new Date(data.timeline.plannedEndDate).toLocaleDateString('zh-CN')
                : '未设置'}
            </p>
          </div>
          <div>
            <span className="text-slate-500">实际完成</span>
            <p className="mt-1 font-medium text-white">
              {data.timeline.actualEndDate
                ? new Date(data.timeline.actualEndDate).toLocaleDateString('zh-CN')
                : '进行中'}
            </p>
          </div>
        </div>

        {/* 进度条 */}
        <div className="mb-4">
          <Progress value={data.timeline.progressPercentage} className="h-3" />
        </div>

        {/* 天数统计 */}
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-4">
            <span className="text-slate-400">
              已过 <span className="font-semibold text-white">{data.timeline.daysElapsed}</span> 天
            </span>
            <span className="text-slate-400">
              剩余 <span className="font-semibold text-white">{data.timeline.daysRemaining}</span> 天
            </span>
          </div>
          {data.timeline.progressPercentage > 0 && (
            <span
              className={`font-medium ${
                data.timeline.progressPercentage >= 80
                  ? 'text-green-500'
                  : data.timeline.progressPercentage >= 50
                    ? 'text-blue-500'
                    : 'text-yellow-500'
              }`}
            >
              {data.timeline.progressPercentage >= 50 ? '进度正常' : '需要加速'}
            </span>
          )}
        </div>
      </div>

      {/* 即将到来的里程碑高亮 */}
      {data.upcomingMilestone && (
        <div className="mb-6 rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-4">
          <div className="mb-2 flex items-center gap-2">
            <Flag className="h-5 w-5 text-yellow-500" />
            <span className="font-semibold text-yellow-500">即将到来的里程碑</span>
          </div>
          <MilestoneCard milestone={data.upcomingMilestone} highlighted />
        </div>
      )}

      {/* 里程碑列表 */}
      <div className="space-y-4">
        <h4 className="flex items-center gap-2 font-semibold text-white">
          <Flag className="h-5 w-5 text-slate-400" />
          所有里程碑
          <span className="ml-auto text-sm text-slate-500">{data.milestones.length} 个</span>
        </h4>

        {data.milestones.length === 0 ? (
          <p className="text-center text-sm text-slate-500">暂无里程碑</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {data.milestones.map((milestone) => (
              <MilestoneCard key={milestone.id} milestone={milestone} />
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

// 里程碑卡片
function MilestoneCard({
  milestone,
  highlighted,
}: {
  milestone: SandboxMilestone
  highlighted?: boolean
}) {
  const statusConfig = {
    pending: {
      icon: Clock,
      color: 'text-slate-400',
      bg: 'bg-slate-500/10 border-slate-500/20',
      label: '待开始',
    },
    in_progress: {
      icon: Clock,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10 border-blue-500/20',
      label: '进行中',
    },
    completed: {
      icon: CheckCircle2,
      color: 'text-green-400',
      bg: 'bg-green-500/10 border-green-500/20',
      label: '已完成',
    },
    delayed: {
      icon: AlertTriangle,
      color: 'text-red-400',
      bg: 'bg-red-500/10 border-red-500/20',
      label: '已延期',
    },
  }

  const config = statusConfig[milestone.status]
  const Icon = config.icon

  return (
    <div
      className={`rounded-lg border p-4 transition-all hover:scale-[1.02] ${
        highlighted ? 'border-yellow-500/30 bg-yellow-500/5' : `${config.bg}`
      }`}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <Icon className={`h-5 w-5 ${config.color}`} />
          <div>
            <h5 className="font-medium text-white">{milestone.title}</h5>
            {milestone.description && (
              <p className="mt-1 text-xs text-slate-400 line-clamp-2">{milestone.description}</p>
            )}
          </div>
        </div>
        <Badge variant="outline" className={`border-white/10 text-xs ${config.color}`}>
          {config.label}
        </Badge>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          {milestone.plannedDate
            ? new Date(milestone.plannedDate).toLocaleDateString('zh-CN')
            : '未设置日期'}
        </span>
        {milestone.daysUntil !== undefined && (
          <span
            className={`font-medium ${
              milestone.daysUntil < 0
                ? 'text-red-400'
                : milestone.daysUntil <= 7
                  ? 'text-yellow-400'
                  : 'text-slate-400'
            }`}
          >
            {milestone.daysUntil < 0
              ? `逾期 ${Math.abs(milestone.daysUntil)} 天`
              : milestone.daysUntil === 0
                ? '今天到期'
                : `还有 ${milestone.daysUntil} 天`}
          </span>
        )}
      </div>
    </div>
  )
}
