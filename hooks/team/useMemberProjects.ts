/**
 * Hook to fetch member's projects
 */

import { useQuery } from '@tanstack/react-query'

export const memberProjectsKeys = {
  all: ['member-projects'] as const,
  byMember: (memberId: string | null) => [...memberProjectsKeys.all, memberId] as const,
}

async function fetchMemberProjects(memberId: string) {
  const response = await fetch(`/api/team/${memberId}/projects`)
  if (!response.ok) {
    throw new Error('Failed to fetch member projects')
  }
  return response.json()
}

export function useMemberProjects(memberId: string | null) {
  return useQuery({
    queryKey: memberProjectsKeys.byMember(memberId),
    queryFn: () => fetchMemberProjects(memberId!),
    enabled: !!memberId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  })
}
