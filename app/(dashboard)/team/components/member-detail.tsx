'use client'

/**
 * Member Detail Component - MVP Version
 *
 * Displays detailed information for a selected member:
 * - Member info card
 * - 3 tabs: Overview, Projects, Tasks
 */

import { ArrowLeft, FolderOpen, CheckCircle2, Clock, AlertCircle, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTeamStore } from '@/lib/stores/team-store'
import { useMemberStats } from '@/hooks/team/useMemberStats'
import { useMemberProjects } from '@/hooks/team/useMemberProjects'
import { useMemberTasks } from '@/hooks/team/useMemberTasks'
import Link from 'next/link'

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
          <div>
            <h2 className="text-2xl font-bold">{member.name}</h2>
            <p className="text-muted-foreground mt-1">{member.email}</p>
            <div className="flex items-center gap-2 mt-3">
              <Badge>{member.department || '未分配部门'}</Badge>
              <Badge variant="outline">{member.position || '未分配岗位'}</Badge>
              <Badge variant="secondary">{member.role}</Badge>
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
  const { data, isLoading } = useMemberProjects(memberId)

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-slate-800 rounded animate-pulse" />
        ))}
      </div>
    )
  }

  const projects = data?.data || []

  if (projects.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <FolderOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">暂无参与的项目</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {projects.map((project: any) => (
        <Link key={project.id} href={`/projects/${project.id}`} prefetch={false}>
          <Card className="transition-colors hover:bg-slate-800 cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{project.name}</h3>
                    <Badge variant={project.status === 'in_progress' ? 'default' : 'secondary'}>
                      {project.status === 'in_progress' ? '进行中' :
                       project.status === 'completed' ? '已完成' :
                       project.status === 'planning' ? '规划中' : '其他'}
                    </Badge>
                    {project.priority && (
                      <Badge variant={project.priority === 'urgent' ? 'destructive' : 'outline'}>
                        {project.priority === 'urgent' ? '紧急' :
                         project.priority === 'high' ? '高' :
                         project.priority === 'medium' ? '中' : '低'}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                    {project.memberRole && (
                      <span className="flex items-center gap-1">
                        角色: {project.memberRole}
                      </span>
                    )}
                    {project.progress_percentage !== null && (
                      <span className="flex items-center gap-1">
                        进度: {project.progress_percentage}%
                      </span>
                    )}
                    {project.estimated_end_date && (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(project.estimated_end_date).toLocaleDateString('zh-CN')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
      <p className="text-sm text-muted-foreground text-center pt-2">
        共 {projects.length} 个项目
      </p>
    </div>
  )
}

function TasksTab({ memberId }: { memberId: string }) {
  const { data, isLoading } = useMemberTasks(memberId)

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 bg-slate-800 rounded animate-pulse" />
        ))}
      </div>
    )
  }

  const tasks = data?.data || []
  const byStatus = data?.byStatus || {}

  if (tasks.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <CheckCircle2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">暂无分配的任务</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Status summary */}
      <div className="grid grid-cols-4 gap-3">
        <Card className="bg-blue-500/10 border-blue-500/20">
          <CardContent className="p-3 text-center">
            <p className="text-sm text-muted-foreground">待办</p>
            <p className="text-2xl font-bold text-blue-500">{byStatus.todo || 0}</p>
          </CardContent>
        </Card>
        <Card className="bg-yellow-500/10 border-yellow-500/20">
          <CardContent className="p-3 text-center">
            <p className="text-sm text-muted-foreground">进行中</p>
            <p className="text-2xl font-bold text-yellow-500">{byStatus.in_progress || 0}</p>
          </CardContent>
        </Card>
        <Card className="bg-green-500/10 border-green-500/20">
          <CardContent className="p-3 text-center">
            <p className="text-sm text-muted-foreground">已完成</p>
            <p className="text-2xl font-bold text-green-500">{byStatus.done || 0}</p>
          </CardContent>
        </Card>
        <Card className="bg-red-500/10 border-red-500/20">
          <CardContent className="p-3 text-center">
            <p className="text-sm text-muted-foreground">阻塞</p>
            <p className="text-2xl font-bold text-red-500">{byStatus.blocked || 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Task list */}
      <div className="space-y-2">
        {tasks.map((task: any) => (
          <Card key={task.id} className="transition-colors hover:bg-slate-800">
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{task.name}</h3>
                    <Badge variant={
                      task.status === 'done' ? 'default' :
                      task.status === 'in_progress' ? 'secondary' :
                      task.status === 'blocked' ? 'destructive' : 'outline'
                    }>
                      {task.status === 'done' ? '已完成' :
                       task.status === 'in_progress' ? '进行中' :
                       task.status === 'todo' ? '待办' :
                       task.status === 'blocked' ? '阻塞' : task.status}
                    </Badge>
                    {task.priority && task.priority !== 'medium' && (
                      <Badge variant={task.priority === 'urgent' ? 'destructive' : 'outline'} className="text-xs">
                        {task.priority === 'urgent' ? '紧急' :
                         task.priority === 'high' ? '高' : '低'}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                    {task.projects?.name && (
                      <span className="flex items-center gap-1">
                        <FolderOpen className="h-3 w-3" />
                        {task.projects.name}
                      </span>
                    )}
                    {task.due_date && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(task.due_date).toLocaleDateString('zh-CN')}
                      </span>
                    )}
                    {task.estimated_hours && (
                      <span className="flex items-center gap-1">
                        预估 {task.estimated_hours}h
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-sm text-muted-foreground text-center pt-2">
        共 {tasks.length} 个任务
      </p>
    </div>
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
