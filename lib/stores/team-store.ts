/**
 * Team Page Zustand Store
 *
 * Manages client-side state for the team page including:
 * - Current view (overview vs member detail)
 * - Selected member
 * - Active tab
 * - Filters and sorting
 *
 * @see docs/人员视角页面实施方案.md - 状态管理
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  TeamView,
  MemberTab,
  MemberFilters,
  MemberSort,
} from '@/types/team'

interface TeamStore {
  // View state
  currentView: TeamView
  selectedMemberId: string | null
  activeTab: MemberTab

  // Filters and sort
  filters: MemberFilters
  sort: MemberSort

  // Search query
  searchQuery: string

  // Actions
  setView: (view: TeamView) => void
  setSelectedMember: (memberId: string | null) => void
  setActiveTab: (tab: MemberTab) => void
  setFilters: (filters: Partial<MemberFilters>) => void
  setSort: (sort: MemberSort) => void
  setSearchQuery: (query: string) => void
  resetFilters: () => void
  reset: () => void
}

const initialFilters: MemberFilters = {
  search: '',
  department: '',
  status: '',
  workload: '',
}

const initialSort: MemberSort = {
  field: 'name',
  order: 'asc',
}

export const useTeamStore = create<TeamStore>()(
  persist(
    (set) => ({
      // Initial state
      currentView: 'overview',
      selectedMemberId: null,
      activeTab: 'overview',
      filters: initialFilters,
      sort: initialSort,
      searchQuery: '',

      // Actions
      setView: (view) => set({ currentView: view }),

      setSelectedMember: (memberId) =>
        set({
          selectedMemberId: memberId,
          currentView: memberId ? 'member' : 'overview',
        }),

      setActiveTab: (tab) => set({ activeTab: tab }),

      setFilters: (newFilters) =>
        set((state) => ({
          filters: { ...state.filters, ...newFilters },
        })),

      setSort: (sort) => set({ sort }),

      setSearchQuery: (query) =>
        set({
          searchQuery: query,
          filters: { ...initialFilters, search: query },
        }),

      resetFilters: () =>
        set({
          filters: initialFilters,
          searchQuery: '',
        }),

      reset: () =>
        set({
          currentView: 'overview',
          selectedMemberId: null,
          activeTab: 'overview',
          filters: initialFilters,
          sort: initialSort,
          searchQuery: '',
        }),
    }),
    {
      name: 'team-store',
      partialize: (state) => ({
        // Only persist these fields
        currentView: state.currentView,
        selectedMemberId: state.selectedMemberId,
        activeTab: state.activeTab,
        filters: state.filters,
        sort: state.sort,
      }),
    }
  )
)
