'use client'

/**
 * 顶部战略概览区 - 三栏布局
 * 从左到右：项目概览(40%) | OKR目标(40%) | 项目健康(20%)
 * 用于 Sandbox 页面最顶部
 */

import { useState } from 'react'
import { ProjectOverviewCard } from './ProjectOverviewCard'
import { OKRCard } from './OKRCard'
import { ProjectHealthCard } from './ProjectHealthCard'
import type { ProjectSandboxData } from '@/types/project-sandbox'

interface TopMetricsRowProps {
  data: ProjectSandboxData
  projectId: string
}

export function TopMetricsRow({ data, projectId }: TopMetricsRowProps) {
  // 本地状态管理 OKR Key Results（用于乐观更新）
  const [localKeyResults, setLocalKeyResults] = useState(data.strategy.keyResults)

  // 处理 OKR 状态切换
  const handleToggleKeyResult = async (krId: string, isAchieved: boolean) => {
    // 1. 乐观更新（本地状态）
    setLocalKeyResults((prev) =>
      prev.map((kr) => (kr.id === krId ? { ...kr, isAchieved } : kr))
    )

    // 2. 调用 API 持久化
    try {
      const response = await fetch(`/api/projects/${projectId}/okr/key-results/${krId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isAchieved }),
      })

      if (!response.ok) {
        throw new Error('Failed to update key result')
      }
    } catch (error) {
      console.error('[TopMetricsRow] Failed to update key result:', error)

      // 3. 回滚乐观更新
      setLocalKeyResults((prev) =>
        prev.map((kr) => (kr.id === krId ? { ...kr, isAchieved: !isAchieved } : kr))
      )

      // TODO: 显示 toast 错误提示
    }
  }

  return (
    <div className="flex gap-6 items-start">
      {/* 项目概览 - 40% */}
      <div className="w-[40%]">
        <ProjectOverviewCard data={data.overview} />
      </div>

      {/* OKR 目标 - 40% */}
      <div className="w-[40%]">
        <OKRCard
          data={{
            ...data.strategy,
            keyResults: localKeyResults, // 使用本地状态
          }}
          projectId={projectId}
          onToggleKeyResult={handleToggleKeyResult}
        />
      </div>

      {/* 项目健康 - 20% */}
      <div className="w-[20%]">
        <ProjectHealthCard data={data} />
      </div>
    </div>
  )
}
