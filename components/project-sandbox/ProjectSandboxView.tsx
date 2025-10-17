'use client'

/**
 * 项目沙盘主视图
 * 单列信息流布局,展示项目全景信息
 */

import { useState } from 'react'
import { RefreshCw, ArrowLeft, LayoutDashboard, Activity, Target, Shield } from 'lucide-react'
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

interface ProjectSandboxViewProps {
  data: ProjectSandboxData
}

export function ProjectSandboxView({ data: initialData }: ProjectSandboxViewProps) {
  const router = useRouter()
  const { toast } = useToast()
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
          toast({
            title: '刷新成功',
            description: '沙盘数据已更新',
          })
        } else {
          throw new Error('数据格式错误')
        }
      } else {
        throw new Error(`请求失败: ${response.status}`)
      }
    } catch (error) {
      console.error('Failed to refresh data:', error)
      toast({
        title: '刷新失败',
        description: error instanceof Error ? error.message : '网络错误,请稍后重试',
        variant: 'destructive',
      })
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

      {/* 快速导航栏 */}
      <nav className="sticky top-[73px] z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 py-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            <NavLink href="#overview" icon={<LayoutDashboard className="h-4 w-4" />} label="总览" />
            <NavLink href="#execution-overview" icon={<Activity className="h-4 w-4" />} label="执行态势" />
            <NavLink href="#strategy-okr" icon={<Target className="h-4 w-4" />} label="战略目标" />
            <NavLink href="#support-resources" icon={<Shield className="h-4 w-4" />} label="保障要素" />
            <NavLink href="#ai-assistant" icon={<Activity className="h-4 w-4" />} label="AI顾问" />
          </div>
        </div>
      </nav>

      {/* 主内容区: 单列信息流 */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="space-y-10">
          {/* 项目总览 */}
          <section id="overview">
            <OverviewSection data={data.overview} />
          </section>

          {/* 执行态势分组 */}
          <section id="execution-overview" className="space-y-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white">执行态势</h2>
              <p className="mt-1 text-sm text-slate-400">任务进度与执行状况</p>
            </div>
            <ExecutionSection data={data.execution} />
            <ScheduleSection data={data.schedule} />
          </section>

          {/* 战略目标分组 */}
          <section id="strategy-okr" className="space-y-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white">战略目标</h2>
              <p className="mt-1 text-sm text-slate-400">OKR与关键结果</p>
            </div>
            <StrategySection data={data.strategy} />
          </section>

          {/* 保障要素分组 */}
          <section id="support-resources" className="space-y-8">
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
              <DocumentsSection data={data.documents} />
            </div>
          </section>

          {/* AI助手独立一栏 */}
          <section id="ai-assistant" className="space-y-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white">AI场景顾问</h2>
              <p className="mt-1 text-sm text-slate-400">智能分析与建议</p>
            </div>
            <SandboxAIChat data={data.ai} projectId={data.overview.projectId} />
          </section>
        </div>
      </main>
    </div>
  )
}

// 导航链接组件
function NavLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    const target = document.querySelector(href)
    if (target) {
      // 动态获取header和nav的实际高度
      const header = document.querySelector('header')
      const nav = document.querySelector('nav')
      const headerHeight = header?.getBoundingClientRect().height || 0
      const navHeight = nav?.getBoundingClientRect().height || 0
      const headerOffset = headerHeight + navHeight

      const elementPosition = target.getBoundingClientRect().top
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      })
    }
  }

  return (
    <a
      href={href}
      onClick={handleClick}
      className="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
    >
      {icon}
      <span>{label}</span>
    </a>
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
