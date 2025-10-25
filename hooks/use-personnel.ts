/**
 * 人员系统 React Hooks
 * 基于 TanStack Query,提供数据获取和缓存管理
 */

'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  User,
  UserInsert,
  UserUpdate,
  ProjectMember,
  ProjectMemberInsert,
  ProjectMemberUpdate,
  ProjectMemberWithUser,
  MemberWorkload,
  TaskAssigneeWithUser,
  TaskAssigneeInsert,
  TaskAssigneeUpdate,
} from '@/types/personnel'

// ============================================================================
// Query Keys
// ============================================================================

export const personnelKeys = {
  all: ['personnel'] as const,
  users: () => [...personnelKeys.all, 'users'] as const,
  user: (id: string) => [...personnelKeys.users(), id] as const,
  activeUsers: () => [...personnelKeys.users(), 'active'] as const,

  projectMembers: (projectId: string) =>
    [...personnelKeys.all, 'project-members', projectId] as const,
  userMemberships: (userId: string) =>
    [...personnelKeys.all, 'user-memberships', userId] as const,
  memberWorkload: (userId: string) =>
    [...personnelKeys.all, 'workload', userId] as const,
}

// ============================================================================
// API 客户端函数 (调用服务层)
// ============================================================================

async function fetchActiveUsers(): Promise<User[]> {
  const response = await fetch('/api/users?status=active')
  if (!response.ok) throw new Error('Failed to fetch users')
  const data = await response.json()
  return data.users || []
}

async function fetchUser(userId: string): Promise<User> {
  const response = await fetch(`/api/users/${userId}`)
  if (!response.ok) throw new Error('Failed to fetch user')
  const data = await response.json()
  return data.user
}

async function fetchProjectMembers(projectId: string): Promise<ProjectMemberWithUser[]> {
  const response = await fetch(`/api/project-members?project_id=${projectId}`)
  if (!response.ok) throw new Error('Failed to fetch project members')
  const data = await response.json()
  return data.members || []
}

async function fetchUserMemberships(userId: string): Promise<ProjectMember[]> {
  const response = await fetch(`/api/project-members?user_id=${userId}`)
  if (!response.ok) throw new Error('Failed to fetch user memberships')
  const data = await response.json()
  return data.memberships || []
}

async function fetchMemberWorkload(userId: string): Promise<MemberWorkload> {
  const response = await fetch(`/api/users/${userId}/workload`)
  if (!response.ok) throw new Error('Failed to fetch member workload')
  const data = await response.json()
  return data.workload
}

async function createUser(userData: UserInsert): Promise<User> {
  const response = await fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData)
  })
  if (!response.ok) throw new Error('Failed to create user')
  const data = await response.json()
  return data.user
}

async function updateUserData(userId: string, updates: UserUpdate): Promise<User> {
  const response = await fetch(`/api/users/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates)
  })
  if (!response.ok) throw new Error('Failed to update user')
  const data = await response.json()
  return data.user
}

async function deleteUserData(userId: string): Promise<void> {
  const response = await fetch(`/api/users/${userId}`, {
    method: 'DELETE'
  })
  if (!response.ok) throw new Error('Failed to delete user')
}

async function addMember(memberData: ProjectMemberInsert): Promise<ProjectMember> {
  const response = await fetch('/api/project-members', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(memberData)
  })
  if (!response.ok) throw new Error('Failed to add member')
  const data = await response.json()
  return data.member
}

async function updateMemberData(
  memberId: string,
  updates: ProjectMemberUpdate
): Promise<ProjectMember> {
  const response = await fetch(`/api/project-members/${memberId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates)
  })
  if (!response.ok) throw new Error('Failed to update member')
  const data = await response.json()
  return data.member
}

/**
 * 批量更新成员
 * @param updates - 更新数组
 * @param sequential - 是否顺序执行（默认 false，并行执行）
 * 用于负责人变更等需要同时更新多个成员的场景
 * 注意：负责人变更时必须使用顺序模式，避免数据库触发器冲突
 */
async function batchUpdateMembers(
  updates: Array<{ memberId: string; updates: ProjectMemberUpdate }>,
  sequential: boolean = false
): Promise<ProjectMember[]> {
  if (sequential) {
    // 顺序执行：一个完成后再执行下一个
    const results: ProjectMember[] = []
    for (const { memberId, updates: memberUpdates } of updates) {
      const result = await updateMemberData(memberId, memberUpdates)
      results.push(result)
    }
    return results
  } else {
    // 并行执行：同时发起所有请求
    const results = await Promise.all(
      updates.map(({ memberId, updates: memberUpdates }) =>
        updateMemberData(memberId, memberUpdates)
      )
    )
    return results
  }
}

async function removeMember(memberId: string): Promise<void> {
  const response = await fetch(`/api/project-members/${memberId}`, {
    method: 'DELETE'
  })
  if (!response.ok) throw new Error('Failed to remove member')
}

// ============================================================================
// User Hooks
// ============================================================================

/**
 * 获取活跃用户列表
 */
export function useActiveUsers() {
  return useQuery({
    queryKey: personnelKeys.activeUsers(),
    queryFn: fetchActiveUsers,
    staleTime: 5 * 60 * 1000, // 5 分钟
  })
}

/**
 * 获取单个用户信息
 */
export function useUser(userId: string | undefined) {
  return useQuery({
    queryKey: personnelKeys.user(userId!),
    queryFn: () => fetchUser(userId!),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * 创建用户
 */
export function useCreateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      // 使所有用户查询失效
      queryClient.invalidateQueries({ queryKey: personnelKeys.users() })
    },
  })
}

/**
 * 更新用户
 */
export function useUpdateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ userId, updates }: { userId: string; updates: UserUpdate }) =>
      updateUserData(userId, updates),
    onSuccess: (_, variables) => {
      // 使特定用户查询失效
      queryClient.invalidateQueries({ queryKey: personnelKeys.user(variables.userId) })
      // 使用户列表查询失效
      queryClient.invalidateQueries({ queryKey: personnelKeys.users() })
    },
  })
}

/**
 * 删除用户
 */
export function useDeleteUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteUserData,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: personnelKeys.users() })
    },
  })
}

// ============================================================================
// Project Members Hooks
// ============================================================================

/**
 * 获取项目成员列表
 */
export function useProjectMembers(projectId: string | undefined) {
  return useQuery({
    queryKey: personnelKeys.projectMembers(projectId!),
    queryFn: () => fetchProjectMembers(projectId!),
    enabled: !!projectId,
    staleTime: 2 * 60 * 1000, // 2 分钟
  })
}

/**
 * 获取用户参与的项目列表
 */
export function useUserMemberships(userId: string | undefined) {
  return useQuery({
    queryKey: personnelKeys.userMemberships(userId!),
    queryFn: () => fetchUserMemberships(userId!),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * 添加项目成员
 */
export function useAddProjectMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: addMember,
    onSuccess: (_, variables) => {
      // 使项目成员查询失效
      queryClient.invalidateQueries({
        queryKey: personnelKeys.projectMembers(variables.project_id)
      })
      // 使用户成员关系查询失效
      queryClient.invalidateQueries({
        queryKey: personnelKeys.userMemberships(variables.user_id)
      })
      // ✅ 关键修复: 使项目列表查询失效,确保项目卡片显示的成员信息更新
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

/**
 * 更新项目成员
 */
export function useUpdateProjectMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ memberId, updates }: { memberId: string; updates: ProjectMemberUpdate }) =>
      updateMemberData(memberId, updates),
    onSuccess: () => {
      // 使所有项目成员查询失效
      queryClient.invalidateQueries({ queryKey: [...personnelKeys.all, 'project-members'] })
      // ✅ 关键修复: 使项目列表查询失效,确保项目卡片显示的负责人名字更新
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

/**
 * 批量更新项目成员
 * 并行或顺序执行多个更新,只触发一次缓存失效
 * 用于负责人变更等需要同时更新多个成员的场景
 * @param sequential - 是否顺序执行（负责人变更时必须为 true）
 */
export function useBatchUpdateProjectMembers() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ updates, sequential = false }: {
      updates: Array<{ memberId: string; updates: ProjectMemberUpdate }>;
      sequential?: boolean;
    }) => batchUpdateMembers(updates, sequential),
    onSuccess: () => {
      // 批量操作完成后,只触发一次缓存失效
      queryClient.invalidateQueries({ queryKey: [...personnelKeys.all, 'project-members'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

/**
 * 移除项目成员
 */
export function useRemoveProjectMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: removeMember,
    onSuccess: () => {
      // 使所有项目成员查询失效
      queryClient.invalidateQueries({ queryKey: [...personnelKeys.all, 'project-members'] })
      // 使所有用户成员关系查询失效
      queryClient.invalidateQueries({ queryKey: [...personnelKeys.all, 'user-memberships'] })
      // ✅ 关键修复: 使项目列表查询失效,确保项目卡片显示的成员信息更新
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

// ============================================================================
// Workload Hooks
// ============================================================================

/**
 * 获取成员工作负载
 */
export function useMemberWorkload(userId: string | undefined) {
  return useQuery({
    queryKey: personnelKeys.memberWorkload(userId!),
    queryFn: () => fetchMemberWorkload(userId!),
    enabled: !!userId,
    staleTime: 1 * 60 * 1000, // 1 分钟
  })
}

// ============================================================================
// 批量操作和实用工具 Hooks
// ============================================================================

/**
 * 使所有人员相关查询失效
 */
export function useInvalidatePersonnelQueries() {
  const queryClient = useQueryClient()

  return () => {
    queryClient.invalidateQueries({ queryKey: personnelKeys.all })
  }
}

/**
 * 预取项目成员数据
 */
export function usePrefetchProjectMembers() {
  const queryClient = useQueryClient()

  return (projectId: string) => {
    queryClient.prefetchQuery({
      queryKey: personnelKeys.projectMembers(projectId),
      queryFn: () => fetchProjectMembers(projectId),
      staleTime: 2 * 60 * 1000,
    })
  }
}

// ============================================================================
// Task Assignees Hooks
// ============================================================================

/**
 * 获取任务责任人列表
 */
async function fetchTaskAssignees(taskId: string): Promise<TaskAssigneeWithUser[]> {
  const response = await fetch(`/api/task-assignees?task_id=${taskId}`)
  if (!response.ok) throw new Error('Failed to fetch task assignees')
  const data = await response.json()
  return data.assignees || []
}

/**
 * 添加任务责任人
 */
async function addTaskAssignee(assigneeData: TaskAssigneeInsert): Promise<TaskAssigneeWithUser> {
  const response = await fetch('/api/task-assignees', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(assigneeData),
  })
  if (!response.ok) throw new Error('Failed to add task assignee')
  const data = await response.json()
  return data.assignee
}

/**
 * 更新任务责任人角色
 */
async function updateTaskAssignee(
  assigneeId: string,
  updates: TaskAssigneeUpdate
): Promise<TaskAssigneeWithUser> {
  const response = await fetch(`/api/task-assignees/${assigneeId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  })
  if (!response.ok) throw new Error('Failed to update task assignee')
  const data = await response.json()
  return data.assignee
}

/**
 * 移除任务责任人
 */
async function removeTaskAssignee(assigneeId: string): Promise<void> {
  const response = await fetch(`/api/task-assignees/${assigneeId}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error('Failed to remove task assignee')
}

/**
 * 获取任务的责任人列表
 */
export function useTaskAssignees(taskId: string | undefined) {
  return useQuery({
    queryKey: [...personnelKeys.all, 'task-assignees', taskId],
    queryFn: () => fetchTaskAssignees(taskId!),
    enabled: !!taskId,
    staleTime: 2 * 60 * 1000, // 2 分钟
  })
}

/**
 * 添加任务责任人
 */
export function useAddTaskAssignee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: addTaskAssignee,
    onSuccess: (_, variables) => {
      // 使该任务的责任人列表失效
      queryClient.invalidateQueries({
        queryKey: [...personnelKeys.all, 'task-assignees', variables.task_id],
      })
    },
  })
}

/**
 * 更新任务责任人角色
 */
export function useUpdateTaskAssignee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ assigneeId, updates }: { assigneeId: string; updates: TaskAssigneeUpdate }) =>
      updateTaskAssignee(assigneeId, updates),
    onSuccess: () => {
      // 使所有任务责任人查询失效
      queryClient.invalidateQueries({ queryKey: [...personnelKeys.all, 'task-assignees'] })
    },
  })
}

/**
 * 移除任务责任人
 */
export function useRemoveTaskAssignee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: removeTaskAssignee,
    onSuccess: () => {
      // 使所有任务责任人查询失效
      queryClient.invalidateQueries({ queryKey: [...personnelKeys.all, 'task-assignees'] })
    },
  })
}
