/**
 * 甘特图任务项组件
 * 渲染单个任务条，支持进度显示和子任务
 */

'use client';

import React, { memo } from 'react';
import { GanttTask } from '@/types';
import { cn } from '@/lib/utils';

interface GanttChartTaskProps {
  task: GanttTask;
  depth?: number; // 层级深度，用于缩进子任务
  onTaskUpdate?: (task: GanttTask) => void; // 暂不支持，后续添加
}

export const GanttChartTask = memo(function GanttChartTask({
  task,
  depth = 0,
  onTaskUpdate: _onTaskUpdate,
}: GanttChartTaskProps) {
  // 计算任务持续天数
  const duration = Math.max(
    1,
    Math.ceil((task.end.getTime() - task.start.getTime()) / (1000 * 60 * 60 * 24))
  );

  // 计算任务进度百分比宽度
  const progressWidth = `${Math.min(100, Math.max(0, task.progress || 0))}%`;

  return (
    <div className="flex items-center group">
      {/* 任务标签 */}
      <div
        className="flex-1 px-3 py-2 text-sm text-slate-300 truncate"
        style={{ paddingLeft: `${depth * 24 + 12}px` }}
        title={task.name}
      >
        {task.name}
      </div>

      {/* 甘特条区域 */}
      <div className="flex-1 relative h-8 bg-slate-800/50 rounded">
        {/* 甘特条背景 */}
        <div
          className={cn(
            'absolute top-1 bottom-1 rounded',
            'transition-all duration-200 hover:brightness-110'
          )}
          style={{
            left: 0,
            width: `${duration * 20}px`, // 每个天20px宽度
            backgroundColor: task.color || '#6366f1',
            minWidth: '40px',
          }}
        >
          {/* 进度条 */}
          <div
            className="h-full rounded bg-white/30 transition-all"
            style={{
              width: progressWidth,
            }}
          />

          {/* 进度文字（当任务足够宽时显示） */}
          {duration >= 3 && (
            <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-white">
              {task.progress || 0}%
            </div>
          )}
        </div>

        {/* 任务悬停提示 */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          <div className="absolute left-2 top-1/2 -translate-y-1/2 bg-slate-900 text-xs px-2 py-1 rounded shadow-lg pointer-events-none whitespace-nowrap">
            <div>{task.name}</div>
            <div className="text-slate-400">
              {task.start.toLocaleDateString()} - {task.end.toLocaleDateString()}
            </div>
            <div className="text-slate-400">进度: {task.progress || 0}%</div>
          </div>
        </div>
      </div>

      {/* 日期范围标签 */}
      <div className="w-36 px-3 py-2 text-xs text-slate-400 text-right">
        {task.start.toLocaleDateString()} ~ {task.end.toLocaleDateString()}
      </div>
    </div>
  );
});

GanttChartTask.displayName = 'GanttChartTask';

export default GanttChartTask;
