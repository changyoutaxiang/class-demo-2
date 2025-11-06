/**
 * 任务数据适配器
 *
 * 统一不同数据源的任务数据格式，适配到 TaskCardData 接口
 */

import type { TaskCardData } from '@/components/task/types';
import type { TaskWithQuadrant } from '@/types/workspace';

/**
 * 适配艾森豪威尔矩阵的任务数据
 */
export function adaptTaskWithQuadrant(task: TaskWithQuadrant): TaskCardData {
  return {
    id: task.id,
    name: task.name,
    description: task.description,
    status: task.status as any, // 兼容不同 TaskStatus 类型定义
    priority: task.priority,
    due_date: task.dueDate, // 字段名从dueDate改为due_date
    assignee: task.assignee, // ✅ 现在 TaskWithQuadrant 有 assignee 字段了
    project: {
      id: task.project.id,
      name: task.project.name,
      color: task.project.color,
      groupName: task.project.groupName,
    },
    estimated_cost: undefined, // TaskWithQuadrant 没有预算信息
    actual_cost: undefined,
  };
}

/**
 * 适配看板视图的任务数据
 */
export function adaptKanbanTask(task: any): TaskCardData {
  // ✅ 安全处理 project 字段 - 可能是字符串、对象或 undefined
  let projectName = '';
  let projectId = '';
  let projectColor = undefined;
  let projectGroupName = undefined;

  if (task.project) {
    if (typeof task.project === 'string') {
      // 如果是字符串，直接作为项目名称
      projectName = task.project;
    } else if (typeof task.project === 'object') {
      // 如果是对象，提取相关字段
      projectName = task.project.name || task.project.title || '';
      projectId = task.project.id || task.project_id || '';
      projectColor = task.project.color;
      projectGroupName = task.project.groupName;
    }
  }

  return {
    id: task.id,
    // 兼容 name/title 字段
    name: task.name || task.title || '未命名任务',
    description: task.description,
    status: task.status || 'todo',
    priority: task.priority || 'medium',
    due_date: task.due_date,
    // assignee 可能是字符串（用户名）或对象（用户详情）
    assignee: task.assignee
      ? typeof task.assignee === 'string'
        ? {
            id: task.assigned_to || '',
            name: task.assignee, // 直接使用字符串作为名字
            email: task.assignee_email || '',
            avatar: null, // 不再使用头像
          }
        : {
            id: task.assignee.id || task.assigned_to,
            name: task.assignee.name || task.assignee.email || '未知用户',
            email: task.assignee.email || '',
            avatar: null, // 不再使用头像
          }
      : undefined, // 没有负责人时返回 undefined，不显示
    project: {
      id: projectId,
      name: projectName,
      color: projectColor,
      groupName: projectGroupName,
    },
    estimated_cost: task.estimated_cost,
    actual_cost: task.actual_cost,
  };
}

/**
 * 通用适配器：自动检测数据格式并适配
 */
export function adaptTask(task: any): TaskCardData {
  // 如果已经是 TaskCardData 格式，直接返回
  if (task.project && typeof task.project === 'object') {
    return task as TaskCardData;
  }

  // 如果有 quadrant 字段，说明是 TaskWithQuadrant
  if ('quadrant' in task) {
    return adaptTaskWithQuadrant(task);
  }

  // 否则按看板任务处理
  return adaptKanbanTask(task);
}
