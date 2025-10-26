/**
 * Hook to fetch member's tasks
 */

import { useQuery } from '@tanstack/react-query'

export const memberTasksKeys = {
  all: ['member-tasks'] as const,
  byMember: (memberId: string | null, status?: string) =>
    [...memberTasksKeys.all, memberId, status] as const,
}

async function fetchMemberTasks(memberId: string, status?: string) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)

  const url = `/api/team/${memberId}/tasks${params.toString() ? `?${params.toString()}` : ''}`
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error('Failed to fetch member tasks')
  }
  return response.json()
}

export function useMemberTasks(memberId: string | null, status?: string) {
  return useQuery({
    queryKey: memberTasksKeys.byMember(memberId, status),
    queryFn: () => fetchMemberTasks(memberId!, status),
    enabled: !!memberId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true,
  })
}
