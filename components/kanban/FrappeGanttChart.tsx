"use client";

import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, GanttChart, AlertCircle } from "lucide-react";
import type { Task } from "@/types";
import { format, parseISO, isValid } from "date-fns";
import { debounce } from "lodash";

// 动态导入 frappe-gantt 以避免 SSR 问题
type GanttModule = typeof import('frappe-gantt');
let Gantt: GanttModule['default'] | null = null;

interface FrappeGanttChartProps {
  tasks: Task[];
  projectId?: string;
  onTaskChange?: (taskId: string, changes: { start_date: string; end_date: string }) => void;
  onProgressChange?: (taskId: string, progress: number) => void;
}

// FrappeGantt 任务格式
interface GanttTask {
  id: string;
  name: string;
  start: string;
  end: string;
  progress: number;
  dependencies?: string;
  custom_class?: string;
}

// FrappeGantt 实例接口
interface GanttInstance {
  clear(): void;
  change_view_mode(mode: 'Day' | 'Week' | 'Month'): void;
  refresh(tasks?: GanttTask[]): void;
}

// FrappeGantt 任务对象
interface FrappeGanttTask extends GanttTask {
  _start: Date;
  _end: Date;
  _duration: number;
}

export function FrappeGanttChart({
  tasks,
  projectId,
  onTaskChange,
  onProgressChange,
}: FrappeGanttChartProps) {
  const ganttContainerRef = useRef<HTMLDivElement>(null);
  const ganttInstanceRef = useRef<GanttInstance | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'Day' | 'Week' | 'Month'>('Week');

  // 验证任务日期的有效性
  const isTaskValid = useCallback((task: Task): boolean => {
    return Boolean(
      task.start_date &&
      task.end_date &&
      isValid(parseISO(task.start_date)) &&
      isValid(parseISO(task.end_date))
    );
  }, []);

  // 转换单个任务为 Gantt 格式
  const convertTaskToGantt = useCallback((task: Task): GanttTask | null => {
    if (!isTaskValid(task)) {
      return null;
    }

    // 计算任务进度
    const progress = task.progress || 0;

    // 根据状态设置自定义样式类
    let customClass = '';
    switch (task.status) {
      case 'done':
        customClass = 'gantt-task-done';
        break;
      case 'in_progress':
        customClass = 'gantt-task-in-progress';
        break;
      case 'blocked':
        customClass = 'gantt-task-blocked';
        break;
      case 'todo':
        customClass = 'gantt-task-todo';
        break;
      default:
        customClass = 'gantt-task-default';
    }

    // 优先级样式
    if (task.priority === 'urgent') {
      customClass += ' gantt-task-urgent';
    } else if (task.priority === 'high') {
      customClass += ' gantt-task-high';
    }

    return {
      id: task.id,
      name: task.name,
      start: task.start_date!,
      end: task.end_date!,
      progress,
      custom_class: customClass,
    };
  }, [isTaskValid]);

  // 转换任务数据为 frappe-gantt 格式（使用 useMemo 缓存）
  const ganttTasks = useMemo<GanttTask[]>(() => {
    return tasks
      .map(convertTaskToGantt)
      .filter((task): task is GanttTask => task !== null);
  }, [tasks, convertTaskToGantt]);

  // 防抖的回调函数
  const debouncedTaskChange = useMemo(
    () => debounce(onTaskChange || (() => {}), 500),
    [onTaskChange]
  );

  const debouncedProgressChange = useMemo(
    () => debounce(onProgressChange || (() => {}), 500),
    [onProgressChange]
  );

  // 初始化 frappe-gantt
  useEffect(() => {
    const initGantt = async () => {
      if (!ganttContainerRef.current) return;

      try {
        setIsLoading(true);
        setError(null);

        // 动态导入 frappe-gantt（带重试机制）
        const loadGantt = async (retryCount = 0) => {
          try {
            const GanttModule: GanttModule = await import('frappe-gantt');
            Gantt = GanttModule.default || GanttModule;
            return Gantt;
          } catch (loadError) {
            if (retryCount < 3) {
              console.log(`重试加载甘特图 (${retryCount + 1}/3)`);
              await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1)));
              return loadGantt(retryCount + 1);
            }
            throw loadError;
          }
        };

        const GanttClass = await loadGantt();

        if (ganttTasks.length === 0) {
          setIsLoading(false);
          return;
        }

        // 清理之前的实例
        if (ganttInstanceRef.current) {
          ganttInstanceRef.current.clear();
          ganttInstanceRef.current = null;
        }

        // 创建新的甘特图实例
        const gantt = new Gantt(ganttContainerRef.current, ganttTasks, {
          view_mode: viewMode,
          date_format: 'YYYY-MM-DD',
          custom_popup_html: null,
          on_click: (task: FrappeGanttTask) => {
            console.log('点击任务:', task);
            // 可以在这里添加点击处理逻辑
          },
          on_date_change: (task: FrappeGanttTask, start: Date, end: Date) => {
            console.log('日期变更:', task.id, start, end);
            debouncedTaskChange(task.id, {
              start_date: format(start, 'yyyy-MM-dd'),
              end_date: format(end, 'yyyy-MM-dd'),
            });
          },
          on_progress_change: (task: FrappeGanttTask, progress: number) => {
            console.log('进度变更:', task.id, progress);
            debouncedProgressChange(task.id, progress);
          },
        });

        ganttInstanceRef.current = gantt;
        setIsLoading(false);
      } catch (error) {
        console.error('初始化甘特图失败:', error);
        setError('甘特图加载失败，请刷新重试');
        setIsLoading(false);
      }
    };

    initGantt();

    // 清理函数 - 使用 ref 避免内存泄漏
    return () => {
      if (ganttInstanceRef.current) {
        ganttInstanceRef.current.clear();
        ganttInstanceRef.current = null;
      }
      // 清理防抖函数
      debouncedTaskChange.cancel();
      debouncedProgressChange.cancel();
    };
  }, [ganttTasks, viewMode, debouncedTaskChange, debouncedProgressChange]);

  // 处理视图模式切换
  const handleViewModeChange = useCallback((mode: 'Day' | 'Week' | 'Month') => {
    setViewMode(mode);
    if (ganttInstanceRef.current) {
      ganttInstanceRef.current.change_view_mode(mode);
    }
  }, []);

  // 过滤后的任务数量
  const totalTasks = tasks.length;
  const tasksWithDates = ganttTasks.length;

  return (
    <Card className="bg-slate-800/50 border-slate-700/50 shadow-none">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <GanttChart className="size-5 text-slate-300" />
          <CardTitle className="text-slate-200">项目时间线</CardTitle>
          <Badge variant="outline" className="bg-slate-700/50 border-slate-600 text-slate-300">
            {tasksWithDates} / {totalTasks} 个任务
          </Badge>
        </div>

        {/* 视图控制按钮组 */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-700/30 rounded-lg p-1 border border-slate-600/50">
            <Button
              variant={viewMode === 'Day' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => handleViewModeChange('Day')}
              className="h-8 px-3 text-xs"
            >
              日
            </Button>
            <Button
              variant={viewMode === 'Week' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => handleViewModeChange('Week')}
              className="h-8 px-3 text-xs"
            >
              周
            </Button>
            <Button
              variant={viewMode === 'Month' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => handleViewModeChange('Month')}
              className="h-8 px-3 text-xs"
            >
              月
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center h-72">
            <div className="flex items-center gap-2 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>加载甘特图...</span>
            </div>
          </div>
        ) : tasksWithDates === 0 ? (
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
        ) : (
          <>
            {/* 甘特图容器 */}
            <div className="gantt-container-wrapper">
              <div
                ref={ganttContainerRef}
                className="gantt-container overflow-x-auto"
                style={{ minHeight: '400px' }}
                role="region"
                aria-label="项目甘特图"
                tabIndex={0}
              >
                <span className="sr-only">
                  包含 {ganttTasks.length} 个任务的甘特图视图
                </span>
              </div>
            </div>

            {/* 图例说明 */}
            <div className="mt-4 bg-slate-700/30 border border-slate-600/50 rounded-lg p-4">
              <div className="text-sm font-medium text-slate-300 mb-2">任务状态说明</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-3 rounded bg-blue-500/20 border-l-2 border-blue-500" />
                  <span className="text-xs text-slate-400">未开始 (Todo)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-3 rounded bg-emerald-500/20 border-l-2 border-emerald-500" />
                  <span className="text-xs text-slate-400">进行中 (In Progress)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-3 rounded bg-slate-400/20 border-l-2 border-slate-400" />
                  <span className="text-xs text-slate-400">已完成 (Done)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-3 rounded bg-rose-500/20 border-l-2 border-rose-500" />
                  <span className="text-xs text-slate-400">阻塞 (Blocked)</span>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-600/50 text-xs text-slate-500">
                💡 提示：可拖拽任务条调整时间，拖拽右侧调整条可修改进度
              </div>
            </div>

            {/* 添加样式 */}
            <style jsx global>{`
              .gantt-container {
                background: transparent;
              }

              .gantt {
                --primary: 148 163 184;
                --light: 51 65 85;
                --dark: 30 41 59;
              }

              .gantt .bar {
                filter: none;
                fill: rgb(var(--primary) / 0.3);
                stroke: rgb(var(--primary));
                stroke-width: 2;
              }

              .gantt .bar-progress {
                fill: rgb(var(--primary) / 0.5);
              }

              .gantt .bar-today {
                fill: rgba(56, 189, 248, 0.3);
              }

              .gantt .grid-header {
                fill: rgb(var(--dark));
                stroke: rgb(var(--light));
              }

              .gantt .grid-row {
                fill: transparent;
              }

              .gantt .grid-row:nth-child(even) {
                fill: rgb(var(--dark) / 0.3);
              }

              .gantt .today-highlight {
                fill: rgba(56, 189, 248, 0.1);
              }

              .gantt .bar-label {
                fill: rgb(203 213 225);
                font-size: 12px;
              }

              /* 任务状态样式 */
              .gantt-task-done .bar {
                fill: rgb(148 163 184 / 0.3);
                stroke: rgb(148 163 184);
              }

              .gantt-task-in-progress .bar {
                fill: rgb(16 185 129 / 0.3);
                stroke: rgb(16 185 129);
              }

              .gantt-task-blocked .bar {
                fill: rgb(244 63 94 / 0.3);
                stroke: rgb(244 63 94);
              }

              .gantt-task-todo .bar {
                fill: rgb(59 130 246 / 0.3);
                stroke: rgb(59 130 246);
              }

              /* 优先级样式 */
              .gantt-task-urgent .bar {
                filter: drop-shadow(0 0 4px rgb(244 63 94 / 0.6));
              }

              .gantt-task-high .bar {
                filter: drop-shadow(0 0 2px rgb(251 146 60 / 0.6));
              }

              .gantt .bar-handle {
                fill: rgb(148 163 184);
              }

              .gantt .bar-wrapper:hover .bar {
                filter: brightness(1.2);
              }
            `}</style>
          </>
        )}
      </CardContent>
    </Card>
  );
}
