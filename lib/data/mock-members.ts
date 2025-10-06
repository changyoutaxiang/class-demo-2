import { ProjectMember, MemberWorkload, MemberSelectOption } from '@/types/user'
import { mockUsers, getUserById } from './mock-users'
import {
  calculateAvailability,
  validateWorkHours,
  WORK_HOURS_LIMITS,
} from '@/lib/constants/workload'

// 模拟项目成员数据
// 注意：这里使用实际的项目ID，需要与数据库中的项目ID匹配
export const mockProjectMembers: ProjectMember[] = [
  // 项目 1 的成员（假设项目ID为 project-001）
  {
    id: 'member-001',
    project_id: 'project-001',
    user_id: '00000000-0000-0000-0000-000000000001',
    role: 'owner',
    joined_at: '2024-01-01T00:00:00Z',
    allocated_hours: 20,
    actual_hours: 18,
  },
  {
    id: 'member-002',
    project_id: 'project-001',
    user_id: '00000000-0000-0000-0000-000000000003',
    role: 'member',
    joined_at: '2024-01-02T00:00:00Z',
    allocated_hours: 25,
    actual_hours: 22,
  },
  {
    id: 'member-003',
    project_id: 'project-001',
    user_id: '00000000-0000-0000-0000-000000000005',
    role: 'member',
    joined_at: '2024-01-02T00:00:00Z',
    allocated_hours: 15,
    actual_hours: 16,
  },

  // 项目 2 的成员（假设项目ID为 project-002）
  {
    id: 'member-004',
    project_id: 'project-002',
    user_id: '00000000-0000-0000-0000-000000000002',
    role: 'owner',
    joined_at: '2024-01-05T00:00:00Z',
    allocated_hours: 30,
    actual_hours: 28,
  },
  {
    id: 'member-005',
    project_id: 'project-002',
    user_id: '00000000-0000-0000-0000-000000000004',
    role: 'member',
    joined_at: '2024-01-06T00:00:00Z',
    allocated_hours: 20,
    actual_hours: 19,
  },
  {
    id: 'member-006',
    project_id: 'project-002',
    user_id: '00000000-0000-0000-0000-000000000006',
    role: 'member',
    joined_at: '2024-01-06T00:00:00Z',
    allocated_hours: 25,
    actual_hours: 24,
  },
  {
    id: 'member-007',
    project_id: 'project-002',
    user_id: '00000000-0000-0000-0000-000000000007',
    role: 'viewer',
    joined_at: '2024-01-07T00:00:00Z',
    allocated_hours: 10,
    actual_hours: 8,
  },

  // 项目 3 的成员（假设项目ID为 project-003）
  {
    id: 'member-008',
    project_id: 'project-003',
    user_id: 'user-001',
    role: 'admin',
    joined_at: '2024-01-10T00:00:00Z',
    allocated_hours: 15,
    actual_hours: 14,
  },
  {
    id: 'member-009',
    project_id: 'project-003',
    user_id: '00000000-0000-0000-0000-000000000010',
    role: 'owner',
    joined_at: '2024-01-10T00:00:00Z',
    allocated_hours: 30,
    actual_hours: 32,
  },
  {
    id: 'member-010',
    project_id: 'project-003',
    user_id: '00000000-0000-0000-0000-000000000003',
    role: 'member',
    joined_at: '2024-01-11T00:00:00Z',
    allocated_hours: 15,
    actual_hours: 14,
  },
]

// 获取项目的所有成员
export function getProjectMembers(projectId: string): ProjectMember[] {
  return mockProjectMembers
    .filter(member => member.project_id === projectId)
    .map(member => ({
      ...member,
      user: getUserById(member.user_id),
    }))
    .filter(member => member.user !== undefined) // 确保用户数据存在
}

// 获取用户参与的所有项目
export function getUserProjects(userId: string): ProjectMember[] {
  return mockProjectMembers
    .filter(member => member.user_id === userId)
    .map(member => ({
      ...member,
      user: getUserById(member.user_id),
    }))
    .filter(member => member.user !== undefined) // 确保用户数据存在
}

// 检查用户是否是项目成员
export function isProjectMember(projectId: string, userId: string): boolean {
  return mockProjectMembers.some(
    member => member.project_id === projectId && member.user_id === userId
  )
}

// 获取用户在项目中的角色
export function getMemberRole(projectId: string, userId: string): ProjectMember['role'] | undefined {
  const member = mockProjectMembers.find(
    m => m.project_id === projectId && m.user_id === userId
  )
  return member?.role
}

// 计算用户的工作负载
export function calculateUserWorkload(userId: string, projectId?: string): MemberWorkload {
  const user = getUserById(userId)
  if (!user) {
    throw new Error(`User ${userId} not found`)
  }

  // 获取用户所有项目的工作负载
  const userProjects = getUserProjects(userId)
  const totalAllocatedHours = userProjects.reduce(
    (sum, member) => sum + (member.allocated_hours || 0),
    0
  )
  const totalActualHours = userProjects.reduce(
    (sum, member) => sum + (member.actual_hours || 0),
    0
  )

  // 如果指定了项目，获取该项目的工作负载
  let projectAllocatedHours = 0
  let projectActualHours = 0
  if (projectId) {
    const projectMember = mockProjectMembers.find(
      m => m.project_id === projectId && m.user_id === userId
    )
    projectAllocatedHours = projectMember?.allocated_hours || 0
    projectActualHours = projectMember?.actual_hours || 0
  }

  // 计算工作负载百分比（基于每周最大工作小时数）
  const maxWeeklyHours = user.max_weekly_hours || WORK_HOURS_LIMITS.DEFAULT_WEEKLY_HOURS
  const workloadPercentage = Math.round((totalAllocatedHours / maxWeeklyHours) * 100)

  // 确定可用性状态
  const availability = calculateAvailability(workloadPercentage)

  // 计算任务数量（这里使用简化的计算，实际应该从任务表查询）
  // TODO: 实现真实的任务统计，从任务表查询该用户的所有任务
  const taskCount = userProjects.length * 3 // 临时假设每个项目平均3个任务

  // 计算本周工作负载（简化版本：假设工作负载均匀分布）
  // TODO: 实现按周统计的工作负载计算，考虑任务的时间范围
  const weeklyHours = totalAllocatedHours // 临时使用总工时，实际需要按时间范围过滤

  return {
    user_id: userId,
    user_name: user.name,
    user_avatar: user.avatar,
    total_allocated_hours: totalAllocatedHours,
    total_actual_hours: totalActualHours,
    project_allocated_hours: projectAllocatedHours,
    project_actual_hours: projectActualHours,
    workload_percentage: workloadPercentage,
    availability,
    task_count: taskCount,
    weekly_hours: weeklyHours,
  }
}

// 获取项目成员的工作负载列表
export function getProjectMembersWorkload(projectId: string): MemberWorkload[] {
  const members = getProjectMembers(projectId)
  return members.map(member => calculateUserWorkload(member.user_id, projectId))
}

// 获取可分配给项目的用户（包括工作负载信息）
export function getAvailableUsersForProject(
  projectId: string,
  options?: {
    excludeMembers?: boolean // 是否排除已经是成员的用户
    statusFilter?: string[] // 用户状态过滤
    maxWorkload?: number // 最大工作负载百分比
  }
): MemberSelectOption[] {
  let availableUsers = mockUsers

  // 过滤用户状态
  if (options?.statusFilter) {
    availableUsers = availableUsers.filter(user =>
      options.statusFilter!.includes(user.status)
    )
  } else {
    // 默认只显示活跃用户
    availableUsers = availableUsers.filter(user => user.status === 'active')
  }

  // 排除已经是成员的用户
  if (options?.excludeMembers) {
    const memberIds = getProjectMembers(projectId).map(m => m.user_id)
    availableUsers = availableUsers.filter(user => !memberIds.includes(user.id))
  }

  // 过滤工作负载
  let usersWithWorkload = availableUsers.map(user => {
    const workload = calculateUserWorkload(user.id, projectId)
    return {
      value: user.id,
      label: user.name,
      user,
      workload,
    }
  })

  if (options?.maxWorkload !== undefined) {
    usersWithWorkload = usersWithWorkload.filter(
      option => option.workload.workload_percentage <= options.maxWorkload!
    )
  }

  // 按工作负载排序（工作负载低的优先）
  usersWithWorkload.sort(
    (a, b) => a.workload.workload_percentage - b.workload.workload_percentage
  )

  return usersWithWorkload
}

// 添加项目成员
export function addProjectMember(
  projectId: string,
  userId: string,
  role: ProjectMember['role'] = 'member'
): ProjectMember {
  const newMember: ProjectMember = {
    id: `member-${Date.now()}`,
    project_id: projectId,
    user_id: userId,
    role,
    joined_at: new Date().toISOString(),
    allocated_hours: 0,
    actual_hours: 0,
  }

  mockProjectMembers.push(newMember)
  return {
    ...newMember,
    user: getUserById(userId),
  }
}

// 移除项目成员
export function removeProjectMember(projectId: string, userId: string): boolean {
  const index = mockProjectMembers.findIndex(
    m => m.project_id === projectId && m.user_id === userId
  )

  if (index !== -1) {
    mockProjectMembers.splice(index, 1)
    return true
  }

  return false
}

// 更新成员角色
export function updateMemberRole(
  projectId: string,
  userId: string,
  role: ProjectMember['role']
): ProjectMember | null {
  const member = mockProjectMembers.find(
    m => m.project_id === projectId && m.user_id === userId
  )

  if (member) {
    member.role = role
    return {
      ...member,
      user: getUserById(userId),
    }
  }

  return null
}

// 更新成员工作负载
export function updateMemberWorkload(
  projectId: string,
  userId: string,
  allocatedHours: number,
  actualHours?: number
): ProjectMember | null {
  // 验证工作时长的合理性
  validateWorkHours(allocatedHours, 'weekly')
  if (actualHours !== undefined) {
    validateWorkHours(actualHours, 'weekly')
  }

  const member = mockProjectMembers.find(
    m => m.project_id === projectId && m.user_id === userId
  )

  if (member) {
    member.allocated_hours = allocatedHours
    if (actualHours !== undefined) {
      member.actual_hours = actualHours
    }
    return {
      ...member,
      user: getUserById(userId),
    }
  }

  return null
}
