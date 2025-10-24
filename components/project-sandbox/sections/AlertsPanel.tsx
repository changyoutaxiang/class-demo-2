'use client'

/**
 * 异常清单面板
 * 集中显示高风险任务、逾期任务、预算预警等异常信息
 */

import { AlertTriangle, Clock, DollarSign, TrendingDown, CheckCircle2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { ProjectSandboxData } from '@/types/project-sandbox'

interface AlertsPanelProps {
  data: ProjectSandboxData
}

interface Alert {
  id: string
  type: 'risk' | 'overdue' | 'budget' | 'progress'
  severity: 'high' | 'medium' | 'low'
  title: string
  description: string
  count?: number
}

export function AlertsPanel({ data }: AlertsPanelProps) {
  const alerts: Alert[] = []

  // 1. 高风险任务预警
  if (data.execution.riskyTasks.length > 0) {
    alerts.push({
      id: 'risky-tasks',
      type: 'risk',
      severity: 'high',
      title: '高风险任务',
      description: `${data.execution.riskyTasks.length} 个任务需要关注`,
      count: data.execution.riskyTasks.length,
    })
  }

  // 2. 逾期任务预警
  if (data.execution.taskStats.overdue > 0) {
    alerts.push({
      id: 'overdue-tasks',
      type: 'overdue',
      severity: 'high',
      title: '逾期任务',
      description: `${data.execution.taskStats.overdue} 个任务已逾期`,
      count: data.execution.taskStats.overdue,
    })
  }

  // 3. 预算预警
  if (data.budget.status === 'over_budget' || data.budget.status === 'warning') {
    alerts.push({
      id: 'budget-alert',
      type: 'budget',
      severity: data.budget.status === 'over_budget' ? 'high' : 'medium',
      title: '预算预警',
      description:
        data.budget.status === 'over_budget'
          ? `预算超支 ${data.budget.utilizationRate}%`
          : `预算使用率达 ${data.budget.utilizationRate}%`,
    })
  }

  // 4. 进度延迟预警
  if (data.overview.progressPercentage < 50 && data.schedule.timeline.progressPercentage > 60) {
    alerts.push({
      id: 'progress-delay',
      type: 'progress',
      severity: 'medium',
      title: '进度延迟',
      description: `时间进度 ${data.schedule.timeline.progressPercentage}%，任务进度仅 ${data.overview.progressPercentage}%`,
    })
  }

  // 如果没有异常，显示健康状态
  if (alerts.length === 0) {
    return (
      <Card className="border-white/10 bg-gradient-to-br from-emerald-950/30 to-slate-900/50 p-6 backdrop-blur-xl">
        <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-500" />
          <div>
            <h3 className="text-lg font-bold text-white">项目健康</h3>
            <p className="mt-1 text-sm text-slate-400">暂无异常项目</p>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-lg font-bold text-white">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          异常清单
        </h3>
        <Badge variant="destructive" className="text-xs">
          {alerts.filter(a => a.severity === 'high').length} 高优先级
        </Badge>
      </div>

      <div className="space-y-3">
        {alerts.map(alert => (
          <AlertCard key={alert.id} alert={alert} />
        ))}
      </div>
    </Card>
  )
}

// 异常卡片
function AlertCard({ alert }: { alert: Alert }) {
  const config = {
    risk: {
      icon: AlertTriangle,
      color: 'text-red-400',
      bg: 'bg-red-500/10 border-red-500/30',
    },
    overdue: {
      icon: Clock,
      color: 'text-orange-400',
      bg: 'bg-orange-500/10 border-orange-500/30',
    },
    budget: {
      icon: DollarSign,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/30',
    },
    progress: {
      icon: TrendingDown,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10 border-blue-500/30',
    },
  }

  const { icon: Icon, color, bg } = config[alert.type]

  const severityBadge = {
    high: { variant: 'destructive' as const, text: '高' },
    medium: { variant: 'default' as const, text: '中' },
    low: { variant: 'secondary' as const, text: '低' },
  }

  return (
    <div className={`rounded-lg border p-3 transition-all hover:scale-[1.02] ${bg}`}>
      <div className="flex items-start gap-3">
        <Icon className={`h-5 w-5 flex-shrink-0 ${color}`} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-sm font-medium text-white">{alert.title}</h5>
            <Badge variant={severityBadge[alert.severity].variant} className="text-xs">
              {severityBadge[alert.severity].text}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">{alert.description}</p>
        </div>
      </div>
    </div>
  )
}
