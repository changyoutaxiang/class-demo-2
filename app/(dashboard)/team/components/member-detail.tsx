'use client'

/**
 * Member Detail Component - MVP Version
 *
 * Displays detailed information for a selected member:
 * - Member info card
 * - 3 tabs: Overview, Projects, Tasks
 */

import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTeamStore } from '@/lib/stores/team-store'
import { useMemberStats } from '@/hooks/team/useMemberStats'

export default function MemberDetail() {
  const { selectedMemberId, setSelectedMember, activeTab, setActiveTab } = useTeamStore()
  const { data, isLoading } = useMemberStats(selectedMemberId)

  if (isLoading) {
    return <MemberDetailSkeleton />
  }

  if (!data?.data) {
    return <div className="text-center text-muted-foreground py-8">加载失败</div>
  }

  const { member, overview } = data.data

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setSelectedMember(null)}
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        返回团队概览
      </Button>

      {/* Member info card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={member.avatar || undefined} alt={member.name} />
              <AvatarFallback className="text-2xl">{member.name[0]}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <h2 className="text-2xl font-bold">{member.name}</h2>
              <p className="text-muted-foreground">{member.email}</p>
              <div className="flex items-center gap-2 mt-2">
                <Badge>{member.department || '未分配部门'}</Badge>
                <Badge variant="outline">{member.position || '未分配岗位'}</Badge>
                <Badge variant="secondary">{member.role}</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)}>
        <TabsList>
          <TabsTrigger value="overview">概览</TabsTrigger>
          <TabsTrigger value="projects">项目</TabsTrigger>
          <TabsTrigger value="tasks">任务</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <OverviewTab overview={overview} />
        </TabsContent>

        <TabsContent value="projects" className="space-y-4">
          <ProjectsTab memberId={member.id} />
        </TabsContent>

        <TabsContent value="tasks" className="space-y-4">
          <TasksTab memberId={member.id} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function OverviewTab({ overview }: any) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <StatCard title="参与项目" value={overview.projectCount} subtitle={`${overview.activeProjects} 个活跃`} />
      <StatCard title="总任务数" value={overview.totalTasks} subtitle={`${overview.completedTasks} 个已完成`} />
      <StatCard title="完成率" value={`${overview.completionRate}%`} subtitle={`${overview.activeTasks} 个进行中`} />
      <StatCard title="本周工时" value={`${overview.weekHours}h`} subtitle={`本月 ${overview.monthHours}h`} />
      <StatCard title="逾期任务" value={overview.overdueTasks} subtitle="需要关注" />
      <StatCard title="负载状态" value={overview.workloadLevel === 'heavy' ? '重' : overview.workloadLevel === 'medium' ? '中' : '轻'} subtitle={`${overview.blockedTasks} 个阻塞任务`} />
    </div>
  )
}

function ProjectsTab({ memberId }: { memberId: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>参与的项目</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">项目列表功能开发中...</p>
      </CardContent>
    </Card>
  )
}

function TasksTab({ memberId }: { memberId: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>分配的任务</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">任务列表功能开发中...</p>
      </CardContent>
    </Card>
  )
}

function StatCard({ title, value, subtitle }: any) {
  return (
    <Card>
      <CardContent className="p-6">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="text-3xl font-bold mt-2">{value}</p>
        <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
      </CardContent>
    </Card>
  )
}

function MemberDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-32 bg-slate-800 rounded animate-pulse" />
      <div className="h-32 bg-slate-800 rounded animate-pulse" />
      <div className="h-96 bg-slate-800 rounded animate-pulse" />
    </div>
  )
}
