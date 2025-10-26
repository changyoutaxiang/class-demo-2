/**
 * useTeamStats Hook
 *
 * Fetches team-level statistics using TanStack Query.
 * Implements 5-minute caching strategy as per the decision.
 *
 * @see docs/人员视角页面实施方案.md - Q4: 实时性要求
 */

import { useQuery } from '@tanstack/react-query'
import type { TeamStatsResponse } from '@/types/team'

export const teamKeys = {
  all: ['team'] as const,
  stats: () => [...teamKeys.all, 'stats'] as const,
  members: (filters?: Record<string, any>) =>
    [...teamKeys.all, 'members', filters] as const,
  member: (userId: string) => [...teamKeys.all, 'member', userId] as const,
  memberStats: (userId: string) =>
    [...teamKeys.all, 'member', userId, 'stats'] as const,
}

async function fetchTeamStats(): Promise<TeamStatsResponse> {
  const res = await fetch('/api/team/stats')
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to fetch team stats')
  }
  return res.json()
}

export function useTeamStats() {
  return useQuery({
    queryKey: teamKeys.stats(),
    queryFn: fetchTeamStats,
    staleTime: 5 * 60 * 1000, // 5 minutes (as per Q4 decision)
    refetchOnWindowFocus: true, // Refetch when window regains focus
  })
}
