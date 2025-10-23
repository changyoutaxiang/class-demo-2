"use client"

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Activity,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Download,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from 'lucide-react'
import {
  getWebVitalsHistory,
  clearWebVitalsHistory,
  generateWebVitalsReport,
} from '@/components/monitoring/WebVitalsMonitor'

interface MetricData {
  name: string
  value: number
  rating: 'good' | 'needs-improvement' | 'poor'
  timestamp: number
  url: string
}

// 性能阈值
const THRESHOLDS = {
  CLS: { good: 0.1, poor: 0.25, unit: '' },
  FID: { good: 100, poor: 300, unit: 'ms' },
  FCP: { good: 1800, poor: 3000, unit: 'ms' },
  LCP: { good: 2500, poor: 4000, unit: 'ms' },
  TTFB: { good: 600, poor: 1500, unit: 'ms' },
  INP: { good: 200, poor: 500, unit: 'ms' },
}

// 指标描述
const METRIC_DESCRIPTIONS = {
  CLS: '累积布局偏移 - 测量视觉稳定性',
  FID: '首次输入延迟 - 测量交互响应速度',
  FCP: '首次内容绘制 - 测量首次内容出现时间',
  LCP: '最大内容绘制 - 测量主要内容加载时间',
  TTFB: '首字节时间 - 测量服务器响应速度',
  INP: '交互到下次绘制 - 测量整体交互响应性',
}

export default function PerformanceDashboard() {
  const [history, setHistory] = useState<MetricData[]>([])
  const [report, setReport] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  // 加载性能数据
  const loadData = () => {
    setLoading(true)
    try {
      const h = getWebVitalsHistory()
      setHistory(h)
      const r = generateWebVitalsReport()
      setReport(r)
    } catch (error) {
      console.error('Failed to load performance data:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // 清除历史数据
  const handleClear = () => {
    if (confirm('确定要清除所有性能数据吗?')) {
      clearWebVitalsHistory()
      loadData()
    }
  }

  // 导出完整报告（包含 Web Vitals + Performance Monitor 数据）
  const handleExport = () => {
    // 获取 Performance Monitor 数据
    let performanceData = null
    if (typeof window !== 'undefined' && (window as any).__PERFORMANCE__) {
      performanceData = {
        metrics: (window as any).__PERFORMANCE__.metrics,
        exportedAt: new Date().toISOString(),
      }
    }

    const data = {
      exportTime: new Date().toISOString(),
      timestamp: Date.now(),
      webVitals: {
        history,
        report,
      },
      performanceMonitor: performanceData,
      environment: {
        userAgent: navigator.userAgent,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight,
        },
        connection: (navigator as any).connection?.effectiveType || 'unknown',
      },
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const filename = `performance-snapshot-${new Date().toISOString().split('T')[0]}-${Date.now()}.json`
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)

    // 复制到剪贴板方便直接粘贴
    navigator.clipboard.writeText(JSON.stringify(data, null, 2)).then(() => {
      console.log('✅ 性能数据已复制到剪贴板')
      console.log('💾 文件已下载:', filename)
      console.log('📊 数据大小:', (JSON.stringify(data).length / 1024).toFixed(2), 'KB')
    })
  }

  // 获取评级颜色
  const getRatingColor = (rating: string) => {
    switch (rating) {
      case 'good':
        return 'text-green-500'
      case 'needs-improvement':
        return 'text-yellow-500'
      case 'poor':
        return 'text-red-500'
      default:
        return 'text-gray-500'
    }
  }

  // 获取评级图标
  const getRatingIcon = (rating: string) => {
    switch (rating) {
      case 'good':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />
      case 'needs-improvement':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />
      case 'poor':
        return <AlertTriangle className="h-4 w-4 text-red-500" />
      default:
        return <Activity className="h-4 w-4 text-gray-500" />
    }
  }

  // 格式化值
  const formatValue = (name: string, value: number) => {
    const threshold = THRESHOLDS[name as keyof typeof THRESHOLDS]
    if (!threshold) return value.toFixed(2)

    if (name === 'CLS') {
      return value.toFixed(3)
    }
    return `${Math.round(value)}${threshold.unit}`
  }

  // 计算趋势
  const getTrend = (metricName: string) => {
    const metricHistory = history.filter(h => h.name === metricName)
    if (metricHistory.length < 2) return null

    const recent = metricHistory.slice(-10)
    const firstHalf = recent.slice(0, Math.floor(recent.length / 2))
    const secondHalf = recent.slice(Math.floor(recent.length / 2))

    const firstAvg = firstHalf.reduce((sum, m) => sum + m.value, 0) / firstHalf.length
    const secondAvg = secondHalf.reduce((sum, m) => sum + m.value, 0) / secondHalf.length

    if (secondAvg < firstAvg) return 'improving'
    if (secondAvg > firstAvg) return 'degrading'
    return 'stable'
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">性能监控仪表板</h1>
          <p className="text-muted-foreground mt-2">
            Web Vitals 指标监控和分析 - Week 1: 收集性能基线数据
          </p>
          <div className="mt-4 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
            <h3 className="font-semibold text-blue-400 mb-2">📊 Week 1 任务提醒</h3>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• 每天访问此页面，点击"导出报告"保存性能快照到 docs/performance-reports/</li>
              <li>• 3 天后运行 <code className="px-1 py-0.5 bg-muted rounded">npm run perf:report</code> 生成基线报告</li>
              <li>• 在浏览器控制台使用 <code className="px-1 py-0.5 bg-muted rounded">window.__PERFORMANCE__.report()</code> 查看实时数据</li>
            </ul>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!history.length}>
            <Download className="mr-2 h-4 w-4" />
            导出报告
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleClear}
            disabled={!history.length}
            className="text-red-500 hover:text-red-600"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            清除数据
          </Button>
        </div>
      </div>

      {/* Stats Overview */}
      {report && typeof report === 'object' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Object.keys(THRESHOLDS).map(metricName => {
            const data = report[metricName]
            if (!data) return null

            const threshold = THRESHOLDS[metricName as keyof typeof THRESHOLDS]
            const rating =
              data.p95 <= threshold.good
                ? 'good'
                : data.p95 <= threshold.poor
                ? 'needs-improvement'
                : 'poor'
            const trend = getTrend(metricName)

            return (
              <Card key={metricName}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium">{metricName}</CardTitle>
                    {getRatingIcon(rating)}
                  </div>
                  <CardDescription className="text-xs">
                    {METRIC_DESCRIPTIONS[metricName as keyof typeof METRIC_DESCRIPTIONS]}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-baseline gap-2">
                      <span className={`text-2xl font-bold ${getRatingColor(rating)}`}>
                        {formatValue(metricName, data.p95)}
                      </span>
                      <span className="text-xs text-muted-foreground">P95</span>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <div>
                        <span className="font-medium">平均: </span>
                        {formatValue(metricName, data.avg)}
                      </div>
                      <div>
                        <span className="font-medium">最大: </span>
                        {formatValue(metricName, data.max)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {data.count} 次测量
                      </Badge>
                      {trend && (
                        <div className="flex items-center gap-1 text-xs">
                          {trend === 'improving' && (
                            <>
                              <TrendingDown className="h-3 w-3 text-green-500" />
                              <span className="text-green-500">改善中</span>
                            </>
                          )}
                          {trend === 'degrading' && (
                            <>
                              <TrendingUp className="h-3 w-3 text-red-500" />
                              <span className="text-red-500">下降中</span>
                            </>
                          )}
                          {trend === 'stable' && (
                            <>
                              <Clock className="h-3 w-3 text-gray-500" />
                              <span className="text-gray-500">稳定</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Detailed Data */}
      <Tabs defaultValue="metrics" className="space-y-4">
        <TabsList>
          <TabsTrigger value="metrics">指标详情</TabsTrigger>
          <TabsTrigger value="history">历史记录</TabsTrigger>
          <TabsTrigger value="thresholds">性能标准</TabsTrigger>
        </TabsList>

        <TabsContent value="metrics" className="space-y-4">
          {report && typeof report === 'object' && Object.keys(report).length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>统计数据</CardTitle>
                <CardDescription>各项指标的详细统计信息</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2">指标</th>
                        <th className="text-right p-2">平均值</th>
                        <th className="text-right p-2">P50</th>
                        <th className="text-right p-2">P75</th>
                        <th className="text-right p-2">P95</th>
                        <th className="text-right p-2">最小值</th>
                        <th className="text-right p-2">最大值</th>
                        <th className="text-right p-2">测量次数</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(report).map(([name, data]: [string, any]) => (
                        <tr key={name} className="border-b">
                          <td className="p-2 font-medium">{name}</td>
                          <td className="text-right p-2">{formatValue(name, data.avg)}</td>
                          <td className="text-right p-2">{formatValue(name, data.p50)}</td>
                          <td className="text-right p-2">{formatValue(name, data.p75)}</td>
                          <td className="text-right p-2 font-bold">
                            {formatValue(name, data.p95)}
                          </td>
                          <td className="text-right p-2">{formatValue(name, data.min)}</td>
                          <td className="text-right p-2">{formatValue(name, data.max)}</td>
                          <td className="text-right p-2 text-muted-foreground">{data.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                暂无数据。浏览其他页面以开始收集性能指标。
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>历史记录</CardTitle>
              <CardDescription>最近 {history.length} 次性能测量</CardDescription>
            </CardHeader>
            <CardContent>
              {history.length > 0 ? (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {history
                    .sort((a, b) => b.timestamp - a.timestamp)
                    .slice(0, 50)
                    .map((item, index) => (
                      <div
                        key={`${item.name}-${item.timestamp}-${index}`}
                        className="flex items-center justify-between p-2 rounded border"
                      >
                        <div className="flex items-center gap-3">
                          {getRatingIcon(item.rating)}
                          <div>
                            <div className="font-medium">{item.name}</div>
                            <div className="text-xs text-muted-foreground">{item.url}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`font-medium ${getRatingColor(item.rating)}`}>
                            {formatValue(item.name, item.value)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(item.timestamp).toLocaleString('zh-CN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="py-10 text-center text-muted-foreground">
                  暂无历史记录
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="thresholds" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>性能标准</CardTitle>
              <CardDescription>Web Vitals 性能阈值参考</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {Object.entries(THRESHOLDS).map(([name, threshold]) => (
                  <div key={name} className="space-y-2">
                    <div className="font-medium">{name}</div>
                    <div className="text-sm text-muted-foreground">
                      {METRIC_DESCRIPTIONS[name as keyof typeof METRIC_DESCRIPTIONS]}
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        <span>
                          优秀: ≤ {threshold.good}
                          {threshold.unit}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-yellow-500" />
                        <span>
                          需改进: ≤ {threshold.poor}
                          {threshold.unit}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-red-500" />
                        <span>
                          差: &gt; {threshold.poor}
                          {threshold.unit}
                        </span>
                      </div>
                    </div>
                    <div className="h-px bg-border" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
