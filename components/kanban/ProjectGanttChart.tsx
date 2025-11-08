"use client";

import React, { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, differenceInDays, parseISO, isValid, addDays } from "date-fns";
import { zhCN } from "date-fns/locale";
import { Info, ChevronDown, ChevronUp } from "lucide-react";
import type { Task } from "@/types";
import { tasksToGanttTasks, getProjectTimeRange } from "@/lib/adapters/gantt-adapter";
import { useGanttInteractions } from "@/hooks/kanban/useGanttInteractions";
import { ZoomControls, ZoomLevel, getZoomConfig } from "./ZoomControls";
import { GanttChartTask } from "./GanttChartTask";
import { GanttMilestone } from "./GanttMilestone";
import {
  calculateProjectProgress,
  getHealthIcon,
  getHealthLabel,
} from "@/lib/utils/gantt-progress";

// 任务状态类型 - 从数据库 schema 实际支持的状态
type TaskStatus = 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';

interface ProjectGanttChartProps {
  tasks: Task[];
  projectStartDate?: string | null;
  projectEndDate?: string | null;
  projectId?: string;
}

export function ProjectGanttChart({
  tasks,
  projectStartDate,
  projectEndDate,
  projectId,
}: ProjectGanttChartProps) {
  // 缩放状态
  const [zoom, setZoom] = useState<ZoomLevel>('week');
  // 图例显示状态
  const [showLegend, setShowLegend] = useState(false);
  // 任务行高度
  const TASK_ROW_HEIGHT = 48;

  // 使用数据适配器转换任务
  const ganttTasks = useMemo(() => {
    return tasksToGanttTasks(tasks);
  }, [tasks]);

  // 过滤出有日期的任务并按开始日期排序
  const tasksWithDates = useMemo(() => {
    return ganttTasks
      .filter(task => isValid(task.start) && isValid(task.end))
      .sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [ganttTasks]);

  // 计算时间范围
  const timeRange = useMemo(() => {
    // 如果有任务，使用适配器的范围计算
    if (tasksWithDates.length > 0) {
      const effectiveRange = getProjectTimeRange(tasksWithDates);

      // 如果有项目日期约束，使用项目日期
      const effectiveMinDate = projectStartDate && isValid(parseISO(projectStartDate))
        ? parseISO(projectStartDate)
        : effectiveRange.start;

      const effectiveMaxDate = projectEndDate && isValid(parseISO(projectEndDate))
        ? parseISO(projectEndDate)
        : effectiveRange.end;

      // 添加 3 天 padding
      return {
        start: addDays(effectiveMinDate, -3),
        end: addDays(effectiveMaxDate, 3),
      };
    }

    // 没有任务时的默认范围
    const now = new Date();
    return {
      start: addDays(now, -7),
      end: addDays(now, 30),
    };
  }, [tasksWithDates, projectStartDate, projectEndDate]);

  const totalDays = differenceInDays(timeRange.end, timeRange.start);

  // 获取当前缩放配置
  const zoomConfig = getZoomConfig(zoom);

  // 拖拽交互Hook
  const {
    isDragging,
    dragPreview,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
  } = useGanttInteractions({
    tasks,
    projectId: projectId || '',
    projectStartDate,
    projectEndDate,
  });

  // 生成时间刻度
  const timeScale = useMemo(() => {
    const ticks: { date: Date; label: string; position: number }[] = [];
    const tickInterval = Math.max(1, Math.floor(totalDays / 8)); // 最多显示 8 个刻度

    for (let i = 0; i <= totalDays; i += tickInterval) {
      const date = addDays(timeRange.start, i);
      const position = (i / totalDays) * 100;
      let label: string;

      switch (zoom) {
        case 'day':
          label = format(date, 'MM/dd', { locale: zhCN });
          break;
        case 'week':
          const weekNumber = Math.ceil(date.getDate() / 7);
          label = `W${weekNumber}`;
          break;
        case 'month':
          label = format(date, 'yyyy/MM', { locale: zhCN });
          break;
        default:
          label = format(date, 'MM/dd', { locale: zhCN });
      }

      ticks.push({ date, label, position });
    }

    return ticks;
  }, [timeRange, totalDays, zoom]);

  // 今天的位置
  const todayPosition = useMemo(() => {
    const today = new Date();
    if (today < timeRange.start || today > timeRange.end) return null;
    const daysFromStart = differenceInDays(today, timeRange.start);
    return (daysFromStart / totalDays) * 100;
  }, [timeRange, totalDays]);

  // 计算项目整体进度
  const projectProgress = useMemo(() => {
    if (tasksWithDates.length === 0) {
      return null;
    }
    return calculateProjectProgress(tasksWithDates);
  }, [tasksWithDates]);

  // 计算延期任务数量
  const delayedTasksCount = useMemo(() => {
    return tasksWithDates.filter(task => {
      if (task.status === 'done') return false;
      const progress = calculateProjectProgress([task]);
      return progress && progress.health === 'at-risk';
    }).length;
  }, [tasksWithDates]);

  return (
    <Card className="bg-slate-800/50 border-slate-700/50 p-4">
      <div className="mb-4 space-y-3">
        {/* 标题和控制 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-slate-200">项目时间线</h3>
            {projectProgress && (
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-slate-700/50 border-slate-600">
                  实际: {projectProgress.actualProgress}%
                </Badge>
                <Badge variant="outline" className="bg-slate-700/50 border-slate-600">
                  计划: {projectProgress.plannedProgress}%
                </Badge>
                <Badge
                  variant="outline"
                  className={`${
                    projectProgress.health === 'healthy'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : projectProgress.health === 'warning'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                  }`}
                >
                  {getHealthIcon(projectProgress.health)} {getHealthLabel(projectProgress.health)}
                </Badge>
                {delayedTasksCount > 0 && (
                  <Badge variant="outline" className="bg-rose-500/10 border-rose-500/30 text-rose-400">
                    {delayedTasksCount} 个任务延期
                  </Badge>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* 图例按钮 */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowLegend(!showLegend)}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              <Info className="h-4 w-4 mr-1" />
              图例
              {showLegend ? <ChevronUp className="h-3 w-3 ml-1" /> : <ChevronDown className="h-3 w-3 ml-1" />}
            </Button>
            {/* 缩放控制 */}
            <ZoomControls
              currentZoom={zoom}
              onZoomChange={setZoom}
              className="flex-shrink-0"
            />
          </div>
        </div>

        {/* 任务统计 */}
        <p className="text-sm text-slate-400">
          {tasksWithDates.length > 0
            ? `显示 ${tasksWithDates.length} 个有日期的任务（共 ${tasks.length} 个任务）`
            : `暂无有日期的任务（共 ${tasks.length} 个任务）`
          }
        </p>

        {/* 图例说明 */}
        {showLegend && (
          <div className="bg-slate-700/30 border border-slate-600/50 rounded-lg p-4">
            <div className="grid grid-cols-2 gap-4">
              {/* 左列：进度条说明 */}
              <div className="space-y-3">
                <div className="text-sm font-medium text-slate-300">进度条说明</div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-4 bg-slate-600 rounded relative overflow-hidden">
                      <div className="absolute left-0 top-0 bottom-0 w-3/5 bg-white/15 border-r border-white/30" />
                      <div className="absolute left-0 top-0 bottom-0 w-2/5 bg-white/40" />
                    </div>
                    <span className="text-xs text-slate-400">浅色 = 计划进度，深色 = 实际进度</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-4 bg-slate-600 rounded relative overflow-hidden">
                      <div className="absolute left-0 top-0 bottom-0 w-4/5 bg-white/15 border-r border-white/30" />
                      <div className="absolute left-0 top-0 bottom-0 w-full bg-white/40" />
                    </div>
                    <span className="text-xs text-slate-400">实际 &gt; 计划 = 提前于计划</span>
                  </div>
                </div>
              </div>

              {/* 右列：健康度说明 */}
              <div className="space-y-3">
                <div className="text-sm font-medium text-slate-300">健康度指标</div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded border-2 border-emerald-400/60" />
                    <span className="text-xs text-slate-400">🟢 健康：实际 &ge; 计划</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded border-2 border-amber-400/60" />
                    <span className="text-xs text-slate-400">🟡 警告：落后 0-10%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded border-2 border-rose-400/60" />
                    <span className="text-xs text-slate-400">🔴 风险：落后 &gt; 10%</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-600/50 text-xs text-slate-500">
              💡 提示：将鼠标悬停在任务条上查看详细进度对比
            </div>
          </div>
        )}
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

          {/* 任务列表容器 */}
          <div className="relative max-h-[500px] overflow-y-auto pr-2">
            {/* 任务和里程碑列表 */}
            <div className="space-y-1 relative z-10">
              {tasksWithDates.map((task, index) => {
                const top = index * TASK_ROW_HEIGHT;

                // 渲染里程碑
                if (task.type === 'milestone') {
                  return (
                    <div
                      key={task.id}
                      className="relative"
                      style={{ height: TASK_ROW_HEIGHT }}
                    >
                      <GanttMilestone
                        task={task}
                        timeRange={timeRange}
                        totalDays={totalDays}
                        className="absolute left-0 top-1/2 -translate-y-1/2"
                      />
                      {/* 里程碑名称标签 */}
                      <div
                        className="absolute left-0 text-xs text-slate-400 pl-6"
                        style={{ top: '50%' }}
                      >
                        {task.name}
                      </div>
                    </div>
                  );
                }

                // 渲染普通任务
                return (
                  <div key={task.id} className="relative" style={{ height: TASK_ROW_HEIGHT }}>
                    <GanttChartTask
                      task={task}
                      timeRange={timeRange}
                      zoom={zoom}
                      isDragging={isDragging}
                      dragPreview={dragPreview}
                      onDragStart={handleDragStart}
                      onDragMove={(task, deltaDays) =>
                        handleDragMove(task, deltaDays, timeRange, true)
                      }
                      onDragEnd={handleDragEnd}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* 拖拽提示 */}
          {isDragging && (
            <div className="fixed bottom-4 right-4 bg-slate-800 border border-slate-600 rounded-lg p-3 shadow-lg">
              <p className="text-sm text-slate-300">
                拖拽任务条调整时间 | 释放确认更改
              </p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
