/**
 * 任务数据适配器
 *
 * 统一不同数据源的任务数据格式，适配到 StandardTask 接口
 */

import type { StandardTask } from '@/components/task/unified-task-card';
import type { TaskWithQuadrant } from '@/types/workspace';

/**
 * 适配艾森豪威尔矩阵的任务数据
 */
export function adaptTaskWithQuadrant(task: TaskWithQuadrant): StandardTask {
  return {
    id: task.id,
    name: task.name,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    owner: undefined, // TaskWithQuadrant 没有 owner 字段
    project: {
      id: task.project.id,
      name: task.project.name,
      color: task.project.color,
      groupName: task.project.groupName,
    },
    subtask_count: undefined, // TaskWithQuadrant 没有子任务信息
    completed_subtasks: undefined,
    estimated_cost: undefined, // TaskWithQuadrant 没有预算信息
    actual_cost: undefined,
  };
}

/**
 * 适配看板视图的任务数据
 */
export function adaptKanbanTask(task: any): StandardTask {
  return {
    id: task.id,
    // 兼容 name/title 字段
    name: task.name || task.title || '未命名任务',
    description: task.description,
    status: task.status || 'todo',
    priority: task.priority || 'medium',
    dueDate: task.due_date,
    // 兼容 owner/assignee 字段
    owner: task.owner || task.assignee,
    project: {
      id: task.project_id || '',
      name: task.project || '',
      color: undefined,
      groupName: undefined,
    },
    subtask_count: task.subtask_count,
    completed_subtasks: task.completed_subtasks,
    estimated_cost: task.estimated_cost,
    actual_cost: task.actual_cost,
  };
}

/**
 * 通用适配器：自动检测数据格式并适配
 */
export function adaptTask(task: any): StandardTask {
  // 如果已经是 StandardTask 格式，直接返回
  if (task.project && typeof task.project === 'object') {
    return task as StandardTask;
  }

  // 如果有 quadrant 字段，说明是 TaskWithQuadrant
  if ('quadrant' in task) {
    return adaptTaskWithQuadrant(task);
  }

  // 否则按看板任务处理
  return adaptKanbanTask(task);
}
