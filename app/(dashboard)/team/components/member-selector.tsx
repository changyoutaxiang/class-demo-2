'use client'

/**
 * Member Selector Component
 *
 * Compact dropdown selector for team members with search functionality.
 * Replaces the vertical member list to save space.
 */

import { useState } from 'react'
import { Check, ChevronsUpDown, Users, User } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { useTeamStore } from '@/lib/stores/team-store'
import { useTeamMembers } from '@/hooks/team/useTeamMembers'

export default function MemberSelector() {
  const [open, setOpen] = useState(false)
  const { selectedMemberId, setSelectedMember, currentView, setView } = useTeamStore()

  const { data, isLoading } = useTeamMembers({
    filters: { search: '', department: '', status: '', workload: '' },
    sort: { field: 'name', order: 'asc' },
  })

  const members = data?.data || []
  const selectedMember = members.find((m) => m.id === selectedMemberId)

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Users className="h-4 w-4" />
        <span>{data?.pagination.total || 0} 名成员</span>
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-[400px] justify-between"
          >
            {currentView === 'overview' ? (
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                团队概览
              </span>
            ) : selectedMember ? (
              <span className="flex items-center gap-2">
                <User className="h-4 w-4" />
                {selectedMember.name}
                <WorkloadBadge level={selectedMember.workload_level} />
              </span>
            ) : (
              <span className="text-muted-foreground">选择成员...</span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0" align="start">
          <Command>
            <CommandInput placeholder="搜索成员..." />
            <CommandList>
              <CommandEmpty>
                {isLoading ? '加载中...' : '未找到成员'}
              </CommandEmpty>
              <CommandGroup>
                {/* Team overview option */}
                <CommandItem
                  value="overview"
                  onSelect={() => {
                    setView('overview')
                    setOpen(false)
                  }}
                  className="cursor-pointer"
                >
                  <Check
                    className={cn(
                      'mr-2 h-4 w-4',
                      currentView === 'overview' ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  <Users className="mr-2 h-4 w-4" />
                  <span>团队概览</span>
                </CommandItem>

                {/* Member list */}
                {members.map((member) => (
                  <CommandItem
                    key={member.id}
                    value={member.id}
                    onSelect={(value) => {
                      setSelectedMember(value)
                      setOpen(false)
                    }}
                    className="cursor-pointer"
                  >
                    <Check
                      className={cn(
                        'mr-2 h-4 w-4',
                        selectedMemberId === member.id ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    <User className="mr-2 h-4 w-4" />
                    <div className="flex items-center justify-between flex-1 gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="truncate">{member.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {member.department || '未分配部门'}
                        </p>
                      </div>
                      <WorkloadBadge level={member.workload_level} />
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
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
    <Badge variant="secondary" className={`${className} text-xs`}>
      {label}
    </Badge>
  )
}
