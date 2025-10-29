/**
 * 测试任务数据
 */

import type { TaskStatus, Priority } from '@/types'

export const taskPlanning = {
  id: 'task_001',
  project_id: 'proj_001',
  name: '需求分析',
  description: '进行详细的需求分析',
  status: 'todo' as TaskStatus,
  priority: 'medium' as Priority,
  owner: 'u_test_001',
  position: 0,
  estimated_hours: 8,
  estimated_cost: 1000,
  actual_cost: 0,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

export const taskTodo = {
  id: 'task_002',
  project_id: 'proj_001',
  name: '设计方案',
  description: '设计技术方案',
  status: 'todo' as TaskStatus,
  priority: 'high' as Priority,
  owner: 'u_test_001',
  position: 1,
  estimated_hours: 16,
  estimated_cost: 2000,
  actual_cost: 0,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-02T00:00:00Z',
  updated_at: '2024-01-02T00:00:00Z',
}

export const taskInProgress = {
  id: 'task_003',
  project_id: 'proj_001',
  name: '开发功能',
  description: '实现核心功能',
  status: 'in_progress' as TaskStatus,
  priority: 'high' as Priority,
  owner: 'u_test_002',
  position: 2,
  estimated_hours: 40,
  estimated_cost: 5000,
  actual_cost: 2000,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-03T00:00:00Z',
  updated_at: '2024-01-03T00:00:00Z',
}

export const taskDone = {
  id: 'task_004',
  project_id: 'proj_001',
  name: '测试验证',
  description: '完成测试',
  status: 'done' as TaskStatus,
  priority: 'medium' as Priority,
  owner: 'u_test_002',
  position: 3,
  estimated_hours: 8,
  estimated_cost: 1000,
  actual_cost: 1200,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-04T00:00:00Z',
  updated_at: '2024-01-04T00:00:00Z',
}

export const taskBlocked = {
  id: 'task_005',
  project_id: 'proj_001',
  name: '部署上线',
  description: '等待审批',
  status: 'blocked' as TaskStatus,
  priority: 'urgent' as Priority,
  owner: 'u_test_001',
  position: 4,
  estimated_hours: 4,
  estimated_cost: 500,
  actual_cost: 0,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-05T00:00:00Z',
  updated_at: '2024-01-05T00:00:00Z',
}

export const taskPending = {
  id: 'task_006',
  project_id: 'proj_001',
  name: '待定任务',
  description: '暂时搁置',
  status: 'pending' as TaskStatus,
  priority: 'low' as Priority,
  owner: 'u_test_001',
  position: 5,
  estimated_hours: 2,
  estimated_cost: 200,
  actual_cost: 0,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-06T00:00:00Z',
  updated_at: '2024-01-06T00:00:00Z',
}

export const allTasks = [
  taskPlanning,
  taskTodo,
  taskInProgress,
  taskDone,
  taskBlocked,
  taskPending,
]

// 活动任务（排除 pending，原先的 taskPlanning 已改为 todo 状态）
export const activeTasks = [taskPlanning, taskTodo, taskInProgress, taskDone, taskBlocked]

export const tasks = {
  planning: taskPlanning, // 注意：现在状态是 'todo'，只是变量名保留了
  todo: taskTodo,
  inProgress: taskInProgress,
  done: taskDone,
  blocked: taskBlocked,
  pending: taskPending,
  all: allTasks,
  active: activeTasks,
}
