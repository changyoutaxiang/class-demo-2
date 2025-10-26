/**
 * useMemberStats Hook
 *
 * Fetches detailed statistics for a specific team member.
 * Implements 5-minute caching strategy.
 *
 * @see docs/人员视角页面实施方案.md - API 设计
 */

import { useQuery } from '@tanstack/react-query'
import type { MemberStatsResponse } from '@/types/team'
import { teamKeys } from './useTeamStats'

async function fetchMemberStats(userId: string): Promise<MemberStatsResponse> {
  const res = await fetch(`/api/team/${userId}/stats`)
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to fetch member stats')
  }
  return res.json()
}

export function useMemberStats(userId: string | null) {
  return useQuery({
    queryKey: teamKeys.memberStats(userId || ''),
    queryFn: () => fetchMemberStats(userId!),
    enabled: !!userId, // Only run query if userId is provided
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  })
}
