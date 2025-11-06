/**
 * 基线功能测试面板
 *
 * 快速测试基线创建和比较功能
 */

"use client"

import React, { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import { createBaseline } from '@/lib/utils/gantt-baseline'
import { BaselineLegend } from './GanttBaselineComparison'
import { format, addDays } from 'date-fns'
import { zhCN } from 'date-fns/locale'

interface BaselineTestPanelProps {
  tasks: GanttTask[]
  onBaselineCreated: (baseline: any) => void
}

export function BaselineTestPanel({ tasks, onBaselineCreated }: BaselineTestPanelProps) {
  const [testBaseline, setTestBaseline] = useState<any>(null)

  // 创建测试基线（模拟项目启动时的计划）
  const handleCreateTestBaseline = () => {
    if (tasks.length === 0) {
      alert('没有任务可以创建基线')
      return
    }

    // 创建模拟基线：将所有任务的开始时间推迟5天
    const baselineTasks = tasks.map((task) => ({
      taskId: task.id,
      originalStart: addDays(task.start, -5), // 计划比实际早5天开始
      originalEnd: addDays(task.end, -3), // 计划比实际早3天结束
      originalProgress: Math.max(0, task.progress - 20), // 计划进度比实际低20%
    }))

    const baseline = {
      projectId: 'test-project',
      name: `测试基线 - ${format(new Date(), 'MM/dd HH:mm')}`,
      createdAt: new Date().toISOString(),
      tasks: baselineTasks,
    }

    setTestBaseline(baseline)
    onBaselineCreated(baseline)
  }

  // 清除测试基线
  const handleClearBaseline = () => {
    setTestBaseline(null)
    onBaselineCreated(undefined)
  }

  return (
    <Card className="bg-slate-800/50 border-slate-700/50 p-4">
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-200 mb-2">
            🧪 基线功能测试
          </h3>
          <p className="text-xs text-slate-400">
            创建模拟基线来测试基线比较功能（计划比实际提前）
          </p>
        </div>

        <div className="flex gap-2">
          {!testBaseline ? (
            <Button onClick={handleCreateTestBaseline} size="sm" variant="default">
              创建测试基线
            </Button>
          ) : (
            <Button
              onClick={handleClearBaseline}
              size="sm"
              variant="outline"
              className="text-slate-200 border-slate-600 hover:border-slate-400 hover:bg-slate-700/50"
            >
              清除基线
            </Button>
          )}
        </div>

        {testBaseline && (
          <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
            <div className="text-xs text-slate-300 mb-2">当前基线：{testBaseline.name}</div>
            <div className="text-xs text-slate-400">
              • 模拟项目启动时的初始计划
              <br />
              • 计划开始时间比实际早5天
              <br />
              • 计划结束时间比实际早3天
              <br />
              • 计划进度比实际低20%
            </div>
          </div>
        )}

        <div>
          <h4 className="text-xs font-semibold text-slate-300 mb-2">图例说明</h4>
          <BaselineLegend />
        </div>
      </div>
    </Card>
  )
}
