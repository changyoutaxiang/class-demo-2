/**
 * Team Page - MVP Version
 *
 * Main team perspective page showing:
 * - Member list (left sidebar)
 * - Team overview OR Member detail (main content)
 *
 * Features (MVP):
 * - Team overview with 4 KPI cards + workload chart + top 5 performers
 * - Member list with basic search
 * - Member detail with 3 tabs (overview, projects, tasks)
 *
 * @see docs/人员视角页面实施方案.md
 */

import { Suspense } from 'react'
import TeamPageClient from './components/team-page-client'

export const metadata = {
  title: '团队视角 - 项目管理系统',
  description: '查看团队成员工作负载、效率统计和协作关系',
}

export default function TeamPage() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">团队视角</h1>
          <p className="text-muted-foreground mt-1">
            查看团队成员的工作负载和效率统计
          </p>
        </div>
      </div>

      <Suspense fallback={<TeamPageSkeleton />}>
        <TeamPageClient />
      </Suspense>
    </div>
  )
}

// Loading skeleton
function TeamPageSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
      {/* Member list skeleton */}
      <div className="space-y-4">
        <div className="h-10 bg-slate-800 rounded animate-pulse" />
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-20 bg-slate-800 rounded animate-pulse" />
        ))}
      </div>

      {/* Main content skeleton */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-slate-800 rounded animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-slate-800 rounded animate-pulse" />
      </div>
    </div>
  )
}
