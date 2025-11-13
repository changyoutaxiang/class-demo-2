import React, { useMemo, useState } from 'react';
import { GanttTask, calculateTimeRange, calculateMonthLabels, calculateTodayPosition, getStatusColor } from '@/lib/utils/gantt-time-utils';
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
    // 调试：检查任务数据格式
    console.log('=== 甘特图任务数据调试 ===');
    console.log('原始任务数据:', tasks);
    console.log('任务数量:', tasks.length);

    if (tasks.length > 0) {
      console.log('第一个任务样本:', {
        id: tasks[0].id,
        name: tasks[0].name,
        start_date: tasks[0].start_date,
        due_date: tasks[0].due_date,
        status: tasks[0].status
      });
    }

    const range = calculateTimeRange(tasks);
    const labels = calculateMonthLabels(range);
    const today = calculateTodayPosition(range);

    // 调试信息
    console.log('=== 甘特图时间范围调试 ===');
    console.log('任务数量:', tasks.length);
    console.log('时间范围:');
    console.log('  开始:', range.start.toISOString());
    console.log('  结束:', range.end.toISOString());
    console.log('  总天数:', range.totalDays);
    console.log('  月份标签:', labels.map(l => ({ label: l.label, position: l.position })));
    console.log('  今天位置:', today);

    return { timeRange: range, monthLabels: labels, todayPosition: today };
  }, [tasks]);

  // 过滤有效任务（有开始和结束日期）并按状态排序
  const validTasks = useMemo(() => {
    const filtered = tasks.filter(task =>
      task.start_date &&
      task.due_date &&
      new Date(task.start_date) <= new Date(task.due_date)
    );

    // 定义状态排序优先级：自下而上顺序：进行中 → 待办 → 已完成
    const statusPriority = {
      'in_progress': 1,  // 进行中 - 最下面
      'todo': 2,         // 待办 - 中间
      'done': 3,         // 已完成 - 最上面
      'planning': 4,     // 规划中 - 最上面
      'blocked': 5,      // 阻塞 - 最上面
      'pending': 6       // 等待中 - 最上面
    };

    // 按状态优先级排序，优先级小的在下，大的在上
    const sorted = filtered.sort((a, b) => {
      const priorityA = statusPriority[a.status] || 999;
      const priorityB = statusPriority[b.status] || 999;
      return priorityA - priorityB; // 升序排列，小的在下，大的在上
    });

    console.log('=== 有效任务过滤和排序结果 ===');
    console.log('原始任务数:', tasks.length);
    console.log('有效任务数:', sorted.length);
    console.log('任务状态分布:');
    const statusCount: Record<string, number> = {};
    sorted.forEach(task => {
      statusCount[task.status] = (statusCount[task.status] || 0) + 1;
    });
    console.log('状态统计:', statusCount);
    console.log('排序后顺序（自下而上）:');
    sorted.forEach((task, index) => {
      console.log(`  ${index + 1}. [${task.status}] ${task.name}`);
    });

    return sorted;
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
          {validTasks.map((task, index) => {
            // 检查是否需要显示状态分组标题
            const prevTask = index > 0 ? validTasks[index - 1] : null;
            const showStatusHeader = !prevTask || prevTask.status !== task.status;

            // 获取状态中文名称
            const statusNames = {
              'in_progress': '进行中',
              'todo': '待办',
              'done': '已完成',
              'planning': '规划中',
              'blocked': '阻塞',
              'pending': '等待中'
            };

            return (
              <React.Fragment key={task.id}>
                {/* 状态分组标题 */}
                {showStatusHeader && (
                  <div className="h-6 bg-slate-800/80 border-b border-slate-600/50 flex items-center px-2"
                    style={{ borderLeft: `3px solid ${getStatusColor(task.status)}` }}
                  >
                    <span className="text-xs font-bold text-slate-300">
                      {statusNames[task.status] || task.status}
                    </span>
                  </div>
                )}

                {/* 任务项 */}
                <div className="h-10 p-2 border-b border-slate-700/50 flex flex-col justify-center hover:bg-slate-800/30 transition-colors"
                >
                  <div className="text-xs font-medium text-slate-200 truncate">{task.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {new Date(task.start_date).toLocaleDateString()} - {new Date(task.due_date).toLocaleDateString()}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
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
          {validTasks.map((task, index) => {
            // 检查是否需要显示状态分组分隔线
            const prevTask = index > 0 ? validTasks[index - 1] : null;
            const showStatusSeparator = !prevTask || prevTask.status !== task.status;

            return (
              <React.Fragment key={task.id}>
                {/* 状态分组分隔线 */}
                {showStatusSeparator && index > 0 && (
                  <div className="h-px bg-slate-600/50" />
                )}

                {/* 任务条 */}
                <div
                  className="relative h-10 border-b border-slate-700/50 flex items-center hover:bg-slate-800/10 transition-colors"
                >
                  <GanttTaskBar
                    task={task}
                    timeRange={timeRange}
                    onTaskClick={onTaskClick}
                  />
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}