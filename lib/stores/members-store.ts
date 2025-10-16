/**
 * 成员 UI 状态管理
 * 只管理 UI 状态,数据管理由 TanStack Query + API 负责
 *
 * 重要说明:
 * - 数据访问请使用 hooks/useMembers.ts 中的 TanStack Query hooks
 * - 本 Store 只管理临时 UI 状态(对话框、筛选条件、选中项等)
 */

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { MemberFilter, ProjectMemberRole } from '@/types/personnel'

// ============================================================================
// UI 状态类型
// ============================================================================

interface MembersUIState {
  // ========== 对话框状态 ==========
  /** 成员添加对话框是否打开 */
  isAddMemberDialogOpen: boolean
  /** 成员编辑对话框是否打开 */
  isEditMemberDialogOpen: boolean
  /** 成员详情对话框是否打开 */
  isMemberDetailDialogOpen: boolean

  // ========== 选中状态 ==========
  /** 当前选中的用户ID */
  selectedUserId: string | null
  /** 当前选中的项目ID(用于成员管理) */
  selectedProjectId: string | null
  /** 批量选中的成员ID列表 */
  selectedMemberIds: string[]

  // ========== 筛选条件 ==========
  /** 成员筛选条件 */
  memberFilter: MemberFilter
  /** 搜索关键词 */
  searchQuery: string

  // ========== 视图状态 ==========
  /** 成员列表视图模式 */
  viewMode: 'grid' | 'list' | 'compact'
  /** 是否显示工作负载 */
  showWorkload: boolean
  /** 排序字段 */
  sortBy: 'name' | 'role' | 'workload' | 'joinedAt'
  /** 排序方向 */
  sortDirection: 'asc' | 'desc'

  // ========== Actions ==========

  // 对话框操作
  openAddMemberDialog: (projectId: string) => void
  closeAddMemberDialog: () => void
  openEditMemberDialog: (userId: string, projectId: string) => void
  closeEditMemberDialog: () => void
  openMemberDetailDialog: (userId: string) => void
  closeMemberDetailDialog: () => void

  // 选中操作
  selectUser: (userId: string | null) => void
  selectProject: (projectId: string | null) => void
  toggleMemberSelection: (memberId: string) => void
  clearMemberSelection: () => void
  selectAllMembers: (memberIds: string[]) => void

  // 筛选操作
  setMemberFilter: (filter: Partial<MemberFilter>) => void
  clearMemberFilter: () => void
  setSearchQuery: (query: string) => void

  // 视图操作
  setViewMode: (mode: 'grid' | 'list' | 'compact') => void
  toggleWorkloadDisplay: () => void
  setSortBy: (field: 'name' | 'role' | 'workload' | 'joinedAt') => void
  toggleSortDirection: () => void

  // 重置
  reset: () => void
}

// ============================================================================
// 默认值
// ============================================================================

const defaultFilter: MemberFilter = {
  roles: undefined,
  statuses: ['active'], // 默认只显示活跃用户
  departments: undefined,
  skills: undefined,
  minAvailability: undefined,
  searchQuery: '',
}

const initialState = {
  // 对话框状态
  isAddMemberDialogOpen: false,
  isEditMemberDialogOpen: false,
  isMemberDetailDialogOpen: false,

  // 选中状态
  selectedUserId: null,
  selectedProjectId: null,
  selectedMemberIds: [],

  // 筛选条件
  memberFilter: defaultFilter,
  searchQuery: '',

  // 视图状态
  viewMode: 'grid' as const,
  showWorkload: true,
  sortBy: 'name' as const,
  sortDirection: 'asc' as const,
}

// ============================================================================
// Store 定义
// ============================================================================

export const useMembersUIStore = create<MembersUIState>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ========== 对话框操作 ==========

      openAddMemberDialog: (projectId: string) => {
        set({
          isAddMemberDialogOpen: true,
          selectedProjectId: projectId,
        })
      },

      closeAddMemberDialog: () => {
        set({
          isAddMemberDialogOpen: false,
          selectedProjectId: null,
        })
      },

      openEditMemberDialog: (userId: string, projectId: string) => {
        set({
          isEditMemberDialogOpen: true,
          selectedUserId: userId,
          selectedProjectId: projectId,
        })
      },

      closeEditMemberDialog: () => {
        set({
          isEditMemberDialogOpen: false,
          selectedUserId: null,
          selectedProjectId: null,
        })
      },

      openMemberDetailDialog: (userId: string) => {
        set({
          isMemberDetailDialogOpen: true,
          selectedUserId: userId,
        })
      },

      closeMemberDetailDialog: () => {
        set({
          isMemberDetailDialogOpen: false,
          selectedUserId: null,
        })
      },

      // ========== 选中操作 ==========

      selectUser: (userId: string | null) => {
        set({ selectedUserId: userId })
      },

      selectProject: (projectId: string | null) => {
        set({ selectedProjectId: projectId })
      },

      toggleMemberSelection: (memberId: string) => {
        const currentSelection = get().selectedMemberIds
        const isSelected = currentSelection.includes(memberId)

        if (isSelected) {
          set({
            selectedMemberIds: currentSelection.filter(id => id !== memberId)
          })
        } else {
          set({
            selectedMemberIds: [...currentSelection, memberId]
          })
        }
      },

      clearMemberSelection: () => {
        set({ selectedMemberIds: [] })
      },

      selectAllMembers: (memberIds: string[]) => {
        set({ selectedMemberIds: memberIds })
      },

      // ========== 筛选操作 ==========

      setMemberFilter: (filter: Partial<MemberFilter>) => {
        const currentFilter = get().memberFilter
        set({
          memberFilter: {
            ...currentFilter,
            ...filter,
          }
        })
      },

      clearMemberFilter: () => {
        set({ memberFilter: defaultFilter })
      },

      setSearchQuery: (query: string) => {
        set({ searchQuery: query })
      },

      // ========== 视图操作 ==========

      setViewMode: (mode: 'grid' | 'list' | 'compact') => {
        set({ viewMode: mode })
      },

      toggleWorkloadDisplay: () => {
        const current = get().showWorkload
        set({ showWorkload: !current })
      },

      setSortBy: (field: 'name' | 'role' | 'workload' | 'joinedAt') => {
        set({ sortBy: field })
      },

      toggleSortDirection: () => {
        const current = get().sortDirection
        set({ sortDirection: current === 'asc' ? 'desc' : 'asc' })
      },

      // ========== 重置 ==========

      reset: () => {
        set(initialState)
      },
    }),
    {
      name: 'members-ui-storage', // localStorage key
      storage: createJSONStorage(() => localStorage),
      // 只持久化视图偏好,不持久化临时状态
      partialize: (state) => ({
        viewMode: state.viewMode,
        showWorkload: state.showWorkload,
        sortBy: state.sortBy,
        sortDirection: state.sortDirection,
        memberFilter: {
          ...state.memberFilter,
          searchQuery: '', // 不持久化搜索词
        },
      }),
    }
  )
)

// ============================================================================
// 便捷导出(向后兼容)
// ============================================================================

/**
 * @deprecated 请使用 hooks/useMembers.ts 中的 TanStack Query hooks
 * 此导出仅用于向后兼容
 */
export const useMembersStore = useMembersUIStore
