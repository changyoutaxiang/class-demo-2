'use client'

/**
 * 执行脉搏模块
 * 显示任务统计、状态分布和三列任务列表
 */

import { AlertCircle, Clock, CheckCircle2, Zap } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { SandboxExecution, SandboxTaskSummary } from '@/types/project-sandbox'

interface ExecutionSectionProps {
  data: SandboxExecution
}

export function ExecutionSection({ data }: ExecutionSectionProps) {
  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <h3 className="mb-6 text-xl font-bold text-white">执行脉搏</h3>

      {/* 任务统计 */}
      <div className="mb-6 grid grid-cols-5 gap-4">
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
          trend="warning"
        />
        <StatCard
          label="阻塞"
          value={data.taskStats.blocked}
          icon={<AlertCircle className="h-5 w-5 text-red-500" />}
          trend="danger"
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

        {/* 阻塞/风险 */}
        <TaskColumn
          title="阻塞/风险"
          tasks={data.riskyTasks}
          icon={<AlertCircle className="h-5 w-5 text-red-500" />}
          emptyText="暂无阻塞或高风险任务"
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

// 任务卡片
function TaskCard({ task }: { task: SandboxTaskSummary }) {
  const priorityColor = {
    urgent: 'border-red-500/30 bg-red-500/10',
    high: 'border-orange-500/30 bg-orange-500/10',
    medium: 'border-yellow-500/30 bg-yellow-500/10',
    low: 'border-blue-500/30 bg-blue-500/10',
  }

  return (
    <div
      className={`cursor-pointer rounded border p-3 transition-all hover:scale-[1.02] ${
        priorityColor[task.priority as keyof typeof priorityColor] || 'border-white/10 bg-white/5'
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <h5 className="text-sm font-medium text-white line-clamp-2">{task.title}</h5>
        {(task.isOverdue || task.isBlocked) && (
          <AlertCircle className={`h-4 w-4 flex-shrink-0 ${task.isBlocked ? 'text-red-500' : 'text-yellow-500'}`} />
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Badge variant="outline" className="border-white/10 text-xs">
          {getStatusLabel(task.status)}
        </Badge>
        {task.dueDate && <span>{new Date(task.dueDate).toLocaleDateString('zh-CN')}</span>}
        {task.assignee && <span>· {task.assignee}</span>}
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
    blocked: '阻塞',
    pending: '待定',
  }
  return labels[status] || status
}
