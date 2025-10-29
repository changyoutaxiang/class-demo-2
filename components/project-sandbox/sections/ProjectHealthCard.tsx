'use client'

/**
 * 项目健康卡片
 * 显示项目健康状态（绿色/黄色/红色）
 * 提取自 AlertsPanel 的健康状态部分
 * 用于 Sandbox 页面顶部三栏布局（20% 宽度）
 */

import { CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import type { ProjectSandboxData } from '@/types/project-sandbox'

interface ProjectHealthCardProps {
  data: ProjectSandboxData
}

interface HealthStatus {
  type: 'healthy' | 'warning' | 'critical'
  icon: typeof CheckCircle2
  iconColor: string
  title: string
  description: string
}

export function ProjectHealthCard({ data }: ProjectHealthCardProps) {
  // 计算健康状态
  const healthStatus = calculateHealthStatus(data)

  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl h-full">
      <div className="flex flex-col items-center justify-center h-full space-y-3 text-center">
        {/* 状态图标 */}
        <healthStatus.icon className={`h-12 w-12 ${healthStatus.iconColor}`} />

        {/* 标题 */}
        <div>
          <h3 className="text-base font-bold text-white">{healthStatus.title}</h3>
          <p className="mt-1 text-xs text-slate-400">{healthStatus.description}</p>
        </div>
      </div>
    </Card>
  )
}

// 计算健康状态
function calculateHealthStatus(data: ProjectSandboxData): HealthStatus {
  let alertCount = 0

  // 1. 高风险任务
  if (data.execution.riskyTasks.length > 0) {
    alertCount += data.execution.riskyTasks.length
  }

  // 2. 逾期任务
  if (data.execution.taskStats.overdue > 0) {
    alertCount += data.execution.taskStats.overdue
  }

  // 3. 预算预警
  if (data.budget.status === 'over_budget' || data.budget.status === 'warning') {
    alertCount += 1
  }

  // 4. 进度落后预警
  if (data.execution.taskStats.inProgress > 0 && data.overview.progressPercentage < 30) {
    alertCount += 1
  }

  // 根据异常数量返回状态
  if (alertCount === 0) {
    return {
      type: 'healthy',
      icon: CheckCircle2,
      iconColor: 'text-emerald-500',
      title: '项目健康',
      description: '暂无异常项目',
    }
  } else if (alertCount <= 2) {
    return {
      type: 'warning',
      icon: AlertTriangle,
      iconColor: 'text-yellow-500',
      title: '需要关注',
      description: `${alertCount} 项异常`,
    }
  } else {
    return {
      type: 'critical',
      icon: AlertCircle,
      iconColor: 'text-red-500',
      title: '高风险状态',
      description: `${alertCount} 项异常`,
    }
  }
}
