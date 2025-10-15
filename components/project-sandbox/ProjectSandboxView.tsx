'use client'

/**
 * 项目沙盘主视图
 * 左右双栏布局,展示项目全景信息
 */

import { useState } from 'react'
import { RefreshCw, ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { ProjectSandboxData } from '@/types/project-sandbox'

// 导入各个模块组件
import { OverviewSection } from './sections/OverviewSection'
import { ExecutionSection } from './sections/ExecutionSection'
import { ScheduleSection } from './sections/ScheduleSection'
import { StrategySection } from './sections/StrategySection'
import { BudgetSection } from './sections/BudgetSection'
import { TeamSection } from './sections/TeamSection'
import { RisksSection } from './sections/RisksSection'
import { DocumentsSection } from './sections/DocumentsSection'
import { SandboxAIChat } from './sections/SandboxAIChat'

interface ProjectSandboxViewProps {
  data: ProjectSandboxData
}

export function ProjectSandboxView({ data: initialData }: ProjectSandboxViewProps) {
  const router = useRouter()
  const [data, setData] = useState(initialData)
  const [isRefreshing, setIsRefreshing] = useState(false)

  // 刷新数据
  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      const response = await fetch(`/api/projects/${data.overview.projectId}/sandbox`)
      if (response.ok) {
        const result = await response.json()
        if (result.data) {
          setData(result.data)
        }
      }
    } catch (error) {
      console.error('Failed to refresh data:', error)
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* 顶部导航区 */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {/* 左侧: 返回按钮 + 项目信息 */}
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.back()}
                className="hover:bg-white/5"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                返回
              </Button>

              <div className="h-6 w-px bg-white/10" />

              <div>
                <h1 className="text-xl font-bold text-white">{data.overview.projectName}</h1>
                <div className="mt-1 flex items-center gap-3 text-sm text-slate-400">
                  <span className="rounded bg-blue-500/10 px-2 py-0.5 text-blue-400">
                    {data.overview.status}
                  </span>
                  <span className="rounded bg-purple-500/10 px-2 py-0.5 text-purple-400">
                    {data.overview.priority}
                  </span>
                  {data.overview.groupName && (
                    <span className="text-slate-500">{data.overview.groupName}</span>
                  )}
                </div>
              </div>
            </div>

            {/* 右侧: 刷新按钮 + 更新时间 */}
            <div className="flex items-center gap-4">
              <span className="text-sm text-slate-500">
                更新于 {new Date(data.metadata.lastUpdated).toLocaleString('zh-CN')}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="border-white/10 hover:bg-white/5"
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                刷新
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* 主内容区: 左右双栏布局 */}
      <main className="container mx-auto px-6 py-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
          {/* 左侧主线 */}
          <div className="space-y-8">
            <OverviewSection data={data.overview} />
            <ExecutionSection data={data.execution} />
            <ScheduleSection data={data.schedule} />
            <StrategySection data={data.strategy} />
          </div>

          {/* 右侧辅助 */}
          <div className="space-y-8">
            <BudgetSection data={data.budget} />
            <TeamSection data={data.team} />
            <RisksSection data={data.risks} />
            <DocumentsSection data={data.documents} />
            <SandboxAIChat data={data.ai} projectId={data.overview.projectId} />
          </div>
        </div>
      </main>
    </div>
  )
}

// Loading 组件
export function ProjectSandboxViewSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-6 py-4">
          <Skeleton className="h-16 w-full bg-white/5" />
        </div>
      </header>
      <main className="container mx-auto px-6 py-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
          <div className="space-y-8">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-64 w-full bg-white/5" />
            ))}
          </div>
          <div className="space-y-8">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-48 w-full bg-white/5" />
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
