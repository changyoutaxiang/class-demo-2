import React, { useMemo, useState } from 'react';
import { GanttTask, calculateTimeRange, calculateMonthLabels, calculateTodayPosition } from '@/lib/utils/gantt-time-utils';
import { GanttTaskBar } from './GanttTaskBar';

interface SimpleGanttChartProps {
  tasks: GanttTask[];
  className?: string;
  onTaskClick?: (task: GanttTask) => void;
  maxHeight?: number;
}

/**
 * 简约甘特图主组件
 * 特点：
 * - 只读可视化，无复杂交互
 * - 双维度信息表达（状态+优先级）
 * - 纯React + CSS实现，无外部依赖
 * - 自动时间范围计算
 * - 固定布局优化（桌面端）
 */
export function SimpleGanttChart({
  tasks,
  className = '',
  onTaskClick,
  maxHeight = 400
}: SimpleGanttChartProps) {

  // 计算时间范围和相关信息
  const { timeRange, monthLabels, todayPosition } = useMemo(() => {
    const range = calculateTimeRange(tasks);
    const labels = calculateMonthLabels(range);
    const today = calculateTodayPosition(range);
    return { timeRange: range, monthLabels: labels, todayPosition: today };
  }, [tasks]);

  // 过滤有效任务（有开始和结束日期）
  const validTasks = useMemo(() => {
    return tasks.filter(task =>
      task.start_date &&
      task.due_date &&
      new Date(task.start_date) <= new Date(task.due_date)
    );
  }, [tasks]);

  if (validTasks.length === 0) {
    return (
      <div className={`bg-slate-800/50 border border-slate-700/50 rounded-lg p-6 ${className}`}>
        <div className="text-center py-12 text-slate-400">
          <div className="text-lg mb-2">暂无任务数据</div>
          <div className="text-sm">请添加包含开始和结束日期的任务</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-slate-900/50 border border-slate-700/50 rounded-lg overflow-hidden ${className}`}>
      {/* 时间轴头部 - 月份标签 */}
      <div className="flex border-b border-slate-700/50 bg-slate-800/50">
        <div className="w-[200px] flex-shrink-0" />
        <div className="flex-1 relative h-10 flex items-center">
          {monthLabels.map((month, index) => (
            <div
              key={index}
              className="absolute text-sm font-semibold text-slate-300 whitespace-nowrap"
              style={{
                left: `${month.position * 100}%`,
                transform: 'translateX(-50%)'
              }}
            >
              {month.label}
            </div>
          ))}
        </div>
      </div>

      {/* 主内容区域 */}
      <div className="flex" style={{ maxHeight: `${maxHeight}px`, overflowY: 'auto' }}>
        {/* 任务列表侧边栏 */}
        <div className="w-[200px] flex-shrink-0 border-r border-slate-700/50">
          {validTasks.map((task) => (
            <div key={task.id} className="h-10 p-2 border-b border-slate-700/50 flex flex-col justify-center"
            >
              <div className="text-xs font-medium text-slate-200 truncate">{task.name}</div>
              <div className="text-[10px] text-slate-400 truncate">
                {new Date(task.start_date).toLocaleDateString()} - {new Date(task.due_date).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>

        {/* 时间轴区域 */}
        <div className="flex-1 relative">
          {/* 当前日期指示线 */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10"
            style={{
              left: `${todayPosition * 100}%`
            }}
          />

          {/* 时间网格线 */}
          <div className="absolute inset-0">
            {Array.from({ length: Math.ceil(timeRange.totalDays / 7) }, (_, i) => (
              <div
                key={i}
                className={`absolute top-0 bottom-0 w-px ${i % 4 === 0 ? 'bg-slate-600/50' : 'bg-slate-700/30'}`}
                style={{
                  left: `${(i * 7) / timeRange.totalDays * 100}%`
                }}
              />
            ))}
          </div>

          {/* 任务条 */}
          {validTasks.map((task) => (
            <div
              key={task.id}
              className="relative h-10 border-b border-slate-700/50 flex items-center"
            >
              <GanttTaskBar
                task={task}
                timeRange={timeRange}
                onTaskClick={onTaskClick}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}