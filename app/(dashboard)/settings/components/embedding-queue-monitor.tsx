'use client'

/**
 * S1.4 向量队列监控仪表盘
 *
 * 功能:
 * - 实时展示队列状态 (待处理/处理中/已完成/失败)
 * - 分实体类型统计 (笔记本/项目/任务)
 * - 失败任务详情和重试功能
 * - 覆盖率计算和趋势分析
 */

import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  Activity,
  AlertCircle,
  BookOpen,
  CheckCircle,
  Clock,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
  TrendingUp,
  XCircle,
  Zap
} from 'lucide-react'

// 临时类型定义（等待数据库 schema 更新后使用正式的 Database 类型）
interface EmbeddingJob {
  id: string
  entity_type: 'notebook' | 'project' | 'task'
  entity_id: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  error_message?: string
  created_at: string
  updated_at: string
  retry_count?: number
}

interface QueueStats {
  total: number
  pending: number
  processing: number
  completed: number
  failed: number
}

interface EntityStats {
  notebooks: QueueStats
  projects: QueueStats
  tasks: QueueStats
}

interface CoverageData {
  entity_type: string
  total_entities: number
  entities_with_embeddings: number
  coverage_percentage: number
}

// ✅ 实体类型映射常量（提取到组件外，避免每次渲染重新创建）
const ENTITY_TYPE_MAP: Record<string, keyof EntityStats> = {
  'notebook': 'notebooks',
  'project': 'projects',
  'task': 'tasks'
} as const

export function EmbeddingQueueMonitor() {
  // supabase 客户端已在顶层导入

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [stats, setStats] = useState<EntityStats>({
    notebooks: { total: 0, pending: 0, processing: 0, completed: 0, failed: 0 },
    projects: { total: 0, pending: 0, processing: 0, completed: 0, failed: 0 },
    tasks: { total: 0, pending: 0, processing: 0, completed: 0, failed: 0 }
  })
  const [failedJobs, setFailedJobs] = useState<EmbeddingJob[]>([])
  const [coverageData, setCoverageData] = useState<CoverageData[]>([])
  const [retryingJobs, setRetryingJobs] = useState<Set<string>>(new Set())

  // ✅ 使用 useCallback 稳定 loadData 引用
  const loadData = useCallback(async () => {
    try {
      setLoading(true)

      // 1. 加载任务统计
      // @ts-expect-error - embedding_jobs 表待数据库迁移完成后添加到类型定义
      const { data: jobs, error: jobsError } = await supabase
        .from('embedding_jobs')
        .select('entity_type, status')

      if (jobsError) throw jobsError

      // 2. 按实体类型和状态分组统计
      const newStats: EntityStats = {
        notebooks: { total: 0, pending: 0, processing: 0, completed: 0, failed: 0 },
        projects: { total: 0, pending: 0, processing: 0, completed: 0, failed: 0 },
        tasks: { total: 0, pending: 0, processing: 0, completed: 0, failed: 0 }
      }

      jobs?.forEach((job) => {
        const entityKey = ENTITY_TYPE_MAP[job.entity_type]

        // ✅ 显式验证实体类型
        if (!entityKey) {
          console.warn(`未知的实体类型: ${job.entity_type}，任务状态: ${job.status}`)
          return
        }

        newStats[entityKey].total++
        if (job.status === 'pending') newStats[entityKey].pending++
        else if (job.status === 'processing') newStats[entityKey].processing++
        else if (job.status === 'completed') newStats[entityKey].completed++
        else if (job.status === 'failed') newStats[entityKey].failed++
      })

      setStats(newStats)

      // 3. 加载失败任务
      // @ts-expect-error - embedding_jobs 表待数据库迁移完成后添加到类型定义
      const { data: failed, error: failedError } = await supabase
        .from('embedding_jobs')
        .select('*')
        .eq('status', 'failed')
        .order('updated_at', { ascending: false })
        .limit(20)

      if (failedError) throw failedError
      setFailedJobs(failed || [])

      // 4. 加载覆盖率数据
      const { data: coverage, error: coverageError } = await supabase
        .rpc('get_embedding_coverage')

      if (coverageError) throw coverageError
      setCoverageData(coverage || [])

    } catch (error) {
      console.error('加载队列数据失败:', error)
      toast.error('加载队列数据失败')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, []) // ✅ 移除 supabase 和 ENTITY_TYPE_MAP 依赖（都是稳定的引用）

  // 手动刷新
  const handleRefresh = async () => {
    setRefreshing(true)
    await loadData()
    toast.success('数据已刷新')
  }

  // 重试失败任务
  const handleRetry = async (jobId: string) => {
    try {
      setRetryingJobs(prev => new Set(prev).add(jobId))

      const { error } = await supabase
        .from('embedding_jobs')
        .update({
          status: 'pending',
          retry_count: 0,
          error_message: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', jobId)

      if (error) throw error

      toast.success('任务已重新加入队列')
      await loadData()
    } catch (error) {
      console.error('重试任务失败:', error)
      toast.error('重试任务失败')
    } finally {
      setRetryingJobs(prev => {
        const next = new Set(prev)
        next.delete(jobId)
        return next
      })
    }
  }

  // 批量重试所有失败任务
  const handleRetryAll = async () => {
    try {
      setRefreshing(true)

      const { error } = await supabase
        .from('embedding_jobs')
        .update({
          status: 'pending',
          retry_count: 0,
          error_message: null,
          updated_at: new Date().toISOString()
        })
        .eq('status', 'failed')

      if (error) throw error

      toast.success('所有失败任务已重新加入队列')
      await loadData()
    } catch (error) {
      console.error('批量重试失败:', error)
      toast.error('批量重试失败')
    } finally {
      setRefreshing(false)
    }
  }

  // ✅ 初始加载 (添加 loadData 依赖)
  useEffect(() => {
    loadData()

    // 设置自动刷新 (30秒)
    const interval = setInterval(loadData, 30000)
    return () => clearInterval(interval)
  }, [loadData])

  // 计算总统计
  const totalStats = {
    total: stats.notebooks.total + stats.projects.total + stats.tasks.total,
    pending: stats.notebooks.pending + stats.projects.pending + stats.tasks.pending,
    processing: stats.notebooks.processing + stats.projects.processing + stats.tasks.processing,
    completed: stats.notebooks.completed + stats.projects.completed + stats.tasks.completed,
    failed: stats.notebooks.failed + stats.projects.failed + stats.tasks.failed
  }

  // 计算平均覆盖率
  const avgCoverage = coverageData.length > 0
    ? (coverageData.reduce((sum, item) => sum + item.coverage_percentage, 0) / coverageData.length)
    : 0

  if (loading) {
    return (
      <Card className="bg-gray-800 border-gray-700">
        <CardContent className="p-6">
          <div className="flex items-center justify-center gap-2 text-gray-400">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>加载队列数据...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader className="p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-white text-lg sm:text-xl flex items-center gap-2">
              <Activity className="h-5 w-5" />
              向量队列监控
            </CardTitle>
            <CardDescription className="text-gray-400 text-sm mt-1">
              实时监控向量生成任务执行状态
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="bg-gray-700 text-white hover:bg-gray-600"
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
            刷新
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6 space-y-6">
        {/* 总览卡片 */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {/* 总任务数 */}
          <div className="bg-gray-700/50 rounded-lg p-3">
            <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
              <FileText className="h-3.5 w-3.5" />
              总任务
            </div>
            <div className="text-2xl font-bold text-white">{totalStats.total}</div>
          </div>

          {/* 待处理 */}
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
            <div className="flex items-center gap-2 text-blue-400 text-xs mb-1">
              <Clock className="h-3.5 w-3.5" />
              待处理
            </div>
            <div className="text-2xl font-bold text-blue-400">{totalStats.pending}</div>
          </div>

          {/* 处理中 */}
          <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
            <div className="flex items-center gap-2 text-yellow-400 text-xs mb-1">
              <Zap className="h-3.5 w-3.5" />
              处理中
            </div>
            <div className="text-2xl font-bold text-yellow-400">{totalStats.processing}</div>
          </div>

          {/* 已完成 */}
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
            <div className="flex items-center gap-2 text-green-400 text-xs mb-1">
              <CheckCircle className="h-3.5 w-3.5" />
              已完成
            </div>
            <div className="text-2xl font-bold text-green-400">{totalStats.completed}</div>
          </div>

          {/* 失败 */}
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
            <div className="flex items-center gap-2 text-red-400 text-xs mb-1">
              <XCircle className="h-3.5 w-3.5" />
              失败
            </div>
            <div className="text-2xl font-bold text-red-400">{totalStats.failed}</div>
          </div>
        </div>

        {/* 覆盖率统计 */}
        <div className="bg-gray-700/30 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              向量覆盖率
            </h3>
            <Badge variant={avgCoverage >= 80 ? 'default' : 'secondary'} className="font-mono">
              {avgCoverage.toFixed(1)}%
            </Badge>
          </div>
          <Progress value={avgCoverage} className="h-2 mb-3" />
          <div className="grid grid-cols-3 gap-3 text-sm">
            {coverageData.map((item) => (
              <div key={item.entity_type} className="bg-gray-700/50 rounded p-2">
                <div className="flex items-center gap-1.5 text-gray-400 text-xs mb-1">
                  {item.entity_type === 'notebook' && <BookOpen className="h-3.5 w-3.5" />}
                  {item.entity_type === 'project' && <FolderOpen className="h-3.5 w-3.5" />}
                  {item.entity_type === 'task' && <FileText className="h-3.5 w-3.5" />}
                  {item.entity_type === 'notebook' ? '笔记本' : item.entity_type === 'project' ? '项目' : '任务'}
                </div>
                <div className="text-white font-medium">
                  {item.coverage_percentage.toFixed(1)}%
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {item.entities_with_embeddings} / {item.total_entities}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 分实体类型统计 */}
        <Tabs defaultValue="notebooks" className="w-full">
          <TabsList className="bg-gray-700">
            <TabsTrigger value="notebooks" className="data-[state=active]:bg-gray-600">
              <BookOpen className="h-4 w-4 mr-1.5" />
              笔记本 ({stats.notebooks.total})
            </TabsTrigger>
            <TabsTrigger value="projects" className="data-[state=active]:bg-gray-600">
              <FolderOpen className="h-4 w-4 mr-1.5" />
              项目 ({stats.projects.total})
            </TabsTrigger>
            <TabsTrigger value="tasks" className="data-[state=active]:bg-gray-600">
              <FileText className="h-4 w-4 mr-1.5" />
              任务 ({stats.tasks.total})
            </TabsTrigger>
          </TabsList>

          {(['notebooks', 'projects', 'tasks'] as const).map((entityType) => (
            <TabsContent key={entityType} value={entityType} className="mt-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard
                  label="待处理"
                  value={stats[entityType].pending}
                  color="blue"
                  icon={Clock}
                />
                <StatCard
                  label="处理中"
                  value={stats[entityType].processing}
                  color="yellow"
                  icon={Zap}
                />
                <StatCard
                  label="已完成"
                  value={stats[entityType].completed}
                  color="green"
                  icon={CheckCircle}
                />
                <StatCard
                  label="失败"
                  value={stats[entityType].failed}
                  color="red"
                  icon={XCircle}
                />
              </div>
            </TabsContent>
          ))}
        </Tabs>

        {/* 失败任务列表 */}
        {failedJobs.length > 0 && (
          <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-white flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-400" />
                失败任务 ({failedJobs.length})
              </h3>
              <Button
                size="sm"
                variant="outline"
                onClick={handleRetryAll}
                disabled={refreshing}
                className="bg-red-600 text-white hover:bg-red-700 border-red-500"
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
                全部重试
              </Button>
            </div>

            <ScrollArea className="h-64">
              <div className="space-y-2">
                {failedJobs.map((job) => (
                  <div
                    key={job.id}
                    className="bg-gray-700/50 rounded p-3 flex items-start justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="destructive" className="text-xs">
                          {job.entity_type}
                        </Badge>
                        <span className="text-xs text-gray-400 font-mono truncate">
                          {job.entity_id}
                        </span>
                      </div>
                      {job.error_message && (
                        <p className="text-xs text-red-400 mt-1 line-clamp-2">
                          {job.error_message}
                        </p>
                      )}
                      <div className="text-xs text-gray-500 mt-1">
                        重试次数: {job.retry_count || 0} / 3
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRetry(job.id)}
                      disabled={retryingJobs.has(job.id)}
                      className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 flex-shrink-0"
                    >
                      {retryingJobs.has(job.id) ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* 使用提示 */}
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-4">
          <h3 className="text-sm font-medium text-blue-400 mb-2">💡 使用提示</h3>
          <ul className="text-xs text-gray-400 space-y-1">
            <li>• 数据每 30 秒自动刷新一次</li>
            <li>• 失败任务可点击"重试"按钮重新执行</li>
            <li>• 运行 <code className="bg-gray-700 px-1 rounded">npm run backfill-embeddings</code> 批量回填历史数据</li>
            <li>• 目标覆盖率: 80%+ (当前: {avgCoverage.toFixed(1)}%)</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}

// 统计卡片组件
interface StatCardProps {
  label: string
  value: number
  color: 'blue' | 'yellow' | 'green' | 'red'
  icon: React.ComponentType<{ className?: string }>
}

function StatCard({ label, value, color, icon: Icon }: StatCardProps) {
  const colorClasses = {
    blue: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
    yellow: 'bg-yellow-500/10 border-yellow-500/20 text-yellow-400',
    green: 'bg-green-500/10 border-green-500/20 text-green-400',
    red: 'bg-red-500/10 border-red-500/20 text-red-400'
  }

  return (
    <div className={`border rounded-lg p-3 ${colorClasses[color]}`}>
      <div className="flex items-center gap-2 text-xs mb-1 opacity-80">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  )
}
