/**
 * 甘特图组件
 * 基础版本：显示项目任务的时间轴和进度
 */

'use client';

import React, { useMemo } from 'react';
import { GanttTask } from '@/types';
import { GanttChartTask } from './GanttChartTask';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GanttChartProps {
  tasks: GanttTask[];
  onTaskUpdate?: (task: GanttTask) => void; // 暂不支持，后续添加拖拽功能
  className?: string;
}

/**
 * 生成时间轴标头
 */
function generateTimelineHeaders(tasks: GanttTask[]): Date[] {
  if (!tasks || tasks.length === 0) {
    const today = new Date();
    return Array.from({ length: 30 }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() + i - 15);
      return date;
    });
  }

  // 找到最早和最晚的日期
  const dates = tasks.map((task) => [task.start, task.end]).flat();
  const minDate = new Date(Math.min(...dates.map((d) => d.getTime())));
  const maxDate = new Date(Math.max(...dates.map((d) => d.getTime())));

  // 扩展范围以获得更好的视觉效果
  minDate.setDate(minDate.getDate() - 5);
  maxDate.setDate(maxDate.getDate() + 5);

  // 生成日期数组（每天一个）
  const timeline: Date[] = [];
  const current = new Date(minDate);
  while (current <= maxDate) {
    timeline.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }

  return timeline;
}

/**
 * 检查日期是否为今天
 */
function isToday(date: Date): boolean {
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

/**
 * 甘特图组件
 */
export function GanttChart({ tasks, onTaskUpdate, className }: GanttChartProps) {
  // 生成时间轴
  const timeline = useMemo(() => generateTimelineHeaders(tasks), [tasks]);

  // 当前日期位置
  const todayIndex = useMemo(() => {
    return timeline.findIndex((date) => isToday(date));
  }, [timeline]);

  // 按开始日期排序任务
  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [tasks]);

  // 空状态
  if (!tasks || tasks.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-slate-200">
            <Calendar className="h-5 w-5" />
            项目甘特图
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 space-y-4">
            <div className="text-center space-y-2">
              <p className="text-lg font-medium text-slate-200">暂无任务</p>
              <p className="text-sm text-slate-400">
                项目中没有任务，无法显示甘特图
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-200">
          <Calendar className="h-5 w-5" />
          项目甘特图
          <span className="ml-auto text-sm font-normal text-slate-400">
            {sortedTasks.length} 个任务
          </span>
        </CardTitle>
      </CardHeader>

      <CardContent className="p-0">
        {/* 时间轴标头 */}
        <div className="sticky top-0 z-20 bg-slate-900/95 backdrop-blur-sm border-b border-slate-700">
          <div className="flex">
            {/* 任务名称列 */}
            <div className="w-1/2 p-3 text-xs font-medium text-slate-400 border-r border-slate-700">
              任务名称
            </div>

            {/* 时间轴列 */}
            <div className="flex-1 relative">
              {/* 时间轴网格线 */}
              <div className="absolute inset-0 flex">
                {timeline.map((date, index) => (
                  <div
                    key={index}
                    className="flex-1 border-r border-slate-700/50 last:border-r-0"
                    style={{ minWidth: '20px' }}
                  />
                ))}

                {/* 今天标记线 */}
                {todayIndex >= 0 && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10"
                    style={{ left: `${todayIndex * 20}px` }}
                  />
                )}

                {/* 日期标签 */}
                <div className="relative flex z-10">
                  {timeline.map((date, index) => (
                    <div
                      key={index}
                      className={cn(
                        'flex-1 p-1 text-xs text-center border-r border-slate-700/50 last:border-r-0',
                        isToday(date) && 'font-bold text-red-400'
                      )}
                      style={{ minWidth: '20px' }}
                    >
                      {date.getMonth() + 1}/{date.getDate()}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 日期范围列 */}
            <div className="w-36 p-3 text-xs font-medium text-slate-400 border-l border-slate-700">
              时间范围
            </div>
          </div>
        </div>

        {/* 任务列表 */}
        <div className="divide-y divide-slate-700/50">
          {sortedTasks.map((task) => (
            <GanttChartTask
              key={task.id}
              task={task}
              onTaskUpdate={onTaskUpdate}
            />
          ))}
        </div>

        {/* 图例 */}
        <div className="p-4 border-t border-slate-700 bg-slate-800/50">
          <div className="flex items-center gap-6 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-red-500" />
              <span>今天</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-1 rounded bg-white/30" />
              <span>任务进度</span>
            </div>
            <div className="text-slate-500">
              拖拽功能将在后续版本中实现
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default GanttChart;
