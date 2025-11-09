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
import Gantt from 'frappe-gantt';

// 类型别名 - 使用 frappe-gantt 内置类型
type ViewMode = 'Day' | 'Week' | 'Month';

interface FrappeGanttChartProps {
  tasks: Task[];
  projectId?: string; // 保留字段，未来可能用于项目特定配置
  onTaskChange?: (taskId: string, changes: { start_date: string; end_date: string }) => void;
  onProgressChange?: (taskId: string, progress: number) => void;
}

export function FrappeGanttChart({
  tasks,
  projectId: _projectId, // 使用下划线前缀表示未使用
  onTaskChange,
  onProgressChange,
}: FrappeGanttChartProps) {
  const ganttContainerRef = useRef<HTMLDivElement>(null);
  const ganttInstanceRef = useRef<any>(null);
  const isMountedRef = useRef(true);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('Week');

  // 组件卸载时标记为未挂载
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 验证任务日期的有效性
  const isTaskValid = useCallback((task: Task): boolean => {
    // 注意：数据库中使用 due_date 字段作为结束日期（对应甘特图的 end_date）
    return Boolean(
      task.start_date &&
      task.due_date &&
      isValid(parseISO(task.start_date)) &&
      isValid(parseISO(task.due_date))
    );
  }, []);

  // 转换单个任务为 Gantt 格式
  const convertTaskToGantt = useCallback((task: Task): Gantt.Task | null => {
    if (!isTaskValid(task)) {
      return null;
    }

    // 计算任务进度
    const progress = task.progress || 0;

    // 根据状态和优先级组合设置自定义样式类
    // 注意：frappe-gantt 的 custom_class 不支持空格分隔的多个类名
    const status = task.status || 'todo';
    const statusClass = {
      'done': 'gantt-task-done',
      'in_progress': 'gantt-task-in-progress',
      'blocked': 'gantt-task-blocked',
      'todo': 'gantt-task-todo',
      'planning': 'gantt-task-default',
      'pending': 'gantt-task-default',
    }[status] || 'gantt-task-default';

    // 优先级样式（使用下划线连接）
    const priority = task.priority || 'medium';
    const priorityClass = {
      'urgent': 'urgent',
      'high': 'high',
      'medium': 'medium',
      'low': 'low',
    }[priority] || 'medium';

    // 组合类名（使用下划线而不是空格）
    const customClass = priorityClass === 'medium'
      ? statusClass
      : `${statusClass}_${priorityClass}`;

    return {
      id: task.id,
      name: task.name,
      start: task.start_date!,  // 使用数据库的 start_date 字段
      end: task.due_date!,      // 使用数据库的 due_date 字段作为 end_date
      progress,
      custom_class: customClass,
    };
  }, [isTaskValid]);

  // 转换任务数据为 frappe-gantt 格式（使用 useMemo 缓存）
  const ganttTasks = useMemo<Gantt.Task[]>(() => {
    return tasks
      .map(convertTaskToGantt)
      .filter((task): task is Gantt.Task => task !== null);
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

  // 调试信息
  useEffect(() => {
    console.log('=== 甘特图调试信息 ===');
    console.log('总任务数量:', tasks.length);
    console.log('有效任务数量:', ganttTasks.length);
    console.log('原始任务示例:', tasks.slice(0, 3));
    console.log('甘特图任务示例:', ganttTasks.slice(0, 3));
    console.log('=========================');
  }, [tasks, ganttTasks]);

  // 初始化 frappe-gantt
  useEffect(() => {
    let retryCount = 0;
    const maxRetries = 10; // 增加重试次数
    let isInitializing = false;

    const initGantt = async () => {
      // 防止并发初始化
      if (isInitializing) {
        console.log('甘特图正在初始化中，跳过本次调用');
        return;
      }
      isInitializing = true;

      console.log('=== 开始初始化甘特图 (尝试 ' + (retryCount + 1) + '/' + maxRetries + ') ===');
      console.log('容器是否存在:', !!ganttContainerRef.current);
      console.log('任务数据:', ganttTasks.length, '个任务');
      console.log('是否在客户端:', typeof window !== 'undefined');
      console.log('DOM readyState:', typeof document !== 'undefined' ? document.readyState : 'N/A');

      // 检查是否在客户端环境
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        console.log('服务端环境，跳过甘特图初始化');
        isInitializing = false;
        return;
      }

      // 等待 DOM 完全加载
      if (document.readyState === 'loading') {
        console.log('DOM 正在加载，等待 DOMContentLoaded 事件');
        const handleDOMReady = () => {
          document.removeEventListener('DOMContentLoaded', handleDOMReady);
          setTimeout(initGantt, 100);
        };
        document.addEventListener('DOMContentLoaded', handleDOMReady);
        isInitializing = false;
        return;
      }

      // 检查容器是否存在
      if (!ganttContainerRef.current) {
        retryCount++;
        console.warn('甘特图容器不存在，第', retryCount, '次尝试');
        isInitializing = false;

        if (retryCount < maxRetries) {
          // 等待更长时间后重试
          setTimeout(() => {
            initGantt();
          }, 500);
          return;
        } else {
          console.error('甘特图容器多次不存在，放弃初始化');
          if (isMountedRef.current) {
            setError('甘特图容器加载失败，请刷新页面重试');
            setIsLoading(false);
          }
          return;
        }
      }

      // 等待一帧渲染
      await new Promise(resolve => requestAnimationFrame(resolve));

      // 检查容器是否可见或有尺寸
      const container = ganttContainerRef.current;
      let rect;
      try {
        rect = container.getBoundingClientRect();
        console.log('容器尺寸:', rect.width, 'x', rect.height);
      } catch (e) {
        console.error('获取容器尺寸失败:', e);
        isInitializing = false;
        return;
      }

      if (rect.width === 0 || rect.height === 0) {
        retryCount++;
        console.warn('甘特图容器尺寸为0，第', retryCount, '次尝试，尺寸:', rect);
        isInitializing = false;

        if (retryCount < maxRetries) {
          setTimeout(() => {
            initGantt();
          }, 500);
          return;
        } else {
          console.error('甘特图容器尺寸为0，放弃初始化');
          if (isMountedRef.current) {
            setIsLoading(false);
          }
          return;
        }
      }

      try {
        console.log('设置加载状态为 true');
        setIsLoading(true);
        setError(null);

        // 检查是否有有效任务
        if (ganttTasks.length === 0) {
          console.log('没有有效任务，显示空状态');
          if (isMountedRef.current) {
            setIsLoading(false);
          }
          isInitializing = false;
          return;
        }

        console.log('开始清理旧实例');
        // 清理之前的实例
        if (ganttInstanceRef.current) {
          try {
            console.log('调用 clear() 方法');
            ganttInstanceRef.current.clear();
          } catch (e) {
            console.warn('清理旧实例失败:', e);
          }
          ganttInstanceRef.current = null;
        }

        // 再次检查容器和组件是否已卸载
        if (!ganttContainerRef.current || !isMountedRef.current) {
          console.warn('容器或组件已卸载');
          if (isMountedRef.current) {
            setIsLoading(false);
          }
          isInitializing = false;
          return;
        }

        console.log('开始创建甘特图实例...');
        console.log('甘特图任务数据:', JSON.stringify(ganttTasks.slice(0, 1), null, 2));

        // 创建新的甘特图实例
        const gantt = new (Gantt as any)(
          ganttContainerRef.current,
          ganttTasks,
          {
            view_mode: viewMode,
            date_format: 'YYYY-MM-DD',
            custom_popup_html: null,
            on_click: (task: Gantt.Task) => {
              console.log('点击任务:', task);
            },
            on_date_change: (task: Gantt.Task, start: Date, end: Date) => {
              console.log('日期变更:', task.id, start, end);
              debouncedTaskChange(task.id!, {
                start_date: format(start, 'yyyy-MM-dd'),
                end_date: format(end, 'yyyy-MM-dd'),
              });
            },
            on_progress_change: (task: Gantt.Task, progress: number) => {
              console.log('进度变更:', task.id, progress);
              debouncedProgressChange(task.id!, progress);
            },
          }
        );

        ganttInstanceRef.current = gantt;
        console.log('✅ 甘特图实例创建成功');
        isInitializing = false;

        // 延迟一下再设置为完成加载，让甘特图有时间渲染
        setTimeout(() => {
          console.log('✅ 设置加载状态为 false');
          if (isMountedRef.current) {
            setIsLoading(false);
          }
        }, 800);

      } catch (error) {
        console.error('❌ 初始化甘特图失败:', error);
        isInitializing = false;
        if (isMountedRef.current) {
          setError(`甘特图加载失败: ${error instanceof Error ? error.message : '未知错误'}`);
          setIsLoading(false);
        }
      }
    };

    // 等待页面完全加载后再初始化
    if (document.readyState === 'complete') {
      setTimeout(() => {
        initGantt();
      }, 1000); // 增加到1000ms
    } else {
      window.addEventListener('load', () => {
        setTimeout(() => {
          initGantt();
        }, 1000);
      });
    }

    // 清理函数
    return () => {
      console.log('清理甘特图实例');
      if (ganttInstanceRef.current) {
        try {
          ganttInstanceRef.current.clear();
        } catch (e) {
          console.warn('清理实例失败:', e);
        }
        ganttInstanceRef.current = null;
      }
      // 清理防抖函数
      debouncedTaskChange.cancel();
      debouncedProgressChange.cancel();
    };
  }, [ganttTasks, viewMode, debouncedTaskChange, debouncedProgressChange]);

  // 处理视图模式切换
  const handleViewModeChange = useCallback((mode: ViewMode) => {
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

              .gantt-task-default .bar {
                fill: rgb(148 163 184 / 0.2);
                stroke: rgb(148 163 184);
              }

              /* 优先级样式 - 使用下划线连接的类名 */
              .gantt-task-done_urgent .bar,
              .gantt-task-in-progress_urgent .bar,
              .gantt-task-blocked_urgent .bar,
              .gantt-task-todo_urgent .bar,
              .gantt-task-default_urgent .bar {
                filter: drop-shadow(0 0 4px rgb(244 63 94 / 0.6));
              }

              .gantt-task-done_high .bar,
              .gantt-task-in-progress_high .bar,
              .gantt-task-blocked_high .bar,
              .gantt-task-todo_high .bar,
              .gantt-task-default_high .bar {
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
