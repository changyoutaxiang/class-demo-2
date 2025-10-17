import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  BarChart3
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { StatsOverview } from '@/types/stats'

interface ExecutionOverviewProps {
  /** 全局统计数据 */
  data: StatsOverview | null
  /** 当前筛选条件描述 (如 "工作项目 · 最近30天") */
  filterDescription?: string
  /** Loading状态 */
  loading?: boolean
}

/**
 * 执行概览组件
 *
 * 显示全局KPI卡片,提供快速的整体健康度洞察
 * 支持筛选条件提示和导出操作
 */
export function ExecutionOverview({
  data,
  filterDescription,
  loading = false
}: ExecutionOverviewProps) {
  // KPI卡片数据配置
  const kpiCards = [
    {
      title: '项目总数',
      value: data?.total_projects || 0,
      icon: BarChart3,
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10'
    },
    {
      title: '活跃项目',
      value: data?.active_projects || 0,
      change: `${data?.active_projects || 0} 进行中`,
      trend: 'up' as const,
      icon: CheckCircle2,
      color: 'text-green-500',
      bgColor: 'bg-green-500/10'
    },
    {
      title: '平均进度',
      value: `${data?.avg_progress || 0}%`,
      icon: TrendingUp,
      color: 'text-purple-500',
      bgColor: 'bg-purple-500/10'
    },
    {
      title: '高风险项目',
      value: data?.high_risk_projects || 0,
      icon: AlertTriangle,
      color: 'text-red-500',
      bgColor: 'bg-red-500/10',
      alert: (data?.high_risk_projects || 0) > 0
    },
    {
      title: '任务完成率',
      value: `${data?.task_completion_rate || 0}%`,
      icon: CheckCircle2,
      color: 'text-green-500',
      bgColor: 'bg-green-500/10'
    },
    {
      title: '阻塞任务',
      value: data?.blocked_tasks || 0,
      icon: AlertTriangle,
      color: 'text-orange-500',
      bgColor: 'bg-orange-500/10',
      alert: (data?.blocked_tasks || 0) > 5 // 超过5个阻塞任务警告
    },
    {
      title: '预计工时',
      value: `${data?.total_estimated_hours || 0}h`,
      icon: Clock,
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10'
    },
    {
      title: '实际工时',
      value: `${data?.total_actual_hours || 0}h`,
      change: calculateHoursVariance(
        data?.total_actual_hours || 0,
        data?.total_estimated_hours || 0
      ),
      trend: calculateHoursTrend(
        data?.total_actual_hours || 0,
        data?.total_estimated_hours || 0
      ),
      inverseTrend: true, // 工时超出是坏事,up显示红色
      icon: Clock,
      color: 'text-purple-500',
      bgColor: 'bg-purple-500/10'
    }
  ]

  return (
    <div className="space-y-4">
      {/* 筛选条件提示 */}
      {filterDescription && (
        <div className="text-sm text-muted-foreground">
          当前筛选: <span className="font-medium">{filterDescription}</span>
        </div>
      )}

      {/* KPI卡片网格 */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card, index) => (
          <KPICard
            key={index}
            title={card.title}
            value={card.value}
            change={card.change}
            trend={card.trend}
            inverseTrend={card.inverseTrend}
            icon={card.icon}
            color={card.color}
            bgColor={card.bgColor}
            alert={card.alert}
            loading={loading}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * KPI指标卡片组件
 */
interface KPICardProps {
  title: string
  value: string | number
  change?: string
  trend?: 'up' | 'down'
  /** 趋势方向是否反转 (如工时超出是坏事,up显示红色) */
  inverseTrend?: boolean
  icon: React.ComponentType<{ className?: string }>
  color: string
  bgColor: string
  alert?: boolean
  loading?: boolean
}

function KPICard({
  title,
  value,
  change,
  trend,
  inverseTrend = false,
  icon: Icon,
  color,
  bgColor,
  alert,
  loading
}: KPICardProps) {
  return (
    <Card className={cn(
      'hover:shadow-lg transition-shadow',
      alert && 'border-orange-500/50 dark:border-orange-500/30'
    )}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">
          {title}
        </CardTitle>
        <div className={cn('rounded-lg p-2', bgColor)}>
          <Icon className={cn('h-4 w-4', color)} />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {loading ? (
          <div className="space-y-2">
            <div className="h-8 w-24 bg-muted animate-pulse rounded" />
            {(change || alert) && (
              <div className="h-4 w-20 bg-muted animate-pulse rounded" />
            )}
          </div>
        ) : (
          <>
            <div className="text-2xl font-bold">{value}</div>
            {change && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                {trend === 'up' && (
                  <TrendingUp className={cn(
                    'h-3 w-3',
                    inverseTrend ? 'text-red-500' : 'text-green-500'
                  )} />
                )}
                {trend === 'down' && (
                  <TrendingDown className={cn(
                    'h-3 w-3',
                    inverseTrend ? 'text-green-500' : 'text-red-500'
                  )} />
                )}
                <span>{change}</span>
              </div>
            )}
            {alert && (
              <div className="flex items-center gap-1 text-xs text-orange-500 mt-1">
                <AlertTriangle className="h-3 w-3" />
                <span>需要关注</span>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * 计算工时偏差文本
 */
function calculateHoursVariance(actual: number, estimated: number): string {
  // 边界情况处理
  if (estimated === 0) return '-'
  if (actual === 0 && estimated === 0) return '-'
  if (actual < 0 || estimated < 0) return '数据异常'

  const variance = actual - estimated
  const varianceRate = Math.round((variance / estimated) * 100)

  // 使用阈值判断是否"符合预期" (±5%以内)
  if (varianceRate > 5) {
    return `超出 ${varianceRate}%`
  } else if (varianceRate < -5) {
    return `节省 ${Math.abs(varianceRate)}%`
  }
  return '符合预期'
}

/**
 * 计算工时趋势
 */
function calculateHoursTrend(actual: number, estimated: number): 'up' | 'down' | undefined {
  if (estimated === 0) return undefined

  const varianceRate = (actual - estimated) / estimated
  if (varianceRate > 0.1) return 'up' // 超出10% - 风险
  if (varianceRate < -0.1) return 'down' // 节省10% - 优化
  return undefined
}
