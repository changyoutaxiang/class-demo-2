import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  Activity
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ProjectGroupStats } from '@/types/stats'

interface GroupHealthCardProps {
  /** 项目组统计数据 */
  group: ProjectGroupStats
  /** 是否为选中状态 */
  selected?: boolean
  /** 点击事件回调 */
  onClick?: (groupId: string) => void
  /** Loading状态 */
  loading?: boolean
}

/**
 * 项目组健康卡片组件
 *
 * 展示单个项目组的核心健康指标:
 * - 健康度评分 (0-100)
 * - 项目数量和状态分布
 * - 任务完成率
 * - 风险等级
 * - 工时偏差
 * - 关键问题提示
 */
export function GroupHealthCard({
  group,
  selected = false,
  onClick,
  loading = false
}: GroupHealthCardProps) {
  // 健康度评分颜色
  const healthColor = getHealthColor(group.health_score)
  const healthBgColor = getHealthBgColor(group.health_score)

  // 风险提示
  const hasHighRisk = group.critical_risk_count > 0 || group.high_risk_count > 0
  const hasBlockedTasks = group.blocked_tasks > 0
  const hasOverdueTasks = group.overdue_tasks > 0

  const handleClick = () => {
    onClick?.(group.group_id)
  }

  if (loading) {
    return (
      <Card className="hover:shadow-lg transition-shadow">
        <CardHeader>
          <div className="h-6 w-32 bg-muted animate-pulse rounded" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-20 bg-muted animate-pulse rounded" />
          <div className="h-16 bg-muted animate-pulse rounded" />
          <div className="h-12 bg-muted animate-pulse rounded" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-label={`项目组: ${group.group_name}, 健康度: ${group.health_score}分`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handleClick()
        }
      }}
      className={cn(
        'hover:shadow-lg transition-all cursor-pointer',
        selected && 'ring-2 ring-primary shadow-lg',
        hasHighRisk && 'border-orange-500/50 dark:border-orange-500/30'
      )}
      onClick={handleClick}
    >
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg">{group.group_name}</CardTitle>
            {group.group_description && (
              <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
                {group.group_description}
              </p>
            )}
          </div>
          {/* 健康度评分徽章 */}
          <Badge
            variant="outline"
            className={cn('ml-2', healthBgColor, healthColor)}
          >
            <Activity className="h-3 w-3 mr-1" />
            {group.health_score}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 健康度进度条 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">健康度</span>
            <span className={cn('font-medium', healthColor)}>
              {getHealthLabel(group.health_score)}
            </span>
          </div>
          <Progress
            value={group.health_score}
            aria-label="项目组健康度"
            aria-valuenow={group.health_score}
            aria-valuemin={0}
            aria-valuemax={100}
            className={cn('h-2', getHealthProgressClass(group.health_score))}
          />
        </div>

        {/* 项目统计 */}
        <div className="grid grid-cols-2 gap-3">
          <StatItem
            label="项目总数"
            value={group.project_count}
            icon={Users}
            color="text-blue-500"
          />
          <StatItem
            label="活跃项目"
            value={group.active_projects}
            icon={CheckCircle2}
            color="text-green-500"
          />
          <StatItem
            label="平均进度"
            value={`${group.avg_progress.toFixed(1)}%`}
            icon={TrendingUp}
            color="text-purple-500"
          />
          <StatItem
            label="任务完成率"
            value={`${group.task_completion_rate.toFixed(1)}%`}
            icon={CheckCircle2}
            color="text-green-500"
          />
        </div>

        {/* 风险和问题提示 - 合并显示 */}
        {(hasHighRisk || hasBlockedTasks || hasOverdueTasks) && (
          <div className="pt-3 border-t space-y-2">
            {hasHighRisk && (
              <div className="flex items-center gap-2 text-xs text-orange-500">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                <span>
                  {[
                    group.critical_risk_count > 0 && `${group.critical_risk_count}个紧急`,
                    group.high_risk_count > 0 && `${group.high_risk_count}个高风险`
                  ].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}
            {(hasBlockedTasks || hasOverdueTasks) && (
              <div className="flex items-center gap-2 text-xs text-orange-500">
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>
                  {[
                    hasBlockedTasks && `${group.blocked_tasks}个阻塞`,
                    hasOverdueTasks && `${group.overdue_tasks}个逾期`
                  ].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}
          </div>
        )}

        {/* 工时偏差 */}
        {Math.abs(group.hours_variance_rate) >= 0.5 && (
          <div className="pt-3 border-t">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">工时偏差</span>
              <div className="flex items-center gap-1">
                {group.hours_variance_rate > 0 ? (
                  <>
                    <TrendingUp className="h-3 w-3 text-red-500" aria-hidden="true" />
                    <span className="text-red-500">
                      超出 {group.hours_variance_rate.toFixed(1)}%
                    </span>
                  </>
                ) : (
                  <>
                    <TrendingDown className="h-3 w-3 text-green-500" aria-hidden="true" />
                    <span className="text-green-500">
                      节省 {Math.abs(group.hours_variance_rate).toFixed(1)}%
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * 统计项组件
 */
interface StatItemProps {
  label: string
  value: string | number
  icon: React.ComponentType<{ className?: string }>
  color: string
}

function StatItem({ label, value, icon: Icon, color }: StatItemProps) {
  return (
    <div className="flex items-center gap-2">
      <Icon className={cn('h-4 w-4', color)} />
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm font-medium">{value}</div>
      </div>
    </div>
  )
}

/**
 * 获取健康度颜色
 */
function getHealthColor(score: number): string {
  if (score >= 85) return 'text-green-500'
  if (score >= 70) return 'text-blue-500'
  if (score >= 55) return 'text-yellow-500'
  if (score >= 40) return 'text-orange-500'
  return 'text-red-500'
}

/**
 * 获取健康度背景色
 */
function getHealthBgColor(score: number): string {
  if (score >= 85) return 'bg-green-500/10'
  if (score >= 70) return 'bg-blue-500/10'
  if (score >= 55) return 'bg-yellow-500/10'
  if (score >= 40) return 'bg-orange-500/10'
  return 'bg-red-500/10'
}

/**
 * 获取健康度进度条颜色类名
 */
function getHealthProgressClass(score: number): string {
  if (score >= 85) return '[&>div]:bg-green-500'
  if (score >= 70) return '[&>div]:bg-blue-500'
  if (score >= 55) return '[&>div]:bg-yellow-500'
  if (score >= 40) return '[&>div]:bg-orange-500'
  return '[&>div]:bg-red-500'
}

/**
 * 获取健康度标签
 */
function getHealthLabel(score: number): string {
  if (score >= 85) return '优秀'
  if (score >= 70) return '良好'
  if (score >= 55) return '一般'
  if (score >= 40) return '需关注'
  return '需改进'
}
