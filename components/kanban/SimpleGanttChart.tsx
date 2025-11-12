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
      <div className={`simple-gantt-empty ${className}`}>
        <div className="text-center py-12 text-slate-500">
          <div className="text-lg mb-2">暂无任务数据</div>
          <div className="text-sm">请添加包含开始和结束日期的任务</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`simple-gantt-chart ${className}`}>
      {/* 时间轴头部 - 月份标签 */}
      <div className="gantt-header">
        <div className="gantt-task-list-header" />
        <div className="gantt-timeline-header">
          {monthLabels.map((month, index) => (
            <div
              key={index}
              className="gantt-month-label"
              style={{
                position: 'absolute',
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
      <div className="gantt-content" style={{ maxHeight: `${maxHeight}px`, overflowY: 'auto' }}>
        {/* 任务列表侧边栏 */}
        <div className="gantt-task-list">
          {validTasks.map((task) => (
            <div key={task.id} className="gantt-task-list-item">
              <div className="gantt-task-name-static">{task.name}</div>
              <div className="gantt-task-dates">
                {new Date(task.start_date).toLocaleDateString()} - {new Date(task.due_date).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>

        {/* 时间轴区域 */}
        <div className="gantt-timeline">
          {/* 当前日期指示线 */}
          <div
            className="gantt-today-line"
            style={{
              position: 'absolute',
              left: `${todayPosition * 100}%`,
              top: 0,
              bottom: 0,
              width: '2px',
              backgroundColor: '#ef4444',
              zIndex: 10
            }}
          />

          {/* 时间网格线 */}
          <div className="gantt-grid">
            {Array.from({ length: Math.ceil(timeRange.totalDays / 7) }, (_, i) => (
              <div
                key={i}
                className="gantt-grid-line"
                style={{
                  position: 'absolute',
                  left: `${(i * 7) / timeRange.totalDays * 100}%`,
                  top: 0,
                  bottom: 0,
                  width: '1px',
                  backgroundColor: i % 4 === 0 ? '#e2e8f0' : '#f1f5f9'
                }}
              />
            ))}
          </div>

          {/* 任务条 */}
          {validTasks.map((task, index) => (
            <div
              key={task.id}
              className="gantt-task-row"
              style={{
                position: 'relative',
                height: '40px',
                display: 'flex',
                alignItems: 'center'
              }}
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

      {/* 工具提示 - 简化版本，移除复杂交互 */}
    </div>
  );
}

// CSS样式将通过Tailwind类实现，这里是基础样式结构
const styles = `
.simple-gantt-chart {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
}

.gantt-header {
  display: flex;
  border-bottom: 1px solid #e2e8f0;
  background-color: #f8fafc;
}

.gantt-task-list-header {
  width: 200px;
  flex-shrink: 0;
}

.gantt-timeline-header {
  flex: 1;
  position: relative;
  height: 40px;
  display: flex;
  align-items: center;
}

.gantt-month-label {
  font-size: 14px;
  font-weight: 600;
  color: #374151;
  white-space: nowrap;
}

.gantt-content {
  display: flex;
  position: relative;
}

.gantt-task-list {
  width: 200px;
  flex-shrink: 0;
  border-right: 1px solid #e2e8f0;
}

.gantt-task-list-item {
  height: 40px;
  padding: 8px 12px;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.gantt-task-name-static {
  font-size: 13px;
  font-weight: 500;
  color: #374151;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gantt-task-dates {
  font-size: 11px;
  color: #6b7280;
  margin-top: 2px;
}

.gantt-timeline {
  flex: 1;
  position: relative;
}

.gantt-task-row {
  border-bottom: 1px solid #f1f5f9;
}

.gantt-today-line {
  position: absolute;
  background-color: #ef4444;
  width: 2px;
  z-index: 10;
}

.gantt-tooltip {
  position: absolute;
  background-color: rgba(0, 0, 0, 0.9);
  color: white;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
  white-space: nowrap;
  z-index: 1000;
  pointer-events: none;
}
`;