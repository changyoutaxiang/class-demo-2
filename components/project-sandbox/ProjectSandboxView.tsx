'use client'

/**
 * 项目沙盘主视图
 * 单列信息流布局,展示项目全景信息
 */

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

export function ProjectSandboxView({ data }: ProjectSandboxViewProps) {

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* 主内容区: 双栏布局 (桌面端) */}
      <main className="mx-auto max-w-[1800px] px-6 py-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          {/* 左侧固定列: 总览 + 异常清单 */}
          <aside className="w-full lg:sticky lg:top-8 lg:w-[380px] lg:shrink-0">
            <div className="space-y-6">
              {/* 项目总览 */}
              <section>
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
            <section className="space-y-8">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">执行态势</h2>
                <p className="mt-1 text-sm text-slate-400">任务进度与执行状况</p>
              </div>
              <ExecutionSection data={data.execution} />
              <ScheduleSection data={data.schedule} />
            </section>

            {/* 战略目标分组 */}
            <section className="space-y-8">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">战略目标</h2>
                <p className="mt-1 text-sm text-slate-400">OKR与关键结果</p>
              </div>
              <StrategySection data={data.strategy} />
            </section>

            {/* 保障要素分组 */}
            <section className="space-y-8">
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
            <section className="space-y-8">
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
