"use client"

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  BarChart3,
  Download,
  Calendar,
  Filter,
  RefreshCw
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type {
  StatsOverview,
  ResourceWorkload,
  RiskProject,
  ProjectDetail,
  ProjectGroup
} from '@/types/stats'

/**
 * 统计视图页面
 * 提供项目组级别的宏观分析和运营洞察
 */
export default function StatsPage() {
  // 状态管理
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [overviewData, setOverviewData] = useState<StatsOverview | null>(null)
  const [resourceData, setResourceData] = useState<ResourceWorkload[]>([])
  const [riskData, setRiskData] = useState<RiskProject[]>([])
  const [projectData, setProjectData] = useState<ProjectDetail[]>([])
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([])

  // 筛选状态
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [timeRange, setTimeRange] = useState('30d')
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])

  // 加载项目组数据
  useEffect(() => {
    loadProjectGroups()
  }, [])

  // 加载统计数据
  useEffect(() => {
    if (projectGroups.length > 0) {
      loadStats()
    }
  }, [selectedCategories, timeRange, selectedStatuses, projectGroups.length])

  const loadProjectGroups = async () => {
    try {
      const response = await fetch('/api/project-groups')
      if (!response.ok) throw new Error('Failed to fetch project groups')
      const data = await response.json()
      setProjectGroups(data.data || [])
    } catch (err) {
      console.error('Failed to load project groups:', err)
      // 使用默认项目组作为后备
      setProjectGroups([])
    }
  }

  const loadStats = async () => {
    try {
      setLoading(true)
      setError(null)

      // 构建查询参数
      const params = new URLSearchParams()
      selectedCategories.forEach(c => params.append('category', c))
      selectedStatuses.forEach(s => params.append('status', s))

      // 根据时间范围计算日期
      const toDate = new Date().toISOString().split('T')[0]
      const fromDate = new Date()
      if (timeRange === '7d') {
        fromDate.setDate(fromDate.getDate() - 7)
      } else if (timeRange === '30d') {
        fromDate.setDate(fromDate.getDate() - 30)
      } else if (timeRange === '90d') {
        fromDate.setDate(fromDate.getDate() - 90)
      }
      params.append('from', fromDate.toISOString().split('T')[0])
      params.append('to', toDate)

      // 并行加载所有数据
      const [overviewRes, resourceRes, riskRes, projectRes] = await Promise.all([
        fetch(`/api/stats/overview?${params}`),
        fetch('/api/stats/resources'),
        fetch(`/api/stats/risks?${params}`),
        fetch(`/api/stats/projects?${params}&limit=20`)
      ])

      // 检查响应状态
      if (!overviewRes.ok || !resourceRes.ok || !riskRes.ok || !projectRes.ok) {
        throw new Error('API 请求失败')
      }

      const [overview, resources, risks, projects] = await Promise.all([
        overviewRes.json(),
        resourceRes.json(),
        riskRes.json(),
        projectRes.json()
      ])

      // 调试日志
      console.log('=== Client Debug ===')
      console.log('Overview response:', overview)
      console.log('Resources response:', resources)
      console.log('Risks response:', risks)
      console.log('Projects response:', projects)

      // 数据验证和默认值处理
      console.log('Overview data type:', typeof overview.data)
      console.log('Resources data type:', typeof resources.data, 'isArray:', Array.isArray(resources.data))
      console.log('Risks data type:', typeof risks.data, 'isArray:', Array.isArray(risks.data))
      console.log('Projects data type:', typeof projects.data, 'isArray:', Array.isArray(projects.data))

      setOverviewData(overview.data || null)
      setResourceData(Array.isArray(resources.data) ? resources.data : [])
      setRiskData(Array.isArray(risks.data) ? risks.data : [])
      setProjectData(Array.isArray(projects.data) ? projects.data : [])

    } catch (err) {
      console.error('Failed to load stats:', err)
      setError('加载统计数据失败,请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  // KPI指标卡片组件
  const KPICard = ({ title, value, change, trend, icon: Icon, color }: any) => (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className={cn("h-4 w-4", color)} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {change !== undefined && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
            {trend === 'up' ? (
              <TrendingUp className="h-3 w-3 text-green-500" />
            ) : trend === 'down' ? (
              <TrendingDown className="h-3 w-3 text-red-500" />
            ) : null}
            <span>{change}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">统计视图</h1>
          <p className="text-muted-foreground mt-1">
            项目组级别的宏观分析和运营洞察
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Calendar className="h-4 w-4 mr-2" />
            导出报告
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            导出数据
          </Button>
        </div>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="bg-destructive/10 text-destructive px-4 py-3 rounded-lg flex items-center justify-between">
          <p className="text-sm">{error}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={loadStats}
            className="ml-4"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            重试
          </Button>
        </div>
      )}

      {/* 筛选器 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="h-4 w-4" />
            筛选条件
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            {/* 项目组筛选 */}
            <div className="flex-1 min-w-[200px]">
              <label className="text-sm text-muted-foreground mb-2 block">项目组</label>
              <Select
                value={selectedCategories[0] || 'all'}
                onValueChange={(value) => setSelectedCategories(value === 'all' ? [] : [value])}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择项目组" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部项目组</SelectItem>
                  {projectGroups.map(group => (
                    <SelectItem key={group.id} value={group.id}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 时间范围 */}
            <div className="flex-1 min-w-[200px]">
              <label className="text-sm text-muted-foreground mb-2 block">时间范围</label>
              <Select value={timeRange} onValueChange={setTimeRange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">最近7天</SelectItem>
                  <SelectItem value="30d">最近30天</SelectItem>
                  <SelectItem value="90d">最近90天</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 项目状态 */}
            <div className="flex-1 min-w-[200px]">
              <label className="text-sm text-muted-foreground mb-2 block">项目状态</label>
              <Select
                value={selectedStatuses[0] || 'all'}
                onValueChange={(value) => setSelectedStatuses(value === 'all' ? [] : [value])}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部状态</SelectItem>
                  <SelectItem value="planning">规划中</SelectItem>
                  <SelectItem value="in_progress">进行中</SelectItem>
                  <SelectItem value="completed">已完成</SelectItem>
                  <SelectItem value="archived">已归档</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI 汇总板 */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-[120px]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <KPICard
            title="项目总数"
            value={overviewData?.total_projects || 0}
            icon={BarChart3}
            color="text-blue-500"
          />
          <KPICard
            title="活跃项目"
            value={overviewData?.active_projects || 0}
            change={`${overviewData?.active_projects || 0} 进行中`}
            trend="up"
            icon={CheckCircle2}
            color="text-green-500"
          />
          <KPICard
            title="平均进度"
            value={`${overviewData?.avg_progress || 0}%`}
            icon={TrendingUp}
            color="text-purple-500"
          />
          <KPICard
            title="高风险项目"
            value={overviewData?.high_risk_projects || 0}
            icon={AlertTriangle}
            color="text-red-500"
          />
          <KPICard
            title="任务完成率"
            value={`${overviewData?.task_completion_rate || 0}%`}
            icon={CheckCircle2}
            color="text-green-500"
          />
          <KPICard
            title="阻塞任务"
            value={overviewData?.blocked_tasks || 0}
            icon={AlertTriangle}
            color="text-orange-500"
          />
          <KPICard
            title="预计工时"
            value={`${overviewData?.total_estimated_hours || 0}h`}
            icon={Clock}
            color="text-blue-500"
          />
          <KPICard
            title="实际工时"
            value={`${overviewData?.total_actual_hours || 0}h`}
            icon={Clock}
            color="text-purple-500"
          />
        </div>
      )}

      {/* 详细视图 Tabs */}
      <Tabs defaultValue="progress" className="space-y-4">
        <TabsList>
          <TabsTrigger value="progress">进度健康</TabsTrigger>
          <TabsTrigger value="resources">资源视角</TabsTrigger>
          <TabsTrigger value="risks">风险追踪</TabsTrigger>
          <TabsTrigger value="projects">项目明细</TabsTrigger>
        </TabsList>

        {/* 进度健康视图 */}
        <TabsContent value="progress" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>项目状态分布</CardTitle>
              <CardDescription>按状态统计项目数量</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-[300px]" />
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-4 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-500">
                        {overviewData?.planning_projects || 0}
                      </div>
                      <div className="text-sm text-muted-foreground">规划中</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-500">
                        {overviewData?.active_projects || 0}
                      </div>
                      <div className="text-sm text-muted-foreground">进行中</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-purple-500">
                        {overviewData?.completed_projects || 0}
                      </div>
                      <div className="text-sm text-muted-foreground">已完成</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-500">
                        {overviewData?.archived_projects || 0}
                      </div>
                      <div className="text-sm text-muted-foreground">已归档</div>
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground text-center mt-4">
                    逾期项目: {overviewData?.overdue_projects || 0}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 资源视角视图 */}
        <TabsContent value="resources" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                成员工作负载
              </CardTitle>
              <CardDescription>按负责人统计任务分布</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-[300px]" />
              ) : resourceData.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  暂无数据
                </div>
              ) : (
                <div className="space-y-4">
                  {resourceData.slice(0, 10).map((resource, index) => (
                    <div key={index} className="flex items-center gap-4">
                      <div className="w-32 text-sm font-medium truncate">
                        {resource.owner}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                          <span>{resource.active_tasks} 活跃</span>
                          <span>·</span>
                          <span>{resource.total_tasks} 总计</span>
                        </div>
                        <div className="h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              resource.workload_level === 'overload' && "bg-red-500",
                              resource.workload_level === 'high' && "bg-orange-500",
                              resource.workload_level === 'medium' && "bg-yellow-500",
                              resource.workload_level === 'low' && "bg-green-500"
                            )}
                            style={{
                              width: `${Math.min((resource.active_tasks / 15) * 100, 100)}%`
                            }}
                          />
                        </div>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {resource.estimated_hours || 0}h
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 风险追踪视图 */}
        <TabsContent value="risks" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                高风险项目
              </CardTitle>
              <CardDescription>需要重点关注的项目</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-[300px]" />
              ) : riskData.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  🎉 暂无高风险项目
                </div>
              ) : (
                <div className="space-y-4">
                  {riskData.slice(0, 10).map((risk, index) => (
                    <div key={risk.id} className="flex items-center gap-4 p-3 border rounded-lg">
                      <div
                        className={cn(
                          "w-2 h-2 rounded-full",
                          risk.risk_level === 'critical' && "bg-red-500",
                          risk.risk_level === 'high' && "bg-orange-500",
                          risk.risk_level === 'medium' && "bg-yellow-500",
                          risk.risk_level === 'low' && "bg-green-500"
                        )}
                      />
                      <div className="flex-1">
                        <div className="font-medium">{risk.name}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {risk.project_group_name} · {risk.priority} 优先级 ·
                          进度 {risk.progress}%
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium">风险分: {risk.risk_score}</div>
                        <div className="text-xs text-muted-foreground">
                          {risk.blocked_tasks > 0 && `${risk.blocked_tasks} 阻塞`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 项目明细视图 */}
        <TabsContent value="projects" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>项目明细列表</CardTitle>
              <CardDescription>支持排序和跳转</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-[300px]" />
              ) : projectData.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  暂无项目数据
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-3 text-sm font-medium">项目名称</th>
                        <th className="text-left p-3 text-sm font-medium">项目组</th>
                        <th className="text-left p-3 text-sm font-medium">状态</th>
                        <th className="text-left p-3 text-sm font-medium">进度</th>
                        <th className="text-left p-3 text-sm font-medium">任务</th>
                        <th className="text-left p-3 text-sm font-medium">风险</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projectData.map((project) => (
                        <tr key={project.id} className="border-b hover:bg-muted/50">
                          <td className="p-3">
                            <a
                              href={`/projects/${project.id}`}
                              className="text-blue-500 hover:underline"
                            >
                              {project.name}
                            </a>
                          </td>
                          <td className="p-3 text-sm text-muted-foreground">
                            {project.project_groups?.name || '-'}
                          </td>
                          <td className="p-3">
                            <span className={cn(
                              "text-xs px-2 py-1 rounded-full",
                              project.status === 'in_progress' && "bg-green-500/10 text-green-500",
                              project.status === 'planning' && "bg-blue-500/10 text-blue-500",
                              project.status === 'completed' && "bg-purple-500/10 text-purple-500",
                              project.status === 'archived' && "bg-gray-500/10 text-gray-500"
                            )}>
                              {project.status}
                            </span>
                          </td>
                          <td className="p-3 text-sm">
                            {project.progress_percentage}%
                          </td>
                          <td className="p-3 text-sm">
                            {project.task_stats?.completed_tasks || 0}/
                            {project.task_stats?.total_tasks || 0}
                          </td>
                          <td className="p-3">
                            <span className={cn(
                              "text-xs px-2 py-1 rounded-full",
                              project.risk_info?.risk_level === 'critical' && "bg-red-500/10 text-red-500",
                              project.risk_info?.risk_level === 'high' && "bg-orange-500/10 text-orange-500",
                              project.risk_info?.risk_level === 'medium' && "bg-yellow-500/10 text-yellow-500",
                              project.risk_info?.risk_level === 'low' && "bg-green-500/10 text-green-500"
                            )}>
                              {project.risk_info?.risk_level || 'low'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
