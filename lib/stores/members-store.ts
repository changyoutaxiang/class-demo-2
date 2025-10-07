import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { User, ProjectMember, MemberWorkload, MemberRole } from '@/types/user'
import { mockUsers } from '@/lib/data/mock-users'
import { mockProjectMembers } from '@/lib/data/mock-members'
import {
  calculateAvailability,
  validateWorkHours,
  WORK_HOURS_LIMITS,
} from '@/lib/constants/workload'

interface MembersState {
  // 状态
  users: User[]
  projectMembers: ProjectMember[]
  initialized: boolean

  // 用户操作
  getUsers: () => User[]
  getUserById: (userId: string) => User | undefined
  getActiveUsers: () => User[]

  // 项目成员操作
  getProjectMembers: (projectId: string) => ProjectMember[]
  addProjectMember: (
    projectId: string,
    userId: string,
    role?: MemberRole
  ) => ProjectMember | null
  removeProjectMember: (projectId: string, userId: string) => boolean
  updateMemberRole: (
    projectId: string,
    userId: string,
    role: MemberRole
  ) => ProjectMember | null
  updateMemberWorkload: (
    projectId: string,
    userId: string,
    allocatedHours: number,
    actualHours?: number
  ) => ProjectMember | null

  // 工作负载计算
  calculateUserWorkload: (userId: string, projectId?: string) => MemberWorkload | null
  getProjectMembersWorkload: (projectId: string) => MemberWorkload[]

  // 初始化
  initialize: () => void
  reset: () => void
}

export const useMembersStore = create<MembersState>()(
  persist(
    (set, get) => ({
      // 初始状态
      users: [],
      projectMembers: [],
      initialized: false,

      // 获取所有用户
      getUsers: () => {
        const state = get()
        // 懒加载初始化
        if (!state.initialized) {
          state.initialize()
        }
        return state.users
      },

      // 根据ID获取用户
      getUserById: (userId: string) => {
        const state = get()
        if (!state.initialized) {
          state.initialize()
        }
        return state.users.find((user) => user.id === userId)
      },

      // 获取活跃用户
      getActiveUsers: () => {
        const state = get()
        if (!state.initialized) {
          state.initialize()
        }
        return state.users.filter((user: any) => user.status === 'active')
      },

      // 获取项目成员
      getProjectMembers: (projectId: string) => {
        const state = get()
        if (!state.initialized) {
          state.initialize()
        }
        return state.projectMembers
          .filter((member: any) => member.project_id === projectId)
          .map((member: any) => ({
            ...member,
            user: state.getUserById(member.user_id),
          }))
          .filter((member: any) => member.user !== undefined)
      },

      // 添加项目成员
      addProjectMember: (projectId: string, userId: string, role: MemberRole = 'member') => {
        const state = get()
        if (!state.initialized) {
          state.initialize()
        }

        // 检查是否已经是成员
        const exists = state.projectMembers.some(
          (m) => m.project_id === projectId && m.user_id === userId
        )
        if (exists) {
          console.warn(`用户 ${userId} 已经是项目 ${projectId} 的成员`)
          return null
        }

        const newMember: ProjectMember = {
          id: `member-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          project_id: projectId,
          user_id: userId,
          role,
          joined_at: new Date().toISOString(),
          allocated_hours: 0,
          actual_hours: 0,
        }

        set((state) => ({
          projectMembers: [...state.projectMembers, newMember],
        }))

        return {
          ...newMember,
          user: state.getUserById(userId),
        }
      },

      // 移除项目成员
      removeProjectMember: (projectId: string, userId: string) => {
        const state = get()
        const index = state.projectMembers.findIndex(
          (m) => m.project_id === projectId && m.user_id === userId
        )

        if (index !== -1) {
          set((state) => ({
            projectMembers: state.projectMembers.filter((_, i) => i !== index),
          }))
          return true
        }

        return false
      },

      // 更新成员角色
      updateMemberRole: (projectId: string, userId: string, role: MemberRole) => {
        const state = get()
        const memberIndex = state.projectMembers.findIndex(
          (m) => m.project_id === projectId && m.user_id === userId
        )

        if (memberIndex !== -1) {
          const updatedMembers = [...state.projectMembers]
          updatedMembers[memberIndex] = {
            ...updatedMembers[memberIndex],
            role,
          }

          set({ projectMembers: updatedMembers })

          return {
            ...updatedMembers[memberIndex],
            user: state.getUserById(userId),
          }
        }

        return null
      },

      // 更新成员工作负载
      updateMemberWorkload: (
        projectId: string,
        userId: string,
        allocatedHours: number,
        actualHours?: number
      ) => {
        // 验证工作时长
        try {
          validateWorkHours(allocatedHours, 'weekly')
          if (actualHours !== undefined) {
            validateWorkHours(actualHours, 'weekly')
          }
        } catch (error) {
          console.error('工作时长验证失败:', error)
          return null
        }

        const state = get()
        const memberIndex = state.projectMembers.findIndex(
          (m) => m.project_id === projectId && m.user_id === userId
        )

        if (memberIndex !== -1) {
          const updatedMembers = [...state.projectMembers]
          updatedMembers[memberIndex] = {
            ...updatedMembers[memberIndex],
            allocated_hours: allocatedHours,
            actual_hours: actualHours ?? updatedMembers[memberIndex].actual_hours,
          }

          set({ projectMembers: updatedMembers })

          return {
            ...updatedMembers[memberIndex],
            user: state.getUserById(userId),
          }
        }

        return null
      },

      // 计算用户工作负载
      calculateUserWorkload: (userId: string, projectId?: string) => {
        const state = get()
        const user = state.getUserById(userId)
        if (!user) {
          return null
        }

        // 获取用户所有项目的工作负载
        const userProjects = state.projectMembers.filter((m: any) => m.user_id === userId)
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
          const projectMember = state.projectMembers.find(
            (m) => m.project_id === projectId && m.user_id === userId
          )
          projectAllocatedHours = projectMember?.allocated_hours || 0
          projectActualHours = projectMember?.actual_hours || 0
        }

        // 计算工作负载百分比
        const maxWeeklyHours = user.max_weekly_hours || WORK_HOURS_LIMITS.DEFAULT_WEEKLY_HOURS
        const workloadPercentage = Math.round((totalAllocatedHours / maxWeeklyHours) * 100)

        // 确定可用性状态
        const availability = calculateAvailability(workloadPercentage)

        // 计算任务数量（简化版本）
        const taskCount = userProjects.length * 3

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
          weekly_hours: totalAllocatedHours,
        }
      },

      // 获取项目成员工作负载列表
      getProjectMembersWorkload: (projectId: string) => {
        const state = get()
        const members = state.getProjectMembers(projectId)
        return members
          .map((member: any) => state.calculateUserWorkload(member.user_id, projectId))
          .filter((workload): workload is MemberWorkload => workload !== null)
      },

      // 初始化数据
      initialize: () => {
        const state = get()
        if (state.initialized) {
          return
        }

        // 如果localStorage中没有数据，使用mock数据初始化
        if (state.users.length === 0) {
          set({
            users: mockUsers,
            projectMembers: mockProjectMembers,
            initialized: true,
          })
        } else {
          set({ initialized: true })
        }
      },

      // 重置数据
      reset: () => {
        set({
          users: mockUsers,
          projectMembers: mockProjectMembers,
          initialized: true,
        })
      },
    }),
    {
      name: 'members-storage', // localStorage key
      storage: createJSONStorage(() => localStorage),
      // 只持久化必要的数据
      partialize: (state) => ({
        users: state.users,
        projectMembers: state.projectMembers,
        initialized: state.initialized,
      }),
    }
  )
)

// 导出兼容的函数接口（用于替换mock-members.ts中的函数）
export const getProjectMembers = (projectId: string) => {
  return useMembersStore.getState().getProjectMembers(projectId)
}

export const getUserById = (userId: string) => {
  return useMembersStore.getState().getUserById(userId)
}

export const getActiveUsers = () => {
  return useMembersStore.getState().getActiveUsers()
}

export const calculateUserWorkload = (userId: string, projectId?: string) => {
  return useMembersStore.getState().calculateUserWorkload(userId, projectId)
}

export const getProjectMembersWorkload = (projectId: string) => {
  return useMembersStore.getState().getProjectMembersWorkload(projectId)
}

export const addProjectMember = (
  projectId: string,
  userId: string,
  role?: MemberRole
) => {
  return useMembersStore.getState().addProjectMember(projectId, userId, role)
}

export const removeProjectMember = (projectId: string, userId: string) => {
  return useMembersStore.getState().removeProjectMember(projectId, userId)
}

export const updateMemberRole = (
  projectId: string,
  userId: string,
  role: MemberRole
) => {
  return useMembersStore.getState().updateMemberRole(projectId, userId, role)
}

export const updateMemberWorkload = (
  projectId: string,
  userId: string,
  allocatedHours: number,
  actualHours?: number
) => {
  return useMembersStore.getState().updateMemberWorkload(
    projectId,
    userId,
    allocatedHours,
    actualHours
  )
}

// 获取可分配给项目的用户（包括工作负载信息）
export const getAvailableUsersForProject = (
  projectId: string,
  options?: {
    excludeMembers?: boolean
    statusFilter?: string[]
    maxWorkload?: number
  }
) => {
  const store = useMembersStore.getState()
  let availableUsers = store.getActiveUsers()

  // 过滤用户状态
  if (options?.statusFilter && options.statusFilter.length > 0) {
    availableUsers = availableUsers.filter((user: any) =>
      options.statusFilter!.includes(user.status)
    )
  }

  // 排除已经是成员的用户
  if (options?.excludeMembers) {
    const memberIds = store.getProjectMembers(projectId).map((m: any) => m.user_id)
    availableUsers = availableUsers.filter((user: any) => !memberIds.includes(user.id))
  }

  // 计算工作负载
  let usersWithWorkload = availableUsers.map((user: any) => {
    const workload = store.calculateUserWorkload(user.id, projectId)
    return {
      value: user.id,
      label: user.name,
      user,
      workload: workload || undefined,
    }
  })

  // 过滤工作负载
  if (options?.maxWorkload !== undefined) {
    usersWithWorkload = usersWithWorkload.filter(
      (option) =>
        option.workload && option.workload.workload_percentage <= options.maxWorkload!
    )
  }

  // 按工作负载排序
  usersWithWorkload.sort((a, b) => {
    const aWorkload = a.workload?.workload_percentage ?? 0
    const bWorkload = b.workload?.workload_percentage ?? 0
    return aWorkload - bWorkload
  })

  return usersWithWorkload
}
