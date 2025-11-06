/**
 * 基线管理面板
 *
 * 允许用户创建、保存、加载和删除项目基线
 */

"use client"

import React, { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { GanttTask } from '@/lib/adapters/gantt-adapter'
import type { BaselineData, BaselineSummary } from '@/lib/utils/gantt-baseline'
import {
  createBaseline,
  compareBaseline,
  generateBaselineSummary,
} from '@/lib/utils/gantt-baseline'
import { format } from 'date-fns'
import { zhCN } from 'date-fns/locale'

interface BaselineManagerProps {
  tasks: GanttTask[]
  currentBaseline?: BaselineData
  onBaselineSelect: (baseline: BaselineData | undefined) => void
  onBaselineCreate: (baseline: BaselineData) => void
}

export function BaselineManager({
  tasks,
  currentBaseline,
  onBaselineSelect,
  onBaselineCreate,
}: BaselineManagerProps) {
  const [newBaselineName, setNewBaselineName] = useState('')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [savedBaselines, setSavedBaselines] = useState<BaselineData[]>([])

  // 创建新基线
  const handleCreateBaseline = () => {
    if (!newBaselineName.trim()) {
      return
    }

    // 模拟创建基线（实际应用中应该保存到数据库）
    const baseline = createBaseline(
      'current-project-id',
      newBaselineName.trim(),
      tasks
    )

    onBaselineCreate(baseline)
    setSavedBaselines((prev) => [...prev, baseline])
    setNewBaselineName('')
    setShowCreateForm(false)
  }

  // 加载基线
  const handleLoadBaseline = (baseline: BaselineData) => {
    onBaselineSelect(baseline)
  }

  // 删除基线
  const handleDeleteBaseline = (baseline: BaselineData) => {
    setSavedBaselines((prev) => prev.filter((b) => b !== baseline))
    if (currentBaseline === baseline) {
      onBaselineSelect(undefined)
    }
  }

  // 计算当前基线的汇总信息
  const baselineSummary = currentBaseline
    ? generateBaselineSummary(compareBaseline(tasks, currentBaseline))
    : null

  return (
    <Card className="bg-slate-800/50 border-slate-700/50 p-4">
      <div className="space-y-4">
        {/* 标题和操作 */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-200">基线管理</h3>
            <p className="text-sm text-slate-400">
              创建和管理项目基线，对比计划与实际执行情况
            </p>
          </div>
          <Button
            onClick={() => setShowCreateForm(!showCreateForm)}
            size="sm"
            variant={showCreateForm ? "outline" : "default"}
            className={showCreateForm ? "text-slate-200 border-slate-600 hover:border-slate-400 hover:bg-slate-700/50" : ""}
          >
            <svg
              className="w-4 h-4 mr-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            新建基线
          </Button>
        </div>

        {/* 创建基线表单 */}
        {showCreateForm && (
          <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-300 mb-2 block">
                  基线名称
                </label>
                <Input
                  value={newBaselineName}
                  onChange={(e) => setNewBaselineName(e.target.value)}
                  placeholder="例如：项目启动版基线"
                  className="bg-slate-800 border-slate-600 text-slate-200"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleCreateBaseline()
                    }
                  }}
                />
              </div>
              <div className="flex items-center gap-2">
                <Button
                  onClick={handleCreateBaseline}
                  size="sm"
                  disabled={!newBaselineName.trim()}
                >
                  保存基线
                </Button>
                <Button
                  onClick={() => {
                    setShowCreateForm(false)
                    setNewBaselineName('')
                  }}
                  size="sm"
                  variant="outline"
                  className="text-slate-200 border-slate-600 hover:border-slate-400 hover:bg-slate-700/50"
                >
                  取消
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 当前基线信息 */}
        {currentBaseline ? (
          <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  当前基线
                  <Badge variant="secondary">{currentBaseline.name}</Badge>
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  创建于{' '}
                  {format(new Date(currentBaseline.createdAt), 'yyyy年MM月dd日 HH:mm', {
                    locale: zhCN,
                  })}
                </p>
              </div>
              <Button
                onClick={() => onBaselineSelect(undefined)}
                size="sm"
                variant="outline"
                className="text-slate-200 border-slate-600 hover:border-slate-400 hover:bg-slate-700/50"
              >
                移除
              </Button>
            </div>

            {/* 基线汇总信息 */}
            {baselineSummary && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-slate-800 rounded p-3">
                  <div className="text-xs text-slate-400">总任务数</div>
                  <div className="text-lg font-semibold text-slate-200">
                    {baselineSummary.totalTasks}
                  </div>
                </div>
                <div className="bg-slate-800 rounded p-3">
                  <div className="text-xs text-slate-400">延期任务</div>
                  <div className="text-lg font-semibold text-rose-400">
                    {baselineSummary.delayedTasks}
                  </div>
                </div>
                <div className="bg-slate-800 rounded p-3">
                  <div className="text-xs text-slate-400">平均延期</div>
                  <div
                    className={`text-lg font-semibold ${
                      baselineSummary.averageDelayDays > 0
                        ? 'text-rose-400'
                        : baselineSummary.averageDelayDays < 0
                        ? 'text-emerald-400'
                        : 'text-slate-300'
                    }`}
                  >
                    {baselineSummary.averageDelayDays > 0 ? '+' : ''}
                    {baselineSummary.averageDelayDays}天
                  </div>
                </div>
                <div className="bg-slate-800 rounded p-3">
                  <div className="text-xs text-slate-400">进度绩效</div>
                  <div
                    className={`text-lg font-semibold ${
                      baselineSummary.schedulePerformanceIndex >= 1
                        ? 'text-emerald-400'
                        : baselineSummary.schedulePerformanceIndex >= 0.8
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {baselineSummary.schedulePerformanceIndex.toFixed(2)}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700 border-dashed">
            <div className="text-center text-slate-400">
              <svg
                className="w-12 h-12 mx-auto mb-3 opacity-50"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
              <p className="text-sm">未选择基线</p>
              <p className="text-xs text-slate-500 mt-1">
                创建基线以跟踪项目进度偏差
              </p>
            </div>
          </div>
        )}

        {/* 已保存的基线列表 */}
        {savedBaselines.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-slate-300 mb-2">
              已保存的基线
            </h4>
            <div className="space-y-2">
              {savedBaselines.map((baseline, index) => (
                <div
                  key={index}
                  className={`flex items-center justify-between p-3 rounded-lg border ${
                    currentBaseline === baseline
                      ? 'bg-blue-500/10 border-blue-500/30'
                      : 'bg-slate-900/30 border-slate-700'
                  }`}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-200">
                        {baseline.name}
                      </span>
                      {currentBaseline === baseline && (
                        <Badge variant="secondary" className="text-xs">
                          当前
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {baseline.tasks.length} 个任务 •{' '}
                      {format(new Date(baseline.createdAt), 'MM/dd HH:mm', {
                        locale: zhCN,
                      })}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {currentBaseline !== baseline && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              onClick={() => handleLoadBaseline(baseline)}
                              size="sm"
                              variant="outline"
                              className="text-slate-200 border-slate-600 hover:border-slate-400 hover:bg-slate-700/50"
                            >
                              加载
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>加载此基线</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            onClick={() => handleDeleteBaseline(baseline)}
                            size="sm"
                            variant="ghost"
                            className="text-slate-400 hover:text-rose-400"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>删除基线</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
