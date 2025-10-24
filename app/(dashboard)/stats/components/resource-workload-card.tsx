'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Users, TrendingUp, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ResourceWorkload } from '@/types/stats'

interface ResourceWorkloadCardProps {
  /** 资源负载数据 */
  workloads: ResourceWorkload[]
  /** Loading状态 */
  loading?: boolean
}

/**
 * 负责人负载概览卡片
 *
 * 展示团队成员的工作负载情况，识别过载风险
 * 预留：历史趋势、技能匹配、负载预测
 */
export function ResourceWorkloadCard({
  workloads,
  loading = false
}: ResourceWorkloadCardProps) {
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            负责人负载概览
          </CardTitle>
          <CardDescription>
            团队成员工作负载与健康度监控
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (workloads.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            负责人负载概览
          </CardTitle>
          <CardDescription>
            团队成员工作负载与健康度监控
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">暂无负载数据</p>
            <p className="text-xs mt-1">尚未分配任务负责人</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  // 统计过载人数
  const overloadCount = workloads.filter(w => w.workload_level === 'overload').length

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          负责人负载概览
          {overloadCount > 0 && (
            <Badge variant="destructive" className="ml-auto">
              {overloadCount} 人过载
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          团队成员工作负载与健康度监控（共 {workloads.length} 人）
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {workloads.slice(0, 10).map((workload) => (
            <ResourceItem key={workload.owner} workload={workload} />
          ))}
        </div>

        {/* 预留：历史趋势 */}
        {/* TODO: 周度负载变化趋势图 */}
        {/* TODO: 负载预测与预警 */}
      </CardContent>
    </Card>
  )
}

/**
 * 单个负责人负载项
 */
function ResourceItem({ workload }: { workload: ResourceWorkload }) {
  const workloadConfig = {
    low: {
      label: '轻松',
      color: 'text-green-600 dark:text-green-500',
      bgColor: 'bg-green-500/10',
      badgeVariant: 'outline' as const
    },
    medium: {
      label: '适中',
      color: 'text-blue-600 dark:text-blue-500',
      bgColor: 'bg-blue-500/10',
      badgeVariant: 'default' as const
    },
    high: {
      label: '繁忙',
      color: 'text-orange-600 dark:text-orange-500',
      bgColor: 'bg-orange-500/10',
      badgeVariant: 'secondary' as const
    },
    overload: {
      label: '过载',
      color: 'text-red-600 dark:text-red-500',
      bgColor: 'bg-red-500/10',
      badgeVariant: 'destructive' as const
    }
  }

  const config = workloadConfig[workload.workload_level]

  return (
    <div className={cn('rounded-lg border p-3', config.bgColor)}>
      <div className="flex items-center justify-between gap-4">
        {/* 左侧信息 */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium">{workload.owner}</span>
            <Badge variant={config.badgeVariant} className="text-xs">
              {config.label}
            </Badge>
          </div>
          <div className="flex gap-4 text-xs text-muted-foreground">
            <span>{workload.project_count} 个项目</span>
            <span>{workload.total_tasks} 个任务</span>
            <span className="flex items-center gap-1">
              <TrendingUp className="h-3 w-3" />
              {workload.active_tasks} 进行中
            </span>
          </div>
        </div>

        {/* 右侧利用率 */}
        <div className="text-right">
          <div className={cn('text-xl font-bold', config.color)}>
            {Math.round(workload.utilization_rate)}%
          </div>
          <div className="text-xs text-muted-foreground">利用率</div>
        </div>
      </div>

      {/* 负载过高警告 */}
      {workload.workload_level === 'overload' && (
        <div className="mt-2 pt-2 border-t border-red-500/20">
          <div className="flex items-center gap-1 text-xs text-red-600 dark:text-red-500">
            <AlertCircle className="h-3 w-3" />
            <span>建议重新分配任务或调整优先级</span>
          </div>
        </div>
      )}
    </div>
  )
}
