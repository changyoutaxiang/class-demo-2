/**
 * 测试项目数据
 */

import type { ProjectStatus, ProjectPriority } from '@/types'
import { allTasks, taskDone, taskInProgress, taskTodo, taskBlocked } from './tasks'
import { budget1, budget2, budget3 } from './budgets'
import { projectGroup1, projectGroup2 } from './projectGroups'

export const project1 = {
  id: 'proj_001',
  name: '项目管理系统',
  description: '开发项目管理工具',
  project_group_id: 'pg_001',
  status: 'in_progress' as ProjectStatus,
  priority: 'high' as ProjectPriority,
  start_date: '2024-01-01',
  estimated_end_date: '2024-06-30',
  owner: 'u_test_001',
  is_featured: true,
  is_archived: false,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-10T00:00:00Z',
  project_groups: projectGroup1,
  tasks: allTasks,
  project_budgets: [budget1],
  okr_objective: null,
  okr_key_results: [],
  risk_register: [],
}

export const project2 = {
  id: 'proj_002',
  name: '运营活动系统',
  description: '运营活动管理',
  project_group_id: 'pg_002',
  status: 'planning' as ProjectStatus,
  priority: 'medium' as ProjectPriority,
  start_date: '2024-02-01',
  estimated_end_date: '2024-08-31',
  owner: 'u_test_002',
  is_featured: false,
  is_archived: false,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-05T00:00:00Z',
  updated_at: '2024-01-15T00:00:00Z',
  project_groups: projectGroup2,
  tasks: [taskTodo, taskInProgress],
  project_budgets: [budget2],
  okr_objective: null,
  okr_key_results: [],
  risk_register: [],
}

export const project3Archived = {
  id: 'proj_003',
  name: '已归档项目',
  description: '这是一个已归档的项目',
  project_group_id: 'pg_001',
  status: 'completed' as ProjectStatus,
  priority: 'low' as ProjectPriority,
  start_date: '2023-01-01',
  estimated_end_date: '2023-12-31',
  owner: 'u_test_001',
  is_featured: false,
  is_archived: true,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2023-01-01T00:00:00Z',
  updated_at: '2024-01-20T00:00:00Z',
  project_groups: projectGroup1,
  tasks: [taskDone],
  project_budgets: [budget3],
  okr_objective: null,
  okr_key_results: [],
  risk_register: [],
}

export const project4Featured = {
  id: 'proj_004',
  name: '重点项目4',
  description: '重点关注项目',
  project_group_id: 'pg_001',
  status: 'in_progress' as ProjectStatus,
  priority: 'high' as ProjectPriority,
  start_date: '2024-01-01',
  estimated_end_date: '2024-12-31',
  owner: 'u_test_001',
  is_featured: true,
  is_archived: false,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-25T00:00:00Z',
  project_groups: projectGroup1,
  tasks: [taskTodo, taskDone, taskBlocked],
  project_budgets: [],
  okr_objective: null,
  okr_key_results: [],
  risk_register: [],
}

export const project5Featured = {
  id: 'proj_005',
  name: '重点项目5',
  description: '重点关注项目5',
  project_group_id: 'pg_002',
  status: 'in_progress' as ProjectStatus,
  priority: 'urgent' as ProjectPriority,
  start_date: '2024-01-01',
  estimated_end_date: '2024-12-31',
  owner: 'u_test_002',
  is_featured: true,
  is_archived: false,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-26T00:00:00Z',
  project_groups: projectGroup2,
  tasks: [],
  project_budgets: [],
  okr_objective: null,
  okr_key_results: [],
  risk_register: [],
}

export const project6Featured = {
  id: 'proj_006',
  name: '重点项目6',
  description: '重点关注项目6',
  project_group_id: 'pg_001',
  status: 'planning' as ProjectStatus,
  priority: 'medium' as ProjectPriority,
  start_date: null,
  estimated_end_date: null,
  owner: null,
  is_featured: true,
  is_archived: false,
  user_id: 'u_test_001',
  created_by: 'u_test_001',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-27T00:00:00Z',
  project_groups: projectGroup1,
  tasks: [],
  project_budgets: [],
  okr_objective: null,
  okr_key_results: [],
  risk_register: [],
}

// 所有未归档项目
export const activeProjects = [project1, project2, project4Featured, project5Featured, project6Featured]

// 所有重点项目
export const featuredProjects = [project1, project4Featured, project5Featured, project6Featured]

// 所有归档项目
export const archivedProjects = [project3Archived]

export const projects = {
  project1,
  project2,
  project3Archived,
  project4Featured,
  project5Featured,
  project6Featured,
  active: activeProjects,
  featured: featuredProjects,
  archived: archivedProjects,
}
