'use client'

/**
 * 项目概览卡片
 * 显示项目名称、进度环形图、负责人、项目组、4个核心指标
 * 用于 Sandbox 页面顶部三栏布局（40% 宽度）
 */

import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { SandboxOverview } from '@/types/project-sandbox'

interface ProjectOverviewCardProps {
  data: SandboxOverview
}

export function ProjectOverviewCard({ data }: ProjectOverviewCardProps) {
  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl h-full">
      {/* 标题 */}
      <div className="mb-4">
        <h2 className="text-xl font-bold text-white truncate">{data.projectName}</h2>
        {data.description && (
          <p className="mt-1 text-xs text-slate-400 line-clamp-2">{data.description}</p>
        )}
      </div>

      {/* 进度环形图 + 基本信息 */}
      <div className="mb-4 flex items-center gap-4">
        {/* 进度环 */}
        <div className="relative h-24 w-24 flex-shrink-0">
          <svg className="h-24 w-24 -rotate-90 transform">
            <circle
              cx="48"
              cy="48"
              r="42"
              stroke="currentColor"
              strokeWidth="6"
              fill="transparent"
              className="text-slate-800"
            />
            <circle
              cx="48"
              cy="48"
              r="42"
              stroke="currentColor"
              strokeWidth="6"
              fill="transparent"
              strokeDasharray={`${2 * Math.PI * 42}`}
              strokeDashoffset={`${2 * Math.PI * 42 * (1 - data.progressPercentage / 100)}`}
              className={`${
                data.progressPercentage >= 80
                  ? 'text-green-500'
                  : data.progressPercentage >= 50
                    ? 'text-blue-500'
                    : 'text-yellow-500'
              } transition-all duration-500`}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold text-white">{data.progressPercentage}%</span>
            <span className="text-[10px] text-slate-500">{getProgressSourceLabel(data.progressSource)}</span>
          </div>
        </div>

        {/* 右侧信息 */}
        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 flex-shrink-0">负责人:</span>
            <span className="text-xs text-white truncate">{data.owner || '未指定'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 flex-shrink-0">项目组:</span>
            <span className="text-xs text-white truncate">{data.groupName || '未分组'}</span>
          </div>
          <Progress value={data.progressPercentage} className="h-1.5" />
        </div>
      </div>

      {/* 核心指标瓷片 */}
      <div className="grid grid-cols-2 gap-3">
        {data.metrics.map((metric) => (
          <MetricCard key={metric.key} metric={metric} />
        ))}
      </div>
    </Card>
  )
}

// 指标卡片
function MetricCard({ metric }: { metric: SandboxOverview['metrics'][0] }) {
  const statusColor = {
    normal: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    warning: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    danger: 'bg-red-500/10 text-red-400 border-red-500/20',
    success: 'bg-green-500/10 text-green-400 border-green-500/20',
  }

  const TrendIcon = metric.trend === 'up' ? TrendingUp : metric.trend === 'down' ? TrendingDown : Minus

  return (
    <div
      className={`rounded-lg border p-3 transition-all hover:scale-105 ${statusColor[metric.status || 'normal']}`}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[10px] font-medium opacity-80 truncate">{metric.label}</span>
        {metric.trend && <TrendIcon className="h-3 w-3 opacity-60 flex-shrink-0" />}
      </div>
      <div className="text-xl font-bold truncate">{metric.value}</div>
      {metric.description && (
        <p className="mt-1 text-[10px] opacity-60 line-clamp-1">{metric.description}</p>
      )}
    </div>
  )
}

// 进度来源标签
function getProgressSourceLabel(source: string): string {
  const labels: Record<string, string> = {
    manual: '手动设置',
    task_based: '基于任务',
    milestone_based: '基于里程碑',
    auto: '自动计算',
  }
  return labels[source] || source
}
