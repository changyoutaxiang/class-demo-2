"use client";

import React, { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { format, differenceInDays, parseISO, isValid, addDays } from "date-fns";
import { zhCN } from "date-fns/locale";
import type { Task } from "@/types";
import { tasksToGanttTasks, getProjectTimeRange } from "@/lib/adapters/gantt-adapter";
import { calculateTaskDependencies } from "@/lib/utils/gantt-dependencies";
import { compareBaseline } from "@/lib/utils/gantt-baseline";
import type { BaselineData } from "@/lib/utils/gantt-baseline";
import { useGanttInteractions } from "@/hooks/kanban/useGanttInteractions";
import { ZoomControls, ZoomLevel, getZoomConfig } from "./ZoomControls";
import { GanttChartTask } from "./GanttChartTask";
import { GanttDependency } from "./GanttDependency";
import { GanttMilestone } from "./GanttMilestone";
import { GanttBaselineComparison } from "./GanttBaselineComparison";

// 任务状态类型 - 从数据库 schema 实际支持的状态
type TaskStatus = 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending';

interface ProjectGanttChartProps {
  tasks: Task[];
  projectStartDate?: string | null;
  projectEndDate?: string | null;
  projectId?: string;
  currentBaseline?: BaselineData;
}

export function ProjectGanttChart({
  tasks,
  projectStartDate,
  projectEndDate,
  projectId,
  currentBaseline,
}: ProjectGanttChartProps) {
  // 缩放状态
  const [zoom, setZoom] = useState<ZoomLevel>('week');
  // 依赖关系显示状态
  const [showDependencies, setShowDependencies] = useState(true);
  // 关键路径显示状态
  const [showCriticalPath, setShowCriticalPath] = useState(true);
  // 基线显示状态
  const [internalBaseline, setInternalBaseline] = useState<BaselineData | undefined>(undefined);
  const [showBaseline, setShowBaseline] = useState(false);

  // 使用传入的基线或内部基线状态
  const activeBaseline = currentBaseline || internalBaseline;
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

  // 计算依赖关系
  const { taskDependencyInfo, hasCircularDependency } = useMemo(() => {
    return calculateTaskDependencies(ganttTasks);
  }, [ganttTasks]);

  // 计算基线比较
  const baselineComparisons = useMemo(() => {
    if (!showBaseline || !activeBaseline) {
      return new Map();
    }
    return compareBaseline(ganttTasks, activeBaseline);
  }, [ganttTasks, activeBaseline, showBaseline]);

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

  return (
    <Card className="bg-slate-800/50 border-slate-700/50 p-4">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-200 mb-1">项目时间线</h3>
          <p className="text-sm text-slate-400">
            {tasksWithDates.length > 0
              ? `显示 ${tasksWithDates.length} 个有日期的任务（共 ${tasks.length} 个任务）`
              : `暂无有日期的任务（共 ${tasks.length} 个任务）`
            }
          </p>
          {/* 环形依赖警告 */}
          {hasCircularDependency && (
            <p className="text-sm text-rose-400 mt-1">
              ⚠️ 检测到环形依赖，请检查任务依赖关系
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* 依赖关系切换 */}
          <Button
            variant={showDependencies ? "default" : "outline"}
            size="sm"
            onClick={() => setShowDependencies(!showDependencies)}
            className="text-xs text-slate-200 border-slate-600 hover:border-slate-400 hover:bg-slate-700/50"
          >
            <svg
              className="w-4 h-4 mr-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
              />
            </svg>
            依赖关系
          </Button>
          {/* 关键路径切换 */}
          <Button
            variant={showCriticalPath ? "default" : "outline"}
            size="sm"
            onClick={() => setShowCriticalPath(!showCriticalPath)}
            className="text-xs text-slate-200 border-slate-600 hover:border-slate-400 hover:bg-slate-700/50"
          >
            <svg
              className="w-4 h-4 mr-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
            关键路径
          </Button>
          {/* 基线切换 */}
          <Button
            variant={showBaseline ? "default" : "outline"}
            size="sm"
            onClick={() => setShowBaseline(!showBaseline)}
            disabled={!activeBaseline}
            className="text-xs text-slate-200 border-slate-600 hover:border-slate-400 hover:bg-slate-700/50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg
              className="w-4 h-4 mr-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
            基线
          </Button>
          {/* 缩放控制 */}
          <ZoomControls
            currentZoom={zoom}
            onZoomChange={setZoom}
            className="flex-shrink-0"
          />
        </div>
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
            {/* 依赖关系箭头（背景层） */}
            <GanttDependency
              tasks={ganttTasks}
              timeRange={timeRange}
              taskRowHeight={TASK_ROW_HEIGHT}
              containerWidth={zoomConfig.pixelsPerDay * totalDays}
              showDependencies={showDependencies}
            />

            {/* 任务和里程碑列表 */}
            <div className="space-y-1 relative z-10">
              {tasksWithDates.map((task, index) => {
                const top = index * TASK_ROW_HEIGHT;

                // 渲染里程碑
                if (task.type === 'milestone') {
                  const isTaskCritical = showCriticalPath && taskDependencyInfo.get(task.id)?.isCritical;
                  const baselineComparison = showBaseline ? baselineComparisons.get(task.id) : undefined;
                  return (
                    <div
                      key={task.id}
                      className="relative"
                      style={{ height: TASK_ROW_HEIGHT }}
                    >
                      {/* 基线比较 */}
                      <GanttBaselineComparison
                        task={task}
                        timeRange={timeRange}
                        totalDays={totalDays}
                        baseline={activeBaseline}
                        comparison={baselineComparison}
                      />
                      <GanttMilestone
                        task={task}
                        timeRange={timeRange}
                        totalDays={totalDays}
                        isCritical={isTaskCritical}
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
                const isTaskCritical = showCriticalPath && taskDependencyInfo.get(task.id)?.isCritical;
                const baselineComparison = showBaseline ? baselineComparisons.get(task.id) : undefined;
                return (
                  <div key={task.id} className="relative" style={{ height: TASK_ROW_HEIGHT }}>
                    {/* 基线比较 */}
                    <GanttBaselineComparison
                      task={task}
                      timeRange={timeRange}
                      totalDays={totalDays}
                      baseline={activeBaseline}
                      comparison={baselineComparison}
                    />
                    <GanttChartTask
                      task={task}
                      timeRange={timeRange}
                      zoom={zoom}
                      isCritical={isTaskCritical}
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
