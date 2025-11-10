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

// ✅ 修复1: 使用动态导入处理ESM模块
let Gantt: any = null;
let isGanttLoaded = false;
let ganttPromise: Promise<any> | null = null;

// ✅ 修复2: 动态加载frappe-gantt模块
const loadGanttModule = async () => {
  if (!ganttPromise) {
    ganttPromise = (async () => {
      try {
        // 动态导入ESM模块
        const module = await import('frappe-gantt');
        isGanttLoaded = true;
        return module.default || module;
      } catch (error) {
        console.error('❌ 加载frappe-gantt模块失败:', error);
        throw error;
      }
    })();
  }
  return ganttPromise;
};

// 类型别名 - 使用 frappe-gantt 内置类型
type ViewMode = 'Day' | 'Week' | 'Month';

// ✅ 定义甘特图任务类型（替代Gantt.Task）
interface GanttTaskType {
  id: string;
  name: string;
  start: string;
  end: string;
  progress: number;
  custom_class?: string;
}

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
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('Week');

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
  const convertTaskToGantt = useCallback((task: Task): GanttTaskType | null => {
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
  const ganttTasks = useMemo<GanttTaskType[]>(() => {
    return tasks
      .map(convertTaskToGantt)
      .filter((task): task is GanttTaskType => task !== null);
  }, [tasks, convertTaskToGantt]);

  // 防抖的回调函数 - 使用useRef保持引用稳定
  const debouncedTaskChangeRef = useRef<any>(null);
  const debouncedProgressChangeRef = useRef<any>(null);

  // 初始化防抖函数
  useEffect(() => {
    debouncedTaskChangeRef.current = debounce(onTaskChange || (() => {}), 500);
    debouncedProgressChangeRef.current = debounce(onProgressChange || (() => {}), 500);

    return () => {
      debouncedTaskChangeRef.current?.cancel();
      debouncedProgressChangeRef.current?.cancel();
    };
  }, [onTaskChange, onProgressChange]);


  // 调试信息
  useEffect(() => {
    console.log('=== 甘特图调试信息 ===');
    console.log('总任务数量:', tasks.length);
    console.log('有效任务数量:', ganttTasks.length);
    console.log('原始任务示例:', tasks.slice(0, 3));
    console.log('甘特图任务示例:', ganttTasks.slice(0, 3));
    console.log('=========================');
  }, [tasks, ganttTasks]);

  // ✅ 修复3: 优化甘特图初始化逻辑
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const container = ganttContainerRef.current;
    if (!container) {
      return;
    }

    // 无任务时清理
    if (ganttTasks.length === 0) {
      if (ganttInstanceRef.current) {
        try {
          ganttInstanceRef.current.clear();
        } catch (e) {
          console.warn('清理实例失败:', e);
        }
        ganttInstanceRef.current = null;
      }
      setIsLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    // 使用async函数处理动态导入
    const init = async () => {
      if (!ganttContainerRef.current || cancelled) {
        setIsLoading(false);
        return;
      }

      try {
        // 确保Gantt模块已加载
        if (!isGanttLoaded) {
          Gantt = await loadGanttModule();
        }

        // 清理旧实例
        if (ganttInstanceRef.current) {
          try {
            ganttInstanceRef.current.clear();
          } catch (e) {
            console.warn('清理旧实例失败:', e);
          }
          ganttInstanceRef.current = null;
        }

        // ✅ 修复4: 确保容器有足够高度和动态尺寸
        if (container) {
          container.style.minHeight = '400px';
          // 强制重新计算布局
          container.style.width = '100%';
          container.style.overflowX = 'auto';
        }

        const gantt = new (Gantt as any)(
          ganttContainerRef.current,
          ganttTasks,
          {
            view_mode: viewMode,
            date_format: 'YYYY-MM-DD',
            custom_popup_html: null,
            on_click: (task: any) => {
              console.log('点击任务:', task);
            },
            on_date_change: (task: any, start: Date, end: Date) => {
              console.log('日期变更:', task.id, start, end);
              debouncedTaskChangeRef.current?.(task.id!, {
                start_date: format(start, 'yyyy-MM-dd'),
                end_date: format(end, 'yyyy-MM-dd'),
              });
            },
            on_progress_change: (task: any, progress: number) => {
              console.log('进度变更:', task.id, progress);
              debouncedProgressChangeRef.current?.(task.id!, progress);
            },
          }
        );

        ganttInstanceRef.current = gantt;
        setIsLoading(false);
      } catch (error) {
        console.error('❌ 初始化甘特图失败:', error);
        if (!cancelled) {
          setError(`甘特图加载失败: ${error instanceof Error ? error.message : '未知错误'}`);
          setIsLoading(false);
        }
      }
    };

    const rafId = requestAnimationFrame(init);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (ganttInstanceRef.current) {
        try {
          ganttInstanceRef.current.clear();
        } catch (e) {
          console.warn('清理实例失败:', e);
        }
        ganttInstanceRef.current = null;
      }
      debouncedTaskChangeRef.current?.cancel();
      debouncedProgressChangeRef.current?.cancel();
    };
  }, [ganttTasks, loadGanttModule]); // ✅ 移除不稳定依赖项

  // ✅ 修复5: 改进视图模式切换逻辑
  const handleViewModeChange = useCallback((mode: ViewMode) => {
    console.log('🔄 切换视图模式:', mode);
    setViewMode(mode);
    setError(null);

    // 使用微任务确保状态更新后执行
    queueMicrotask(() => {
      const gantt = ganttInstanceRef.current;
      if (gantt && typeof gantt.change_view_mode === 'function') {
        try {
          console.log('✅ 执行视图切换:', mode);
          gantt.change_view_mode(mode);

          // ✅ 重新计算容器尺寸
          const container = ganttContainerRef.current;
          if (container) {
            // 延迟执行确保DOM已更新
            setTimeout(() => {
              container.style.width = '100%';
              container.style.overflowX = 'auto';
              // 强制甘特图重新渲染
              gantt.refresh && gantt.refresh();
            }, 0);
          }
        } catch (error) {
          console.error('❌ 视图切换失败:', error);
          setError(`切换视图失败: ${error instanceof Error ? error.message : '未知错误'}`);
        }
      } else {
        console.warn('⚠️ 甘特图实例不存在或无change_view_mode方法');
      }
    });
  }, []);

  // 过滤后的任务数量
  const totalTasks = tasks.length;
  const tasksWithDates = ganttTasks.length;
  const hasTimelineData = tasksWithDates > 0;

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

        {!hasTimelineData ? (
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
            <div className="gantt-container-wrapper relative">
              {isLoading && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>加载甘特图...</span>
                  </div>
                </div>
              )}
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
          </>
        )}
      </CardContent>
    </Card>
  );
}
