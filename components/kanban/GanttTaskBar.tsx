import React from 'react';
import { GanttTask, calculateTaskPosition, getStatusColor, getPriorityDecoration, getProgressStyle } from '@/lib/utils/gantt-time-utils';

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

  // 调试：计算任务位置
  console.log(`GanttTaskBar: 任务 "${task.name}" 位置计算:`);
  console.log(`  开始日期: ${task.start_date}`);
  console.log(`  结束日期: ${task.due_date}`);
  console.log(`  相对位置 (left): ${(left * 100).toFixed(2)}%`);
  console.log(`  相对宽度 (width): ${(width * 100).toFixed(2)}%`);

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

  // 组合样式 - 使用Tailwind类适配深色主题
  const taskBarClasses = [
    'absolute h-7 rounded-md p-1 cursor-pointer transition-all duration-200',
    'hover:scale-[1.02] hover:shadow-md'
  ].join(' ');

  const taskBarStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${left * 100}%`,
    width: `${width * 100}%`,
    backgroundColor,
    ...priorityDecoration
  };

  return (
    <div
      className={taskBarClasses}
      style={taskBarStyle}
      onClick={handleClick}
      title={`${task.name} (${new Date(task.start_date).toLocaleDateString()} - ${new Date(task.due_date).toLocaleDateString()})`}
    >
      {/* 状态标识标签 */}
      <div className="absolute -left-1 -top-1 flex items-center gap-1">
        {/* 状态圆点 */}
        <div
          className="w-2 h-2 rounded-full border border-white/30"
          style={{ backgroundColor }}
        />

        {/* 状态文字标签 */}
        <span className="text-[9px] font-bold text-white bg-black/50 px-1 rounded-sm leading-none">
          {task.status === 'in_progress' && '进行中'}
          {task.status === 'todo' && '待办'}
          {task.status === 'done' && '已完成'}
          {task.status === 'planning' && '规划中'}
          {task.status === 'blocked' && '阻塞'}
          {task.status === 'pending' && '等待'}
        </span>
      </div>

      {/* 任务名称 */}
      <div className="text-xs font-medium text-white truncate leading-5 mt-3">
        {task.name}
      </div>

      {/* 进度条 */}
      {task.progress && task.progress > 0 && (
        <div
          className="gantt-task-progress"
          style={progressStyle}
        />
      )}

      {/* 优先级装饰 - 高优先级时的顶部条纹 */}
      {task.priority === 'high' && (
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-amber-500 rounded-t-md" />
      )}
    </div>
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