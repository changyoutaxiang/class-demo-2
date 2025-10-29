'use client'

/**
 * OKR 目标卡片
 * 显示项目的 Objective 和 Key Results
 * 复用 components/shared/OKRSection 组件（带奖杯互动效果）
 * 用于 Sandbox 页面顶部三栏布局（40% 宽度）
 */

import { Card } from '@/components/ui/card'
import { OKRSection } from '@/components/shared/OKRSection'
import type { SandboxStrategy } from '@/types/project-sandbox'
import type { ProjectKeyResult } from '@/types'

interface OKRCardProps {
  data: SandboxStrategy
  projectId: string
  onToggleKeyResult?: (krId: string, isAchieved: boolean) => void
}

export function OKRCard({ data, projectId, onToggleKeyResult }: OKRCardProps) {
  // 如果没有设置 OKR，显示空状态
  if (!data.objective && data.keyResults.length === 0) {
    return (
      <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl h-full flex flex-col items-center justify-center">
        <div className="text-center space-y-2">
          <p className="text-slate-400 text-sm">暂未设置项目 OKR</p>
          <p className="text-xs text-slate-500">在项目设置中添加目标和关键结果</p>
        </div>
      </Card>
    )
  }

  // 转换 SandboxKeyResult 为 ProjectKeyResult 格式
  const adaptedKeyResults: ProjectKeyResult[] = data.keyResults.map((kr) => ({
    id: kr.id,
    title: kr.description, // SandboxKeyResult 的 description 对应 ProjectKeyResult 的 title
    metric: kr.unit,
    current: kr.currentValue,
    target: kr.targetValue,
    progress: kr.progress,
    // 状态映射：SandboxKeyResult 的 'achieved' -> ProjectKeyResult 的 'completed'
    status: kr.status === 'achieved' ? 'completed' : kr.status,
    isAchieved: kr.status === 'achieved', // 根据 status 判断是否达成
  }))

  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl h-full">
      <OKRSection
        objective={data.objective}
        results={adaptedKeyResults}
        onToggleAchieved={onToggleKeyResult}
      />
    </Card>
  )
}
