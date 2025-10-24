'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertTriangle,
  TrendingDown,
  ExternalLink,
  Users,
  Activity
} from 'lucide-react'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import type { ProjectGroupStats } from '@/types/stats'

interface PriorityActionListProps {
  /** 项目组统计数据 */
  groupStats: ProjectGroupStats[]
  /** 最多显示数量 */
  maxItems?: number
  /** Loading状态 */
  loading?: boolean
}

/**
 * 优先处理列表组件
 *
 * 综合风险分、健康度、逾期情况等指标，识别需要优先关注的项目组
 * 帮助负责人快速定位"待救火"的项目
 */
export function PriorityActionList({
  groupStats,
  maxItems = 5,
  loading = false
}: PriorityActionListProps) {
  // 计算综合优先级分数（分数越高越需要关注）
  const priorityItems = groupStats
    .map(group => {
      // 综合评分算法
      // 1. 健康度低 -> 高优先级（反转分数）
      const healthPenalty = 100 - group.health_score // 0-100，健康度越低分数越高

      // 2. 高风险项目数量
      const riskPenalty = (group.critical_risk_count * 30) + (group.high_risk_count * 15)

      // 3. 逾期任务比例
      const overdueRate = group.total_tasks > 0
        ? (group.overdue_tasks / group.total_tasks) * 100
        : 0
      const overduePenalty = overdueRate * 0.5 // 最高50分

      // 4. 活跃项目数量（作为权重系数）
      const projectWeight = Math.min(group.active_projects / 5, 1) // 最多5个项目，超过则为1

      // 综合优先级分数
      const priorityScore = (
        (healthPenalty * 0.4) + // 健康度权重 40%
        (riskPenalty * 0.4) +   // 风险权重 40%
        (overduePenalty * 0.2)  // 逾期权重 20%
      ) * (0.5 + projectWeight * 0.5) // 项目数量作为倍数（0.5-1.0）

      return {
        ...group,
        priorityScore: Math.round(priorityScore),
        overdueRate: Math.round(overdueRate)
      }
    })
    .filter(item => item.priorityScore > 20) // 过滤掉低优先级项目
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, maxItems)

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            优先处理列表
          </CardTitle>
          <CardDescription>
            识别需要立即关注的项目组（综合健康度、风险、逾期情况）
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </CardContent>
      </Card>
    )
  }

  if (priorityItems.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            优先处理列表
          </CardTitle>
          <CardDescription>
            识别需要立即关注的项目组（综合健康度、风险、逾期情况）
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Activity className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">暂无需要优先处理的项目组</p>
            <p className="text-xs mt-1">所有项目组运行正常 🎉</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-orange-500" />
          优先处理列表
          <Badge variant="outline" className="ml-auto">
            {priorityItems.length} 项需要关注
          </Badge>
        </CardTitle>
        <CardDescription>
          识别需要立即关注的项目组（综合健康度、风险、逾期情况）
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {priorityItems.map((item, index) => (
          <PriorityItem
            key={item.group_id}
            item={item}
            rank={index + 1}
          />
        ))}
      </CardContent>
    </Card>
  )
}

/**
 * 单个优先项卡片
 */
interface PriorityItemProps {
  item: ProjectGroupStats & { priorityScore: number; overdueRate: number }
  rank: number
}

function PriorityItem({ item, rank }: PriorityItemProps) {
  // 确定优先级等级
  const urgencyLevel =
    item.priorityScore >= 70 ? 'critical' :
    item.priorityScore >= 50 ? 'high' :
    item.priorityScore >= 30 ? 'medium' : 'low'

  const urgencyConfig = {
    critical: {
      label: '紧急',
      color: 'text-red-600 dark:text-red-500',
      bgColor: 'bg-red-500/10 border-red-500/50',
      badgeVariant: 'destructive' as const
    },
    high: {
      label: '重要',
      color: 'text-orange-600 dark:text-orange-500',
      bgColor: 'bg-orange-500/10 border-orange-500/50',
      badgeVariant: 'default' as const
    },
    medium: {
      label: '关注',
      color: 'text-yellow-600 dark:text-yellow-500',
      bgColor: 'bg-yellow-500/10 border-yellow-500/50',
      badgeVariant: 'secondary' as const
    },
    low: {
      label: '一般',
      color: 'text-blue-600 dark:text-blue-500',
      bgColor: 'bg-blue-500/10 border-blue-500/50',
      badgeVariant: 'outline' as const
    }
  }

  const config = urgencyConfig[urgencyLevel]

  return (
    <div className={cn(
      'relative rounded-lg border p-4 transition-all hover:shadow-md',
      config.bgColor
    )}>
      {/* 排名徽章 */}
      <div className="absolute -top-2 -left-2 h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
        {rank}
      </div>

      <div className="flex items-start justify-between gap-4">
        {/* 左侧信息 */}
        <div className="flex-1 space-y-2">
          {/* 项目组名称 */}
          <div className="flex items-center gap-2">
            <h4 className="font-semibold">{item.group_name}</h4>
            <Badge variant={config.badgeVariant} className="text-xs">
              {config.label}
            </Badge>
          </div>

          {/* 关键指标 */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <TrendingDown className="h-3 w-3" />
              健康度: <span className={cn('font-medium', getHealthColor(item.health_score))}>
                {item.health_score}分
              </span>
            </span>
            {item.critical_risk_count > 0 && (
              <span className="flex items-center gap-1 text-red-600 dark:text-red-500">
                <AlertTriangle className="h-3 w-3" />
                严重风险: {item.critical_risk_count}
              </span>
            )}
            {item.high_risk_count > 0 && (
              <span className="flex items-center gap-1 text-orange-600 dark:text-orange-500">
                <AlertTriangle className="h-3 w-3" />
                高风险: {item.high_risk_count}
              </span>
            )}
            {item.overdue_tasks > 0 && (
              <span className="flex items-center gap-1">
                逾期任务: {item.overdue_tasks} ({item.overdueRate}%)
              </span>
            )}
            <span className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              活跃项目: {item.active_projects}
            </span>
          </div>

          {/* 问题描述 */}
          <p className="text-xs text-muted-foreground">
            {generateActionSuggestion(item)}
          </p>
        </div>

        {/* 右侧操作 */}
        <div className="flex flex-col gap-2">
          <Button
            size="sm"
            variant="outline"
            asChild
            className="h-7 text-xs"
          >
            <Link href={`/projects?group=${item.group_id}`}>
              <ExternalLink className="h-3 w-3 mr-1" />
              查看详情
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * 根据健康度获取颜色
 */
function getHealthColor(score: number): string {
  if (score >= 80) return 'text-green-600 dark:text-green-500'
  if (score >= 60) return 'text-yellow-600 dark:text-yellow-500'
  if (score >= 40) return 'text-orange-600 dark:text-orange-500'
  return 'text-red-600 dark:text-red-500'
}

/**
 * 生成行动建议
 */
function generateActionSuggestion(item: ProjectGroupStats & { overdueRate: number }): string {
  const issues: string[] = []

  if (item.health_score < 50) {
    issues.push('健康度严重偏低')
  }

  if (item.critical_risk_count > 0) {
    issues.push(`存在 ${item.critical_risk_count} 个严重风险`)
  }

  if (item.overdueRate > 30) {
    issues.push(`${item.overdueRate}% 任务逾期`)
  }

  if (item.task_completion_rate < 40) {
    issues.push('任务完成率低')
  }

  if (issues.length === 0) {
    return '建议关注项目进展，确保按计划推进'
  }

  return `⚠️ ${issues.join('，')}。建议立即介入，评估资源需求，调整计划或增加支援。`
}
