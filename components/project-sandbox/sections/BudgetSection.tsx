'use client'

/**
 * 预算与成本模块
 * 显示预算总额、已使用、差额、使用率、CPI 和状态徽章
 */

import { DollarSign, TrendingUp, TrendingDown, AlertCircle, CheckCircle2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import type { SandboxBudget } from '@/types/project-sandbox'

interface BudgetSectionProps {
  data: SandboxBudget
}

export function BudgetSection({ data }: BudgetSectionProps) {
  const statusConfig = {
    not_configured: {
      icon: AlertCircle,
      color: 'text-slate-400',
      bg: 'bg-slate-500/10 border-slate-500/20',
      label: '待配置',
      message: '暂未配置项目预算',
    },
    normal: {
      icon: CheckCircle2,
      color: 'text-green-400',
      bg: 'bg-green-500/10 border-green-500/20',
      label: '执行正常',
      message: '预算使用在合理范围内',
    },
    warning: {
      icon: AlertCircle,
      color: 'text-yellow-400',
      bg: 'bg-yellow-500/10 border-yellow-500/20',
      label: '预算预警',
      message: '预算使用率超过 90%',
    },
    over_budget: {
      icon: AlertCircle,
      color: 'text-red-400',
      bg: 'bg-red-500/10 border-red-500/20',
      label: '预算超支',
      message: '预算使用已超出限额',
    },
  }

  const config = statusConfig[data.status]
  const Icon = config.icon

  // 未配置状态
  if (data.status === 'not_configured') {
    return (
      <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <DollarSign className="h-5 w-5" />
          预算与成本
        </h3>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <Icon className={`mb-3 h-10 w-10 ${config.color}`} />
          <p className="text-sm text-slate-400">{config.message}</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
        <DollarSign className="h-5 w-5" />
        预算与成本
      </h3>

      {/* 状态徽章 */}
      <div className={`mb-4 rounded-lg border p-3 ${config.bg}`}>
        <div className="flex items-center gap-2">
          <Icon className={`h-5 w-5 ${config.color}`} />
          <div>
            <p className={`font-semibold ${config.color}`}>{config.label}</p>
            <p className="text-xs text-slate-400">{config.message}</p>
          </div>
        </div>
      </div>

      {/* 预算总览 */}
      <div className="mb-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">预算总额</span>
          <span className="text-lg font-bold text-white">
            {formatCurrency(data.totalBudget, data.currency)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">已使用</span>
          <span className="font-semibold text-yellow-400">
            {formatCurrency(data.usedBudget, data.currency)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">剩余</span>
          <span
            className={`font-semibold ${
              data.remainingBudget < 0 ? 'text-red-400' : 'text-green-400'
            }`}
          >
            {formatCurrency(data.remainingBudget, data.currency)}
          </span>
        </div>
      </div>

      {/* 使用率进度条 */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="text-slate-400">使用率</span>
          <span className={`font-semibold ${config.color}`}>{data.utilizationRate}%</span>
        </div>
        <Progress value={Math.min(data.utilizationRate, 100)} className="h-2" />
      </div>

      {/* CPI 指标 */}
      {data.cpi !== null && (
        <div className="rounded-lg border border-white/5 bg-white/5 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {data.cpi >= 1 ? (
                <TrendingUp className="h-4 w-4 text-green-400" />
              ) : (
                <TrendingDown className="h-4 w-4 text-red-400" />
              )}
              <span className="text-xs text-slate-400">成本绩效指数 (CPI)</span>
            </div>
            <span
              className={`font-bold ${data.cpi >= 1 ? 'text-green-400' : 'text-red-400'}`}
            >
              {data.cpi.toFixed(2)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {data.cpi >= 1.2
              ? '成本控制优秀'
              : data.cpi >= 1
                ? '成本控制良好'
                : data.cpi >= 0.8
                  ? '成本有超支风险'
                  : '成本严重超支'}
          </p>
        </div>
      )}
    </Card>
  )
}

// 格式化货币
function formatCurrency(amount: number, currency: string): string {
  const symbols: Record<string, string> = {
    CNY: '¥',
    USD: '$',
    EUR: '€',
    GBP: '£',
  }

  const symbol = symbols[currency] || currency
  return `${symbol}${amount.toLocaleString('zh-CN')}`
}
