"use client"

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Download, Calendar, RefreshCw, Filter, AlertTriangle } from 'lucide-react'
import type {
  StatsOverview,
  RiskProject,
  ProjectDetail,
  ProjectGroup,
  ResourceWorkload
} from '@/types/stats'
import { useProjectGroupStats, useProjectGroupComparison } from '@/hooks/useProjectGroupStats'
import { exportProjectGroupStatsToCSV, exportPriorityListToCSV } from '@/lib/utils/export-csv'
import {
  ExecutionOverview,
  GroupHealthCard,
  GroupProjectTable,
  PriorityActionList,
  GroupComparisonChart,
  ResourceWorkloadCard
} from './components'

/**
 * 统计视图页面 (升级版)
 *
 * 以项目组为驱动的运营驾驶舱,提供:
 * 1. 执行概览 - 全局KPI
 * 2. 项目组全景 - 健康卡片 + 详情表格
 * 3. 深度洞察 - 资源/风险/进度 Tab (待实现)
 */
export default function StatsPage() {
  // 状态管理
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [overviewData, setOverviewData] = useState<StatsOverview | null>(null)
  const [riskData, setRiskData] = useState<RiskProject[]>([])
  const [projectData, setProjectData] = useState<ProjectDetail[]>([])
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([])
  const [resourceWorkloads, setResourceWorkloads] = useState<ResourceWorkload[]>([])

  // 筛选状态
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all')
  const [timeRange, setTimeRange] = useState('30d')
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])

  // 使用聚合Hook计算项目组统计数据
  const groupStats = useProjectGroupStats(
    projectGroups,
    projectData,
    riskData
  )

  // 生成项目组对比数据
  const groupComparisons = useProjectGroupComparison(groupStats)

  // 获取当前选中的项目组数据
  const selectedGroup = selectedGroupId === 'all'
    ? null
    : groupStats.find(g => g.group_id === selectedGroupId) || null

  // ✅ 加载项目组数据
  const loadProjectGroups = useCallback(async () => {
    try {
      const response = await fetch('/api/project-groups')
      if (!response.ok) throw new Error('Failed to fetch project groups')
      const data = await response.json()
      const groups = data.data?.groups || data.data || []
      setProjectGroups(Array.isArray(groups) ? groups : [])
    } catch (err) {
      console.error('Failed to load project groups:', err)
      setProjectGroups([])
    }
  }, [])

  // ✅ 加载统计数据
  const loadStats = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      // 构建查询参数
      const params = new URLSearchParams()
      if (selectedGroupId !== 'all') {
        params.append('category', selectedGroupId)
      }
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
      const [overviewRes, riskRes, projectRes, resourceRes] = await Promise.all([
        fetch(`/api/stats/overview?${params}`),
        fetch(`/api/stats/risks?${params}`),
        fetch(`/api/stats/projects?${params}`),
        fetch('/api/stats/resources')
      ])

      if (!overviewRes.ok || !riskRes.ok || !projectRes.ok) {
        throw new Error('API 请求失败')
      }

      const [overview, risks, projects, resources] = await Promise.all([
        overviewRes.json(),
        riskRes.json(),
        projectRes.json(),
        resourceRes.json()
      ])

      setOverviewData(overview.data || null)
      setRiskData(Array.isArray(risks.data) ? risks.data : [])
      setProjectData(Array.isArray(projects.data) ? projects.data : [])
      setResourceWorkloads(Array.isArray(resources.data) ? resources.data : [])

    } catch (err) {
      console.error('Failed to load stats:', err)
      setError('加载统计数据失败,请稍后重试')
    } finally {
      setLoading(false)
    }
  }, [selectedGroupId, selectedStatuses, timeRange])

  // 加载项目组数据
  useEffect(() => {
    loadProjectGroups()
  }, [loadProjectGroups])

  // 加载统计数据
  useEffect(() => {
    if (projectGroups.length > 0) {
      loadStats()
    }
  }, [selectedGroupId, timeRange, selectedStatuses, projectGroups.length, loadStats])

  // 筛选条件描述
  const filterDescription = [
    selectedGroupId === 'all' ? '全部项目组' : projectGroups.find(g => g.id === selectedGroupId)?.name,
    `最近${timeRange === '7d' ? '7天' : timeRange === '30d' ? '30天' : '90天'}`
  ].filter(Boolean).join(' · ')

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
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportPriorityListToCSV(groupStats)}
            disabled={loading || groupStats.length === 0}
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            导出优先列表
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportProjectGroupStatsToCSV(groupStats)}
            disabled={loading || groupStats.length === 0}
          >
            <Download className="h-4 w-4 mr-2" />
            导出统计数据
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
              <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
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

      {/* 1. 执行概览 */}
      <ExecutionOverview
        data={overviewData}
        filterDescription={filterDescription}
        loading={loading}
      />

      {/* 2. 优先处理列表 */}
      <PriorityActionList
        groupStats={groupStats}
        loading={loading}
        maxItems={5}
      />

      {/* 3. 项目组全景 */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">项目组健康度</h2>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-64 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : groupStats.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              暂无项目组数据
            </CardContent>
          </Card>
        ) : (
          <>
            {/* 项目组健康卡片网格 */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {groupStats.map(group => (
                <GroupHealthCard
                  key={group.group_id}
                  group={group}
                  selected={selectedGroupId === group.group_id}
                  onClick={setSelectedGroupId}
                />
              ))}
            </div>

            {/* 选中项目组的详情表格 */}
            {selectedGroup && (
              <Card>
                <CardHeader>
                  <CardTitle>
                    {selectedGroup.group_name} - 项目详情
                  </CardTitle>
                  <CardDescription>
                    共 {selectedGroup.project_count} 个项目,
                    平均进度 {selectedGroup.avg_progress}%
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <GroupProjectTable
                    projects={selectedGroup.projects}
                    loading={loading}
                  />
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      {/* 4. 深度洞察 */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">深度洞察</h2>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* 项目组对比分析 */}
          <GroupComparisonChart
            comparisons={groupComparisons}
            loading={loading}
          />

          {/* 负责人负载概览 */}
          <ResourceWorkloadCard
            workloads={resourceWorkloads}
            loading={loading}
          />
        </div>
      </div>
    </div>
  )
}
