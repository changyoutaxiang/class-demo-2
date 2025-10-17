'use client'

/**
 * 执行脉搏模块
 * 显示任务统计、状态分布和三列任务列表
 */

import { AlertCircle, Clock, CheckCircle2, Zap } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { type SandboxExecution, type SandboxTaskSummary, isTaskRisky } from '@/types/project-sandbox'

interface ExecutionSectionProps {
  data: SandboxExecution
}

export function ExecutionSection({ data }: ExecutionSectionProps) {
  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <h3 className="mb-6 text-xl font-bold text-white">执行脉搏</h3>

      {/* 任务统计 */}
      <div className="mb-6 grid grid-cols-4 gap-4">
        <StatCard
          label="总任务"
          value={data.taskStats.total}
          icon={<Zap className="h-5 w-5 text-slate-400" />}
        />
        <StatCard
          label="已完成"
          value={data.taskStats.completed}
          icon={<CheckCircle2 className="h-5 w-5 text-green-500" />}
          trend="success"
        />
        <StatCard
          label="进行中"
          value={data.taskStats.inProgress}
          icon={<Clock className="h-5 w-5 text-blue-500" />}
        />
        <StatCard
          label="逾期"
          value={data.taskStats.overdue}
          icon={<AlertCircle className="h-5 w-5 text-yellow-500" />}
          trend={data.taskStats.overdue > 0 ? 'warning' : undefined}
        />
      </div>

      {/* 状态分布标签 */}
      <div className="mb-6 flex flex-wrap gap-2">
        {data.statusDistribution.map((status) => (
          <Badge
            key={status.status}
            variant="outline"
            style={{ borderColor: status.color, color: status.color }}
            className="px-3 py-1"
          >
            {getStatusLabel(status.status)}: {status.count}
          </Badge>
        ))}
      </div>

      {/* 三列列表 */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* 即将到期 */}
        <TaskColumn
          title="即将到期"
          tasks={data.upcomingTasks}
          icon={<Clock className="h-5 w-5 text-yellow-500" />}
          emptyText="暂无即将到期的任务"
        />

        {/* 高风险任务 */}
        <TaskColumn
          title="高风险任务"
          tasks={data.riskyTasks}
          icon={<AlertCircle className="h-5 w-5 text-red-500" />}
          emptyText="暂无高风险任务"
        />

        {/* 近期进展 */}
        <TaskColumn
          title="近期进展"
          tasks={data.recentProgress}
          icon={<CheckCircle2 className="h-5 w-5 text-green-500" />}
          emptyText="暂无近期完成的任务"
        />
      </div>
    </Card>
  )
}

// 统计卡片
function StatCard({
  label,
  value,
  icon,
  trend,
}: {
  label: string
  value: number
  icon: React.ReactNode
  trend?: 'success' | 'warning' | 'danger'
}) {
  const trendColor = {
    success: 'border-green-500/20 bg-green-500/5',
    warning: 'border-yellow-500/20 bg-yellow-500/5',
    danger: 'border-red-500/20 bg-red-500/5',
  }

  return (
    <div
      className={`rounded-lg border border-white/5 bg-white/5 p-3 transition-all hover:scale-105 ${trend ? trendColor[trend] : ''}`}
    >
      <div className="mb-2 flex items-center gap-2">
        {icon}
        <span className="text-xs text-slate-400">{label}</span>
      </div>
      <div className="text-2xl font-bold text-white">{value}</div>
    </div>
  )
}

// 任务列表列
function TaskColumn({
  title,
  tasks,
  icon,
  emptyText,
}: {
  title: string
  tasks: SandboxTaskSummary[]
  icon: React.ReactNode
  emptyText: string
}) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/5 p-4">
      <div className="mb-4 flex items-center gap-2">
        {icon}
        <h4 className="font-semibold text-white">{title}</h4>
        <span className="ml-auto text-xs text-slate-500">{tasks.length}</span>
      </div>

      {tasks.length === 0 ? (
        <p className="text-center text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  )
}

// 获取优先级颜色
function getPriorityColor(priority: string): string {
  const priorityColorMap: Record<string, string> = {
    urgent: 'border-red-500/30 bg-red-500/10',
    high: 'border-orange-500/30 bg-orange-500/10',
    medium: 'border-yellow-500/30 bg-yellow-500/10',
    low: 'border-blue-500/30 bg-blue-500/10',
  }
  return priorityColorMap[priority] || 'border-white/10 bg-white/5'
}

// 任务卡片
function TaskCard({ task }: { task: SandboxTaskSummary }) {
  const hasRisk = isTaskRisky(task)

  return (
    <div
      className={`cursor-pointer rounded border p-3 transition-all hover:scale-[1.02] ${getPriorityColor(task.priority)}`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <h5 className="text-sm font-medium text-white line-clamp-2">{task.title}</h5>
        {hasRisk && (
          <AlertCircle
            className={`h-4 w-4 flex-shrink-0 ${
              task.isUrgent || task.blockedReason ? 'text-red-500' : 'text-yellow-500'
            }`}
          />
        )}
      </div>

      <div className="flex flex-col gap-1 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="border-white/10 text-xs">
            {getStatusLabel(task.status)}
          </Badge>
          {task.dueDate && <span>{new Date(task.dueDate).toLocaleDateString('zh-CN')}</span>}
          {task.assignee && <span>· {task.assignee}</span>}
        </div>
        {task.blockedReason && (
          <div className="text-red-400 italic">
            阻塞原因: {task.blockedReason}
          </div>
        )}
      </div>
    </div>
  )
}

// 状态标签
function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    planning: '规划中',
    todo: '待办',
    in_progress: '进行中',
    done: '已完成',
    pending: '待定',
    cancelled: '已取消',
  }
  return labels[status] || status
}
