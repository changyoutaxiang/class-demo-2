'use client'

/**
 * 项目沙盘主视图
 * 单列信息流布局,展示项目全景信息
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { RefreshCw, ArrowLeft, LayoutDashboard, Activity, Target, Shield, AlertCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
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
import { AlertsPanel } from './sections/AlertsPanel'

interface ProjectSandboxViewProps {
  data: ProjectSandboxData
}

// 类型守卫：验证 API 响应数据格式
function isProjectSandboxData(data: unknown): data is ProjectSandboxData {
  if (!data || typeof data !== 'object') return false

  const d = data as Record<string, unknown>

  return (
    'overview' in d &&
    'execution' in d &&
    'schedule' in d &&
    'strategy' in d &&
    'budget' in d &&
    'team' in d &&
    'risks' in d &&
    'documents' in d &&
    'ai' in d &&
    'metadata' in d &&
    typeof d.overview === 'object' &&
    d.overview !== null &&
    'projectId' in d.overview
  )
}

export function ProjectSandboxView({ data: initialData }: ProjectSandboxViewProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [data, setData] = useState(initialData)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastSuccessfulUpdate, setLastSuccessfulUpdate] = useState<string | null>(null)
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  // Section refs for navigation
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({
    overview: null,
    'execution-overview': null,
    'strategy-okr': null,
    'support-resources': null,
    'ai-assistant': null,
  })

  // Header and nav refs for offset calculation
  const headerRef = useRef<HTMLElement>(null)
  const navRef = useRef<HTMLElement>(null)

  // 从 localStorage 加载上次成功更新时间
  useEffect(() => {
    // SSR 检查：确保在客户端环境执行
    if (typeof window === 'undefined') return

    const storageKey = `sandbox-last-update-${data.overview.projectId}`

    try {
      const storedTime = localStorage.getItem(storageKey)
      if (storedTime) {
        setLastSuccessfulUpdate(storedTime)
      } else {
        // 首次加载，使用初始数据的更新时间
        const initialTime = initialData.metadata.lastUpdated
        setLastSuccessfulUpdate(initialTime)
        localStorage.setItem(storageKey, initialTime)
      }
    } catch (error) {
      // localStorage 可能被禁用（隐私模式）
      console.warn('Failed to access localStorage:', error)
      setLastSuccessfulUpdate(initialData.metadata.lastUpdated)
    }
  }, [data.overview.projectId, initialData.metadata.lastUpdated])

  // 滚动到指定 section
  const scrollToSection = useCallback((sectionId: string) => {
    const section = sectionRefs.current[sectionId]
    if (!section) {
      console.warn(`Section "${sectionId}" not found`)
      return
    }

    // 使用 requestAnimationFrame 确保布局已更新
    requestAnimationFrame(() => {
      const headerHeight = headerRef.current?.offsetHeight || 0
      const navHeight = navRef.current?.offsetHeight || 0

      // 响应式间距：移动端 8px，桌面端 16px
      const gap = typeof window !== 'undefined' && window.innerWidth < 1024 ? 8 : 16
      const totalOffset = headerHeight + navHeight + gap

      // 获取元素相对文档的位置
      const elementRect = section.getBoundingClientRect()
      const absoluteTop = elementRect.top + window.pageYOffset

      window.scrollTo({
        top: absoluteTop - totalOffset,
        behavior: 'smooth',
      })
    })
  }, [])

  // 刷新数据（支持重试）
  const handleRefresh = useCallback(async (isRetry = false) => {
    setIsRefreshing(true)
    setRefreshError(null)

    try {
      const response = await fetch(`/api/projects/${data.overview.projectId}/sandbox`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      })

      if (!response.ok) {
        throw new Error(`请求失败 (${response.status}): ${response.statusText}`)
      }

      const result = await response.json()

      // 使用类型守卫验证数据
      if (!result.data || !isProjectSandboxData(result.data)) {
        throw new Error('服务器返回数据格式错误')
      }

      // 更新数据
      setData(result.data)

      // 记录成功时间
      const now = new Date().toISOString()
      setLastSuccessfulUpdate(now)

      // 安全保存到 localStorage
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(`sandbox-last-update-${data.overview.projectId}`, now)
        } catch (error) {
          console.warn('Failed to save to localStorage:', error)
        }
      }

      // 重置重试计数
      setRetryCount(0)
      setRefreshError(null)

      toast({
        title: '刷新成功',
        description: `沙盘数据已更新 (${new Date(now).toLocaleTimeString('zh-CN')})`,
      })
    } catch (error) {
      console.error('Failed to refresh data:', error)
      const errorMessage = error instanceof Error ? error.message : '网络错误'

      setRefreshError(errorMessage)

      // 使用函数式更新来避免闭包陷阱
      setRetryCount((currentCount) => {
        const newCount = isRetry ? currentCount : currentCount + 1

        toast({
          title: '刷新失败',
          description: errorMessage,
          variant: 'destructive',
          action: newCount < 3 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleRefresh(true)}
              className="ml-2"
            >
              重试 ({3 - newCount}/3)
            </Button>
          ) : undefined,
        })

        return newCount
      })
    } finally {
      setIsRefreshing(false)
    }
  }, [data.overview.projectId, toast])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* 顶部导航区 */}
      <header ref={headerRef} className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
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
              <div className="flex flex-col items-end">
                {lastSuccessfulUpdate && (
                  <span className="text-sm text-slate-500">
                    上次更新: {new Date(lastSuccessfulUpdate).toLocaleString('zh-CN', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
                {refreshError && (
                  <div className="flex items-center gap-1 text-xs text-red-400">
                    <AlertCircle className="h-3 w-3" />
                    <span>{refreshError}</span>
                  </div>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRefresh(false)}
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

      {/* 快速导航栏 */}
      <nav ref={navRef} className="sticky top-[73px] z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 py-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            <NavLink
              sectionId="overview"
              icon={<LayoutDashboard className="h-4 w-4" />}
              label="总览"
              onClick={scrollToSection}
            />
            <NavLink
              sectionId="execution-overview"
              icon={<Activity className="h-4 w-4" />}
              label="执行态势"
              onClick={scrollToSection}
            />
            <NavLink
              sectionId="strategy-okr"
              icon={<Target className="h-4 w-4" />}
              label="战略目标"
              onClick={scrollToSection}
            />
            <NavLink
              sectionId="support-resources"
              icon={<Shield className="h-4 w-4" />}
              label="保障要素"
              onClick={scrollToSection}
            />
            <NavLink
              sectionId="ai-assistant"
              icon={<Activity className="h-4 w-4" />}
              label="AI顾问"
              onClick={scrollToSection}
            />
          </div>
        </div>
      </nav>

      {/* 主内容区: 双栏布局 (桌面端) */}
      <main className="mx-auto max-w-[1800px] px-6 py-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          {/* 左侧固定列: 总览 + 异常清单 */}
          <aside className="w-full lg:sticky lg:top-[150px] lg:w-[380px] lg:shrink-0">
            <div className="space-y-6">
              {/* 项目总览 */}
              <section
                id="overview"
                ref={(el) => {
                  sectionRefs.current['overview'] = el
                }}
              >
                <OverviewSection data={data.overview} />
              </section>

              {/* 异常清单 */}
              <section>
                <AlertsPanel data={data} />
              </section>
            </div>
          </aside>

          {/* 右侧滚动列: 详细模块 */}
          <div className="flex-1 space-y-10 lg:min-w-0">
            {/* 执行态势分组 */}
            <section
              id="execution-overview"
              className="space-y-8"
              ref={(el) => {
                sectionRefs.current['execution-overview'] = el
              }}
            >
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">执行态势</h2>
                <p className="mt-1 text-sm text-slate-400">任务进度与执行状况</p>
              </div>
              <ExecutionSection data={data.execution} />
              <ScheduleSection data={data.schedule} />
            </section>

            {/* 战略目标分组 */}
            <section
              id="strategy-okr"
              className="space-y-8"
              ref={(el) => {
                sectionRefs.current['strategy-okr'] = el
              }}
            >
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">战略目标</h2>
                <p className="mt-1 text-sm text-slate-400">OKR与关键结果</p>
              </div>
              <StrategySection data={data.strategy} />
            </section>

            {/* 保障要素分组 */}
            <section
              id="support-resources"
              className="space-y-8"
              ref={(el) => {
                sectionRefs.current['support-resources'] = el
              }}
            >
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">保障要素</h2>
                <p className="mt-1 text-sm text-slate-400">预算、团队、风险与文档</p>
              </div>

              {/* 预算和团队并排 */}
              <div className="grid gap-8 lg:grid-cols-2">
                <BudgetSection data={data.budget} />
                <TeamSection data={data.team} />
              </div>

              {/* 风险和文档并排 */}
              <div className="grid gap-8 lg:grid-cols-2">
                <RisksSection data={data.risks} />
                <DocumentsSection data={data.documents} projectId={data.overview.projectId} />
              </div>
            </section>

            {/* AI助手独立一栏 */}
            <section
              id="ai-assistant"
              className="space-y-8"
              ref={(el) => {
                sectionRefs.current['ai-assistant'] = el
              }}
            >
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">AI场景顾问</h2>
                <p className="mt-1 text-sm text-slate-400">智能分析与建议</p>
              </div>
              <SandboxAIChat data={data.ai} projectId={data.overview.projectId} />
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}

// 导航链接组件
function NavLink({
  sectionId,
  icon,
  label,
  onClick,
}: {
  sectionId: string
  icon: React.ReactNode
  label: string
  onClick: (sectionId: string) => void
}) {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    onClick(sectionId)
  }

  return (
    <button
      onClick={handleClick}
      className="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
    >
      {icon}
      <span>{label}</span>
    </button>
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
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="space-y-10">
          {/* 模拟各个分组的骨架 */}
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="space-y-4">
              <Skeleton className="h-10 w-48 bg-white/5" />
              <Skeleton className="h-64 w-full bg-white/5" />
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
