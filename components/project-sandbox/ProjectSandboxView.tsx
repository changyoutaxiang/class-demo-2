'use client'

/**
 * 项目沙盘主视图
 * 顶部三栏战略概览 + 单列信息流布局
 */

import type { ProjectSandboxData } from '@/types/project-sandbox'

// 导入各个模块组件
import { TopMetricsRow } from './sections/TopMetricsRow'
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
  const projectId = data.overview.projectId

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* 主内容区 */}
      <main className="mx-auto max-w-[1800px] px-6 py-8">
        <div className="space-y-8">
          {/* 顶部战略概览区：项目概览 + OKR + 健康 */}
          <section>
            <TopMetricsRow data={data} projectId={projectId} />
          </section>

          {/* 异常清单（如有异常则显示） */}
          <section>
            <AlertsPanel data={data} />
          </section>

          {/* 详细模块区 */}
          <div className="space-y-10">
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
                <DocumentsSection data={data.documents} projectId={projectId} />
              </div>
            </section>

            {/* AI助手独立一栏 */}
            <section className="space-y-8">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">AI场景顾问</h2>
                <p className="mt-1 text-sm text-slate-400">智能分析与建议</p>
              </div>
              <SandboxAIChat data={data.ai} projectId={projectId} />
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
