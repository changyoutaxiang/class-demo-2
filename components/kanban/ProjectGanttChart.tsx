"use client";

import React, { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { format, differenceInDays, parseISO, isValid, addDays } from "date-fns";
import { zhCN } from "date-fns/locale";
import type { Task } from "@/types";

// 任务状态类型 - 从数据库 schema 实际支持的状态
type TaskStatus = 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';

interface ProjectGanttChartProps {
  tasks: Task[];
  projectStartDate?: string | null;
  projectEndDate?: string | null;
}

export function ProjectGanttChart({
  tasks,
  projectStartDate,
  projectEndDate,
}: ProjectGanttChartProps) {
  // 过滤出有日期的任务并按开始日期排序
  const tasksWithDates = useMemo(() => {
    return tasks
      .filter(task => task.start_date && task.due_date)
      .map(task => ({
        ...task,
        startDate: parseISO(task.start_date!),
        endDate: parseISO(task.due_date!),
      }))
      .filter(task => isValid(task.startDate) && isValid(task.endDate))
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  }, [tasks]);

  // 计算时间范围
  const timeRange = useMemo(() => {
    const dates = tasksWithDates.flatMap(task => [task.startDate, task.endDate]);
    const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));

    // 如果有项目日期约束，使用项目日期
    const effectiveMinDate = projectStartDate && isValid(parseISO(projectStartDate))
      ? parseISO(projectStartDate)
      : minDate;

    const effectiveMaxDate = projectEndDate && isValid(parseISO(projectEndDate))
      ? parseISO(projectEndDate)
      : maxDate;

    // 添加 3 天 padding
    return {
      start: addDays(effectiveMinDate, -3),
      end: addDays(effectiveMaxDate, 3),
    };
  }, [tasksWithDates, projectStartDate, projectEndDate]);

  const totalDays = differenceInDays(timeRange.end, timeRange.start);

  // 计算任务条的位置和宽度
  const getTaskBarStyle = (task: typeof tasksWithDates[0]) => {
    const startOffset = differenceInDays(task.startDate, timeRange.start);
    const duration = differenceInDays(task.endDate, task.startDate) + 1;

    const leftPercent = (startOffset / totalDays) * 100;
    const widthPercent = (duration / totalDays) * 100;

    return {
      left: `${Math.max(0, leftPercent)}%`,
      width: `${Math.max(2, widthPercent)}%`,
    };
  };

  // 获取状态颜色
  const getStatusColor = (status: string | null | undefined) => {
    switch (status) {
      case 'done':
        return 'bg-emerald-500/80 border-emerald-400';
      case 'in_progress':
        return 'bg-sky-500/80 border-sky-400';
      case 'todo':
        return 'bg-slate-500/80 border-slate-400';
      case 'blocked':
        return 'bg-rose-500/80 border-rose-400';
      case 'pending':
        return 'bg-amber-500/80 border-amber-400';
      case 'planning':
        return 'bg-violet-500/80 border-violet-400';
      default:
        return 'bg-slate-500/80 border-slate-400';
    }
  };

  // 生成时间刻度
  const timeScale = useMemo(() => {
    const ticks: { date: Date; label: string; position: number }[] = [];
    const tickInterval = Math.max(1, Math.floor(totalDays / 8)); // 最多显示 8 个刻度

    for (let i = 0; i <= totalDays; i += tickInterval) {
      const date = addDays(timeRange.start, i);
      const position = (i / totalDays) * 100;
      const label = format(date, 'MM/dd', { locale: zhCN });
      ticks.push({ date, label, position });
    }

    return ticks;
  }, [timeRange, totalDays]);

  // 今天的位置
  const todayPosition = useMemo(() => {
    const today = new Date();
    if (today < timeRange.start || today > timeRange.end) return null;
    const daysFromStart = differenceInDays(today, timeRange.start);
    return (daysFromStart / totalDays) * 100;
  }, [timeRange, totalDays]);

  return (
    <Card className="bg-slate-800/50 border-slate-700/50 p-4">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-slate-200 mb-1">项目时间线</h3>
        <p className="text-sm text-slate-400">
          {tasksWithDates.length > 0
            ? `显示 ${tasksWithDates.length} 个有日期的任务（共 ${tasks.length} 个任务）`
            : `暂无有日期的任务（共 ${tasks.length} 个任务）`
          }
        </p>
      </div>

      {tasksWithDates.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="w-16 h-16 bg-slate-700/50 rounded-full flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h4 className="text-slate-300 font-medium mb-2">暂无时间线数据</h4>
          <p className="text-slate-500 text-sm max-w-md">
            为任务设置开始日期和结束日期，即可在此查看项目时间线视图
          </p>
          <div className="mt-4 text-xs text-slate-600 bg-slate-800/50 px-3 py-2 rounded">
            💡 提示：编辑任务时填写 "开始日期" 和 "结束日期"
          </div>
        </div>
      ) : null}

      {tasksWithDates.length > 0 && (
        <div className="space-y-3">
        {/* 时间刻度 */}
        <div className="relative h-8 border-b border-slate-700">
          {timeScale.map((tick, index) => (
            <div
              key={index}
              className="absolute top-0 h-full"
              style={{ left: `${tick.position}%` }}
            >
              <div className="w-px h-2 bg-slate-600" />
              <div className="text-xs text-slate-400 mt-1 transform -translate-x-1/2 whitespace-nowrap">
                {tick.label}
              </div>
            </div>
          ))}

          {/* 今天指示线 */}
          {todayPosition !== null && (
            <div
              className="absolute top-0 h-full w-0.5 bg-rose-400 z-10"
              style={{ left: `${todayPosition}%` }}
            >
              <div className="absolute -top-5 -left-2 text-xs text-rose-400 whitespace-nowrap">
                今天
              </div>
            </div>
          )}
        </div>

        {/* 任务列表 */}
        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
          {tasksWithDates.map((task) => {
            const barStyle = getTaskBarStyle(task);
            const isOverdue = task.endDate < new Date() && task.status !== 'done';

            return (
              <div key={task.id} className="flex items-center gap-3">
                {/* 任务名称 */}
                <div className="w-1/4 min-w-[200px] flex-shrink-0">
                  <div className="text-sm text-slate-200 truncate" title={task.name}>
                    {task.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {format(task.startDate, 'MM/dd', { locale: zhCN })} - {format(task.endDate, 'MM/dd', { locale: zhCN })}
                  </div>
                </div>

                {/* 时间线 */}
                <div className="flex-1 relative h-8 bg-slate-900/50 rounded">
                  {/* 任务条 */}
                  <div
                    className={`absolute top-1/2 transform -translate-y-1/2 h-6 rounded border ${getStatusColor(task.status)} ${
                      isOverdue ? 'opacity-90' : ''
                    }`}
                    style={barStyle}
                    title={`${task.name} (${format(task.startDate, 'MM/dd')} - ${format(task.endDate, 'MM/dd')})`}
                  >
                    {/* 优先级指示器 */}
                    {task.priority === 'urgent' && (
                      <div className="absolute -top-1 -right-1 w-2 h-2 bg-rose-400 rounded-full animate-pulse" />
                    )}
                  </div>

                  {/* 逾期指示 */}
                  {isOverdue && (
                    <div className="absolute right-0 top-1/2 transform -translate-y-1/2 text-xs text-rose-400 pr-2">
                      逾期
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}
    </Card>
  );
}
