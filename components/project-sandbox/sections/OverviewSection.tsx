'use client'

/**
 * 项目总览模块
 * 显示项目名称、简介、关键标签、进度环形图和核心指标
 */

import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { SandboxOverview } from '@/types/project-sandbox'

interface OverviewSectionProps {
  data: SandboxOverview
}

export function OverviewSection({ data }: OverviewSectionProps) {
  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      {/* 标题 */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-white">{data.projectName}</h2>
        {data.description && (
          <p className="mt-2 text-sm text-slate-400 line-clamp-2">{data.description}</p>
        )}
      </div>

      {/* 进度环形图 */}
      <div className="mb-6 flex items-center gap-6">
        <div className="relative h-32 w-32">
          {/* 环形进度 */}
          <svg className="h-32 w-32 -rotate-90 transform">
            <circle
              cx="64"
              cy="64"
              r="56"
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              className="text-slate-800"
            />
            <circle
              cx="64"
              cy="64"
              r="56"
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              strokeDasharray={`${2 * Math.PI * 56}`}
              strokeDashoffset={`${2 * Math.PI * 56 * (1 - data.progressPercentage / 100)}`}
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
            <span className="text-3xl font-bold text-white">{data.progressPercentage}%</span>
            <span className="text-xs text-slate-500">{getProgressSourceLabel(data.progressSource)}</span>
          </div>
        </div>

        {/* 右侧信息 */}
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400">负责人:</span>
            <span className="text-sm text-white">{data.owner || '未指定'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400">项目组:</span>
            <span className="text-sm text-white">{data.groupName || '未分组'}</span>
          </div>
          <Progress value={data.progressPercentage} className="h-2" />
        </div>
      </div>

      {/* 核心指标瓷片 */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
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
      className={`rounded-lg border p-4 transition-all hover:scale-105 ${statusColor[metric.status || 'normal']}`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-medium opacity-80">{metric.label}</span>
        {metric.trend && <TrendIcon className="h-3 w-3 opacity-60" />}
      </div>
      <div className="text-2xl font-bold">{metric.value}</div>
      {metric.description && (
        <p className="mt-1 text-xs opacity-60 line-clamp-1">{metric.description}</p>
      )}
    </div>
  )
}

// 进度来源标签
function getProgressSourceLabel(source: string): string {
  const labels = {
    manual: '手动设置',
    auto: '自动计算',
    calculated: '任务推算',
  }
  return labels[source as keyof typeof labels] || source
}
