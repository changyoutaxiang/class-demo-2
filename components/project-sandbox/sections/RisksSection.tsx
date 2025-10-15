'use client'

/**
 * 风险雷达模块
 * 显示风险统计和风险卡片列表
 */

import { AlertTriangle, Shield, Clock, CheckCircle2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { SandboxRisks, SandboxRisk } from '@/types/project-sandbox'

interface RisksSectionProps {
  data: SandboxRisks
}

export function RisksSection({ data }: RisksSectionProps) {
  // 空状态
  if (data.totalRisks === 0) {
    return (
      <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <Shield className="h-5 w-5" />
          风险雷达
        </h3>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <Shield className="mb-3 h-10 w-10 text-green-600" />
          <p className="text-sm text-green-400">暂无风险登记</p>
          <p className="mt-1 text-xs text-slate-500">保持良好状态</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
        <AlertTriangle className="h-5 w-5" />
        风险雷达
      </h3>

      {/* 风险统计 */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-center">
          <p className="text-xs text-red-400">高</p>
          <p className="text-xl font-bold text-red-400">{data.highSeverity}</p>
        </div>
        <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-2 text-center">
          <p className="text-xs text-yellow-400">中</p>
          <p className="text-xl font-bold text-yellow-400">{data.mediumSeverity}</p>
        </div>
        <div className="rounded-lg border border-blue-500/20 bg-blue-500/10 p-2 text-center">
          <p className="text-xs text-blue-400">低</p>
          <p className="text-xl font-bold text-blue-400">{data.lowSeverity}</p>
        </div>
      </div>

      {/* 风险列表 */}
      <div className="space-y-3">
        {data.risks.slice(0, 5).map((risk) => (
          <RiskCard key={risk.id} risk={risk} />
        ))}
      </div>

      {data.risks.length > 5 && (
        <p className="mt-3 text-center text-xs text-slate-500">
          共 {data.risks.length} 个风险,显示前 5 个
        </p>
      )}
    </Card>
  )
}

// 风险卡片
function RiskCard({ risk }: { risk: SandboxRisk }) {
  const severityConfig = {
    high: {
      icon: AlertTriangle,
      color: 'text-red-400',
      bg: 'border-red-500/30 bg-red-500/10',
      label: '高',
    },
    medium: {
      icon: AlertTriangle,
      color: 'text-yellow-400',
      bg: 'border-yellow-500/30 bg-yellow-500/10',
      label: '中',
    },
    low: {
      icon: AlertTriangle,
      color: 'text-blue-400',
      bg: 'border-blue-500/30 bg-blue-500/10',
      label: '低',
    },
  }

  const statusConfig = {
    identified: { icon: Clock, color: 'text-slate-400', label: '已识别' },
    monitoring: { icon: Shield, color: 'text-blue-400', label: '监控中' },
    mitigating: { icon: AlertTriangle, color: 'text-yellow-400', label: '缓解中' },
    resolved: { icon: CheckCircle2, color: 'text-green-400', label: '已解决' },
  }

  const severityInfo = severityConfig[risk.severity]
  const statusInfo = statusConfig[risk.status]
  const SeverityIcon = severityInfo.icon
  const StatusIcon = statusInfo.icon

  return (
    <div
      className={`cursor-pointer rounded-lg border p-3 transition-all hover:scale-[1.01] ${severityInfo.bg}`}
    >
      {/* 标题行 */}
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <SeverityIcon className={`h-4 w-4 flex-shrink-0 ${severityInfo.color}`} />
          <h5 className="text-sm font-medium text-white line-clamp-2">{risk.title}</h5>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge
            variant="outline"
            className={`border-white/10 text-xs ${severityInfo.color}`}
          >
            {severityInfo.label}
          </Badge>
          <Badge
            variant="outline"
            className={`border-white/10 text-xs ${statusInfo.color}`}
          >
            {statusInfo.label}
          </Badge>
        </div>
      </div>

      {/* 描述 */}
      {risk.description && (
        <p className="mb-2 text-xs text-slate-400 line-clamp-2">{risk.description}</p>
      )}

      {/* 底部信息 */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        {risk.owner && <span>负责: {risk.owner}</span>}
        {risk.followUpDate && (
          <span>跟进: {new Date(risk.followUpDate).toLocaleDateString('zh-CN')}</span>
        )}
      </div>

      {/* 应对策略 */}
      {risk.mitigationStrategy && (
        <div className="mt-2 rounded border border-white/5 bg-white/5 p-2">
          <p className="text-xs text-slate-400">
            <span className="font-medium text-white">应对策略:</span>{' '}
            {risk.mitigationStrategy}
          </p>
        </div>
      )}
    </div>
  )
}
