/**
 * 甘特图调试面板
 * 用于快速诊断时间范围计算问题
 */

import React, { useMemo } from 'react';
import { GanttTask, calculateTimeRange } from '@/lib/utils/gantt-time-utils';

interface GanttDebugPanelProps {
  tasks: GanttTask[];
  title?: string;
}

export function GanttDebugPanel({ tasks, title = "甘特图调试信息" }: GanttDebugPanelProps) {
  const debugInfo = useMemo(() => {
    if (!tasks || tasks.length === 0) {
      return {
        hasData: false,
        message: "没有任务数据"
      };
    }

    const timeRange = calculateTimeRange(tasks);

    // 分析任务时间分布
    const startDates = tasks.map(task => new Date(task.start_date));
    const endDates = tasks.map(task => new Date(task.due_date));
    const minTaskStart = new Date(Math.min(...startDates.map(d => d.getTime())));
    const maxTaskEnd = new Date(Math.max(...endDates.map(d => d.getTime())));

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    return {
      hasData: true,
      taskCount: tasks.length,
      timeRange: timeRange, // 保存完整的timeRange对象
      timeRangeString: {
        start: timeRange.start.toISOString(),
        end: timeRange.end.toISOString(),
        totalDays: timeRange.totalDays
      },
      taskTimeRange: {
        start: minTaskStart.toISOString(),
        end: maxTaskEnd.toISOString(),
        totalDays: Math.ceil((maxTaskEnd.getTime() - minTaskStart.getTime()) / (1000 * 60 * 60 * 24))
      },
      currentMonth: {
        start: currentMonthStart.toISOString(),
        end: currentMonthEnd.toISOString()
      },
      analysis: {
        isRangeExpanded: minTaskStart < currentMonthStart || maxTaskEnd > currentMonthEnd,
        expansionReason: minTaskStart < currentMonthStart ?
          "任务开始时间早于当前月" :
          maxTaskEnd > currentMonthEnd ?
          "任务结束时间晚于当前月" :
          "无扩展",
        taskDistribution: {
          beforeCurrentMonth: tasks.filter(t => new Date(t.start_date) < currentMonthStart).length,
          inCurrentMonth: tasks.filter(t => {
            const start = new Date(t.start_date);
            return start >= currentMonthStart && start <= currentMonthEnd;
          }).length,
          afterCurrentMonth: tasks.filter(t => new Date(t.start_date) > currentMonthEnd).length
        }
      }
    };
  }, [tasks]);

  if (!debugInfo.hasData) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
        <h3 className="text-yellow-800 font-semibold mb-2">{title}</h3>
        <p className="text-yellow-700">{debugInfo.message}</p>
      </div>
    );
  }

  const { timeRange, timeRangeString, taskTimeRange, currentMonth, analysis } = debugInfo;

  // 安全检查 - 确保所有必需属性都存在
  if (!timeRangeString || !taskTimeRange || !currentMonth || !analysis) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
        <h3 className="text-red-800 font-semibold mb-2">{title}</h3>
        <p className="text-red-700">调试数据不完整，请检查控制台错误信息</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
      <h3 className="text-slate-800 font-semibold mb-3">{title}</h3>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        {/* 基础信息 */}
        <div className="space-y-2">
          <h4 className="font-medium text-slate-700">基础信息</h4>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-600">任务数量:</span>
              <span className="font-mono">{debugInfo.taskCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">时间跨度:</span>
              <span className="font-mono">{timeRangeString.totalDays}天</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">范围扩展:</span>
              <span className={`font-medium ${analysis.isRangeExpanded ? 'text-orange-600' : 'text-green-600'}`}>
                {analysis.isRangeExpanded ? '是' : '否'}
              </span>
            </div>
          </div>
        </div>

        {/* 时间范围对比 */}
        <div className="space-y-2">
          <h4 className="font-medium text-slate-700">时间范围对比</h4>
          <div className="space-y-1 text-xs">
            <div>
              <span className="text-slate-600">甘特图开始:</span>
              <div className="font-mono text-slate-800">{timeRangeString.start.split('T')[0]}</div>
            </div>
            <div>
              <span className="text-slate-600">甘特图结束:</span>
              <div className="font-mono text-slate-800">{timeRangeString.end.split('T')[0]}</div>
            </div>
            <div>
              <span className="text-slate-600">任务最早开始:</span>
              <div className="font-mono text-orange-600">{taskTimeRange.start.split('T')[0]}</div>
            </div>
            <div>
              <span className="text-slate-600">任务最晚结束:</span>
              <div className="font-mono text-orange-600">{taskTimeRange.end.split('T')[0]}</div>
            </div>
          </div>
        </div>

        {/* 任务分布 */}
        <div className="space-y-2">
          <h4 className="font-medium text-slate-700">任务时间分布</h4>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-600">当前月之前:</span>
              <span className="font-mono">{analysis.taskDistribution.beforeCurrentMonth}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">当前月内:</span>
              <span className="font-mono">{analysis.taskDistribution.inCurrentMonth}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">当前月之后:</span>
              <span className="font-mono">{analysis.taskDistribution.afterCurrentMonth}</span>
            </div>
          </div>

          {analysis.isRangeExpanded && (
            <div className="mt-2 p-2 bg-orange-100 rounded text-xs">
              <span className="text-orange-800 font-medium">扩展原因: </span>
              <span className="text-orange-700">{analysis.expansionReason}</span>
            </div>
          )}
        </div>
      </div>

      {/* 当前月份信息 */}
      <div className="mt-4 pt-3 border-t border-slate-200">
        <h4 className="font-medium text-slate-700 mb-2">当前月份参考</h4>
        <div className="text-xs font-mono text-slate-600">
          {currentMonth.start.split('T')[0]} ~ {currentMonth.end.split('T')[0]}
        </div>
      </div>
    </div>
  );
}