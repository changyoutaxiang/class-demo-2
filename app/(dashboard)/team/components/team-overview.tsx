'use client'

/**
 * Team Overview Component - MVP Version
 *
 * Displays team-level statistics:
 * - 4 KPI cards
 * - Workload distribution chart (pie chart)
 * - Top 5 performers list
 */

import { Users, FolderKanban, CheckCircle2, Clock, RefreshCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useTeamStats } from '@/hooks/team/useTeamStats'
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts'
import { ReactNode } from 'react'
import { WorkloadDistribution } from '@/types/team'

interface KPICardProps {
  icon: ReactNode
  title: string
  value: string | number
  subtitle: string
}

interface WorkloadChartProps {
  distribution: WorkloadDistribution
}

export default function TeamOverview() {
  const { data, isLoading, refetch, isFetching } = useTeamStats()
  const stats = data?.data

  if (isLoading) {
    return <TeamOverviewSkeleton />
  }

  if (!stats) {
    return <div className="text-center text-muted-foreground py-8">加载失败</div>
  }

  return (
    <div className="space-y-6">
      {/* Header with refresh button */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">团队概览</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
          刷新数据
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <KPICard
          icon={<Users className="h-5 w-5" />}
          title="总成员数"
          value={stats.totalMembers}
          subtitle={`${stats.activeMembers} 名活跃`}
        />
        <KPICard
          icon={<FolderKanban className="h-5 w-5" />}
          title="进行中项目"
          value={stats.activeProjects}
          subtitle={`共 ${stats.totalProjects} 个项目`}
        />
        <KPICard
          icon={<CheckCircle2 className="h-5 w-5" />}
          title="本周任务"
          value={stats.activeTasks}
          subtitle={`完成 ${stats.completedTasks} 个`}
        />
        <KPICard
          icon={<Clock className="h-5 w-5" />}
          title="平均完成率"
          value={`${stats.avgCompletionRate}%`}
          subtitle={`本周 ${stats.weeklyHours}h`}
        />
      </div>

      {/* Workload Distribution Chart */}
      <Card>
        <CardHeader>
          <CardTitle>工作负载分布</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <WorkloadChart distribution={stats.workloadDistribution} />
          </div>
        </CardContent>
      </Card>

      {/* Top Performers */}
      <Card>
        <CardHeader>
          <CardTitle>本周活跃成员 Top 5</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {stats.topPerformers.map((performer, index) => (
              <div key={performer.id} className="flex items-center gap-3">
                <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/20 text-primary text-sm font-bold">
                  {index + 1}
                </div>
                <div className="flex-1">
                  <p className="font-medium">{performer.name}</p>
                  <p className="text-sm text-muted-foreground">
                    完成 {performer.completedTasks}/{performer.totalTasks} 任务
                  </p>
                </div>
                <div className="text-sm font-medium text-green-500">
                  {performer.completionRate}%
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function KPICard({ icon, title, value, subtitle }: KPICardProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            {icon}
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function WorkloadChart({ distribution }: WorkloadChartProps) {
  const data = [
    { name: '轻负载', value: distribution.light, color: '#22c55e' },
    { name: '中负载', value: distribution.medium, color: '#eab308' },
    { name: '重负载', value: distribution.heavy, color: '#ef4444' },
  ]

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={(entry) => `${entry.name}: ${entry.value}`}
          outerRadius={80}
          fill="#8884d8"
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  )
}

function TeamOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 bg-slate-800 rounded animate-pulse" />
        ))}
      </div>
      <div className="h-64 bg-slate-800 rounded animate-pulse" />
      <div className="h-64 bg-slate-800 rounded animate-pulse" />
    </div>
  )
}
