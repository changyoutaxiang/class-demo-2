/**
 * 甘特图组件
 * 现在是真正的甘特图组件，占位符已移除
 */

'use client';

import { memo } from 'react';
import { Task } from '@/types';
import GanttChart from '@/components/kanban/GanttChart';
import { tasksToGanttTasks } from '@/lib/adapters/gantt-adapter';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface GanttPlaceholderProps {
  projectId: string | null;
  tasks?: Task[]; // 接收任务数据
  className?: string;
}

/**
 * 甘特图组件（现在已经是真正的甘特图了）
 */
export const GanttPlaceholder = memo(function GanttPlaceholder({
  projectId: _projectId,
  tasks = [],
  className,
}: GanttPlaceholderProps) {
  // 将任务转换为甘特图格式
  const ganttTasks = tasksToGanttTasks(tasks);

  return (
    <Card className={cn('bg-gradient-to-br from-card to-indigo-500/5', className)}>
      <GanttChart
        tasks={ganttTasks}
        className="bg-transparent shadow-none border-none"
      />
    </Card>
  );
});

GanttPlaceholder.displayName = 'GanttPlaceholder';

export default GanttPlaceholder;
