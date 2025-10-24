'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart3 } from 'lucide-react'
import type { ProjectGroupComparison } from '@/types/stats'

interface GroupComparisonChartProps {
  /** 项目组对比数据 */
  comparisons: ProjectGroupComparison[]
  /** Loading状态 */
  loading?: boolean
}

/**
 * 项目组对比图表组件
 *
 * 提供项目组之间的横向对比，便于识别强弱差异
 * 未来可扩展：负责人维度指标、历史趋势对比
 */
export function GroupComparisonChart({
  comparisons,
  loading = false
}: GroupComparisonChartProps) {
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            项目组对比分析
          </CardTitle>
          <CardDescription>
            横向对比各项目组的关键指标
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 bg-muted animate-pulse rounded-lg" />
        </CardContent>
      </Card>
    )
  }

  if (comparisons.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            项目组对比分析
          </CardTitle>
          <CardDescription>
            横向对比各项目组的关键指标
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-sm">暂无对比数据</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  // 计算最大值用于归一化
  const maxProgress = Math.max(...comparisons.map(c => c.avg_progress))
  const maxRisk = Math.max(...comparisons.map(c => c.high_risk_count))
  const maxCompletion = Math.max(...comparisons.map(c => c.task_completion_rate))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          项目组对比分析
        </CardTitle>
        <CardDescription>
          横向对比各项目组的关键指标（进度、风险、完成率）
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* 对比表格 */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium">项目组</th>
                  <th className="text-center py-3 px-4 font-medium">项目数</th>
                  <th className="text-left py-3 px-4 font-medium min-w-[200px]">平均进度</th>
                  <th className="text-left py-3 px-4 font-medium min-w-[200px]">任务完成率</th>
                  <th className="text-left py-3 px-4 font-medium min-w-[200px]">高风险项目</th>
                </tr>
              </thead>
              <tbody>
                {comparisons.map((comp) => (
                  <tr key={comp.group_id} className="border-b last:border-0 hover:bg-muted/50">
                    <td className="py-3 px-4 font-medium">{comp.group_name}</td>
                    <td className="py-3 px-4 text-center text-muted-foreground">
                      {comp.project_count}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-purple-500 transition-all"
                            style={{
                              width: `${maxProgress > 0 ? (comp.avg_progress / maxProgress) * 100 : 0}%`
                            }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground min-w-[45px]">
                          {comp.avg_progress}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-green-500 transition-all"
                            style={{
                              width: `${maxCompletion > 0 ? (comp.task_completion_rate / maxCompletion) * 100 : 0}%`
                            }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground min-w-[45px]">
                          {comp.task_completion_rate}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-red-500 transition-all"
                            style={{
                              width: `${maxRisk > 0 ? (comp.high_risk_count / maxRisk) * 100 : 0}%`
                            }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground min-w-[45px]">
                          {comp.high_risk_count} 个
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 预留：负责人维度对比 */}
          {/* TODO: 待后续补充负责人维度指标 */}
          {/* - 各项目组的活跃负责人数量 */}
          {/* - 负责人平均任务负载 */}
          {/* - 负责人技能分布 */}
        </div>
      </CardContent>
    </Card>
  )
}
