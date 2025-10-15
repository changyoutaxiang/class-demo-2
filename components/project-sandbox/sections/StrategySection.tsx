'use client'

/**
 * 战略对齐 (OKR) 模块
 * 显示 Objective 和 Key Results
 */

import { Target, TrendingUp, CheckCircle2, AlertTriangle, Clock } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import type { SandboxStrategy, SandboxKeyResult } from '@/types/project-sandbox'

interface StrategySectionProps {
  data: SandboxStrategy
}

export function StrategySection({ data }: StrategySectionProps) {
  // 如果没有设置 OKR，显示空状态
  if (!data.objective && data.keyResults.length === 0) {
    return (
      <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
        <h3 className="mb-4 flex items-center gap-2 text-xl font-bold text-white">
          <Target className="h-6 w-6" />
          战略对齐 (OKR)
        </h3>
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <Target className="mb-4 h-12 w-12 text-slate-600" />
          <p className="text-slate-400">暂未设置项目 OKR</p>
          <p className="mt-2 text-xs text-slate-500">在项目设置中添加目标和关键结果</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <h3 className="mb-6 flex items-center gap-2 text-xl font-bold text-white">
        <Target className="h-6 w-6" />
        战略对齐 (OKR)
      </h3>

      {/* Objective */}
      {data.objective && (
        <div className="mb-6 rounded-lg border border-purple-500/30 bg-purple-500/10 p-4">
          <div className="mb-2 flex items-center gap-2">
            <Target className="h-5 w-5 text-purple-400" />
            <span className="text-sm font-medium text-purple-400">Objective</span>
          </div>
          <p className="text-lg font-semibold text-white">{data.objective}</p>
        </div>
      )}

      {/* Key Results */}
      <div className="space-y-4">
        <h4 className="flex items-center gap-2 font-semibold text-white">
          <TrendingUp className="h-5 w-5 text-slate-400" />
          Key Results
          <span className="ml-auto text-sm text-slate-500">{data.keyResults.length} 个</span>
        </h4>

        {data.keyResults.length === 0 ? (
          <p className="text-center text-sm text-slate-500">暂无关键结果</p>
        ) : (
          <div className="space-y-3">
            {data.keyResults.map((kr) => (
              <KeyResultCard key={kr.id} keyResult={kr} />
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

// 关键结果卡片
function KeyResultCard({ keyResult }: { keyResult: SandboxKeyResult }) {
  const statusConfig = {
    not_started: {
      icon: Clock,
      color: 'text-slate-400',
      bg: 'bg-slate-500/10 border-slate-500/20',
      label: '未开始',
    },
    at_risk: {
      icon: AlertTriangle,
      color: 'text-yellow-400',
      bg: 'bg-yellow-500/10 border-yellow-500/20',
      label: '风险',
    },
    on_track: {
      icon: TrendingUp,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10 border-blue-500/20',
      label: '进行中',
    },
    achieved: {
      icon: CheckCircle2,
      color: 'text-green-400',
      bg: 'bg-green-500/10 border-green-500/20',
      label: '已达成',
    },
  }

  const config = statusConfig[keyResult.status]
  const Icon = config.icon

  return (
    <div className={`rounded-lg border p-4 transition-all hover:scale-[1.01] ${config.bg}`}>
      {/* 顶部: 描述 + 状态 */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Icon className={`h-5 w-5 flex-shrink-0 ${config.color}`} />
          <p className="font-medium text-white">{keyResult.description}</p>
        </div>
        <Badge variant="outline" className={`border-white/10 text-xs ${config.color}`}>
          {config.label}
        </Badge>
      </div>

      {/* 进度条 */}
      <div className="mb-3">
        <Progress value={keyResult.progress} className="h-2" />
      </div>

      {/* 底部: 当前值/目标值 + 负责人 */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-4">
          <span className="text-slate-400">
            当前:{' '}
            <span className={`font-semibold ${config.color}`}>
              {keyResult.currentValue}
              {keyResult.unit}
            </span>
          </span>
          <span className="text-slate-500">
            目标:{' '}
            <span className="font-semibold text-white">
              {keyResult.targetValue}
              {keyResult.unit}
            </span>
          </span>
          <span className={`font-medium ${config.color}`}>{keyResult.progress}%</span>
        </div>
        {keyResult.owner && (
          <span className="text-xs text-slate-500">负责: {keyResult.owner}</span>
        )}
      </div>
    </div>
  )
}
