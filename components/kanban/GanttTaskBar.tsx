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

  // 组合样式 - 简约设计，移除复杂的悬停效果
  const taskBarStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${left * 100}%`,
    width: `${width * 100}%`,
    height: '28px',
    backgroundColor,
    borderRadius: '6px',
    padding: '4px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    ...priorityDecoration
  };

  return (
    <div
      className="gantt-task-bar"
      style={taskBarStyle}
      onClick={handleClick}
      title={`${task.name} (${new Date(task.start_date).toLocaleDateString()} - ${new Date(task.due_date).toLocaleDateString()})`}
    >
      {/* 任务名称 */}
      <div
        className="gantt-task-name"
        style={{
          fontSize: '12px',
          color: 'white',
          fontWeight: '500',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          lineHeight: '20px',
          height: '20px'
        }}
      >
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
        <div
          className="gantt-priority-stripe"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '2px',
            backgroundColor: '#f59e0b',
            borderRadius: '6px 6px 0 0'
          }}
        />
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