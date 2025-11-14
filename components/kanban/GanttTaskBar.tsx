import React from 'react';
import { GanttTask, calculateTaskPosition, getStatusColor, getPriorityDecoration, getProgressStyle } from '@/lib/utils/gantt-time-utils';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';

interface GanttTaskBarProps {
  task: GanttTask;
  timeRange: {
    start: Date;
    end: Date;
    totalDays: number;
  };
  onTaskClick?: (task: GanttTask) => void;
}

/**
 * 甘特图任务条组件
 * 实现双维度视觉表达系统：
 * - 维度1：工程状态（背景色）
 * - 维度2：优先级（装饰元素）
 */
export function GanttTaskBar({ task, timeRange, onTaskClick }: GanttTaskBarProps) {

  // 计算任务在时间轴中的位置和宽度
  const { left, width } = calculateTaskPosition(task, timeRange);


  // 获取状态颜色（主维度）
  const backgroundColor = getStatusColor(task.status);

  // 获取优先级装饰（辅助维度）
  const priorityDecoration = getPriorityDecoration(task.priority);

  // 获取进度条样式
  const progressStyle = getProgressStyle(task.progress);

  // 简化交互，只保留点击功能

  // 处理点击
  const handleClick = () => {
    onTaskClick?.(task);
  };

  // 组合样式 - 使用Tailwind类适配深色主题，更简洁现代
  const taskBarClasses = [
    'absolute h-7 rounded-lg p-1 cursor-pointer transition-all duration-200',
    'hover:shadow-lg hover:brightness-110'
  ].join(' ');

  const taskBarStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${left * 100}%`,
    width: `${width * 100}%`,
    backgroundColor,
    ...priorityDecoration
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={taskBarClasses}
            style={taskBarStyle}
            onClick={handleClick}
            aria-label={`${task.name} ${new Date(task.start_date).toLocaleDateString()} - ${new Date(task.due_date).toLocaleDateString()}`}
          >
            <div className="absolute -left-1 -top-1">
              <div
                className="w-2 h-2 rounded-full border border-white/30 shadow-sm"
                style={{ backgroundColor }}
              />
            </div>
            <div className="text-xs font-medium text-white truncate leading-5 flex items-center h-full px-1">
              {task.name}
            </div>
            {task.progress && task.progress > 0 && (
              <div className="gantt-task-progress" style={progressStyle} />
            )}
            
          </div>
        </TooltipTrigger>
        <TooltipContent side="top">
          <div className="space-y-1">
            <div className="font-semibold">{task.name}</div>
            <div className="text-xs">开始：{new Date(task.start_date).toLocaleDateString()}</div>
            <div className="text-xs">结束：{new Date(task.due_date).toLocaleDateString()}</div>
            {typeof task.progress === 'number' && (
              <div className="text-xs">进度：{task.progress}%</div>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * 简单的工具提示组件
 * 用于显示任务的基本信息
 */
export function GanttTooltip({ task, position }: { task: GanttTask; position: { x: number; y: number } }) {
  if (!task) return null;

  return (
    <div
      className="gantt-tooltip"
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        color: 'white',
        padding: '8px 12px',
        borderRadius: '6px',
        fontSize: '12px',
        whiteSpace: 'nowrap',
        zIndex: 1000,
        pointerEvents: 'none'
      }}
    >
      <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>{task.name}</div>
      <div>开始: {new Date(task.start_date).toLocaleDateString()}</div>
      <div>结束: {new Date(task.due_date).toLocaleDateString()}</div>
      {task.progress && <div>进度: {task.progress}%</div>}
    </div>
  );
}
