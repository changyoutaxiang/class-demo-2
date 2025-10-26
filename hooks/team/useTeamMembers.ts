/**
 * useTeamMembers Hook
 *
 * Fetches paginated team members list with filtering and sorting.
 * Implements 5-minute caching strategy.
 *
 * @see docs/人员视角页面实施方案.md - API 设计
 */

import { useQuery } from '@tanstack/react-query'
import type { TeamMembersResponse, MemberFilters, MemberSort } from '@/types/team'
import { teamKeys } from './useTeamStats'

interface UseTeamMembersOptions {
  filters?: Partial<MemberFilters>
  sort?: MemberSort
  limit?: number
  offset?: number
}

async function fetchTeamMembers(
  options: UseTeamMembersOptions = {}
): Promise<TeamMembersResponse> {
  const { filters = {}, sort, limit = 20, offset = 0 } = options

  const params = new URLSearchParams()

  // Add filters
  if (filters.search) params.append('search', filters.search)
  if (filters.department) params.append('department', filters.department)
  if (filters.status) params.append('status', filters.status)
  if (filters.workload) params.append('workload', filters.workload)

  // Add sorting
  if (sort) {
    params.append('sort', sort.field)
    params.append('order', sort.order)
  }

  // Add pagination
  params.append('limit', limit.toString())
  params.append('offset', offset.toString())

  const res = await fetch(`/api/team/members?${params.toString()}`)
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to fetch team members')
  }
  return res.json()
}

export function useTeamMembers(options: UseTeamMembersOptions = {}) {
  return useQuery({
    queryKey: teamKeys.members(options),
    queryFn: () => fetchTeamMembers(options),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  })
}
