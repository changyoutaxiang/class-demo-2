'use client'

/**
 * Member List Component - MVP Version
 *
 * Displays list of team members with basic search.
 * Clicking a member shows their detail view.
 */

import { useState } from 'react'
import { Search, Users } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { useTeamStore } from '@/lib/stores/team-store'
import { useTeamMembers } from '@/hooks/team/useTeamMembers'
import { useDebounce } from '@/hooks/use-debounce'

export default function MemberList() {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300) // 300ms debounce
  const { setSelectedMember, selectedMemberId } = useTeamStore()

  const { data, isLoading } = useTeamMembers({
    filters: { search: debouncedSearch, department: '', status: '', workload: '' },
    sort: { field: 'name', order: 'asc' },
  })

  const members = data?.data || []

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="搜索成员..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Members count */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Users className="h-4 w-4" />
        <span>{data?.pagination.total || 0} 名成员</span>
      </div>

      {/* Member cards */}
      <div className="space-y-2">
        {isLoading ? (
          <MemberListSkeleton />
        ) : members.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            暂无成员
          </div>
        ) : (
          members.map((member) => (
            <Card
              key={member.id}
              className={`p-3 cursor-pointer transition-colors hover:bg-slate-800 ${
                selectedMemberId === member.id ? 'bg-slate-800 border-primary' : ''
              }`}
              onClick={() => setSelectedMember(member.id)}
            >
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={member.avatar || undefined} alt={member.name} />
                  <AvatarFallback>{member.name[0]}</AvatarFallback>
                </Avatar>

                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{member.name}</p>
                  <p className="text-sm text-muted-foreground truncate">
                    {member.department || '未分配部门'}
                  </p>
                </div>

                <WorkloadBadge level={member.workload_level} />
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}

function WorkloadBadge({ level }: { level: 'light' | 'medium' | 'heavy' }) {
  const config = {
    light: { label: '轻', className: 'bg-green-500/10 text-green-500' },
    medium: { label: '中', className: 'bg-yellow-500/10 text-yellow-500' },
    heavy: { label: '重', className: 'bg-red-500/10 text-red-500' },
  }

  const { label, className } = config[level]

  return (
    <Badge variant="secondary" className={className}>
      {label}
    </Badge>
  )
}

function MemberListSkeleton() {
  return (
    <>
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-16 bg-slate-800 rounded animate-pulse" />
      ))}
    </>
  )
}
