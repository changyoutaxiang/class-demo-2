'use client'

import * as React from 'react'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { User, MemberSelectOption } from '@/types/user'
import { getAvailableUsersForProject } from '@/lib/data/mock-members'
import { getActiveUsers } from '@/lib/data/mock-users'
import { WORKLOAD_STATUS_CONFIG } from '@/lib/constants/workload-config'

interface UserSelectorWithSearchProps {
  value?: string
  onValueChange?: (value: string) => void
  projectId?: string
  excludeMembers?: boolean
  placeholder?: string
  disabled?: boolean
  className?: string
  showWorkloadDetails?: boolean
}

/**
 * UserSelectorWithSearch 组件 - 带搜索功能的用户选择器
 *
 * 功能增强：
 * - 实时搜索用户（按名称或邮箱）
 * - 工作负载详细信息显示
 * - 工作负载百分比进度条
 * - 可用性状态优先级排序
 * - 键盘导航支持
 */
export function UserSelectorWithSearch({
  value,
  onValueChange,
  projectId,
  excludeMembers = false,
  placeholder = '选择用户',
  disabled = false,
  className,
  showWorkloadDetails = true,
}: UserSelectorWithSearchProps) {
  const [open, setOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = React.useState('')
  const [allUsers, setAllUsers] = React.useState<MemberSelectOption[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // 搜索防抖处理
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  React.useEffect(() => {
    // 加载用户数据
    setIsLoading(true)
    try {
      if (projectId) {
        const availableUsers = getAvailableUsersForProject(projectId, {
          excludeMembers,
          statusFilter: ['active'],
        })
        setAllUsers(availableUsers)
      } else {
        const activeUsers = getActiveUsers()
        const userOptions: MemberSelectOption[] = activeUsers.map(user => ({
          value: user.id,
          label: user.name,
          user,
        }))
        setAllUsers(userOptions)
      }
    } finally {
      setIsLoading(false)
    }
  }, [projectId, excludeMembers])

  // 过滤用户（基于防抖后的搜索查询）
  const filteredUsers = React.useMemo(() => {
    if (!debouncedSearchQuery.trim()) {
      return allUsers
    }

    const query = debouncedSearchQuery.toLowerCase()
    return allUsers.filter(
      option =>
        option.user.name.toLowerCase().includes(query) ||
        option.user.email.toLowerCase().includes(query) ||
        option.user.department?.toLowerCase().includes(query)
    )
  }, [allUsers, debouncedSearchQuery])

  // 获取选中的用户
  const selectedUser = React.useMemo(
    () => allUsers.find(u => u.value === value),
    [allUsers, value]
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('w-full justify-between', className)}
          disabled={disabled}
        >
          {selectedUser ? (
            <UserOptionCompact user={selectedUser.user} />
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="start">
        <div className="flex items-center border-b px-3">
          <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
          <Input
            placeholder="搜索用户名、邮箱或部门..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        <ScrollArea className="h-[300px]">
          <div className="p-1">
            {isLoading ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                加载中...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                {searchQuery ? '未找到匹配的用户' : '暂无可用用户'}
              </div>
            ) : (
              filteredUsers.map((option: any) => (
                <button
                  key={option.value}
                  onClick={() => {
                    onValueChange?.(option.value)
                    setOpen(false)
                    setSearchQuery('')
                  }}
                  className={cn(
                    'relative flex w-full items-center gap-2 rounded-sm px-2 py-2 text-sm outline-none cursor-pointer transition-colors',
                    'hover:bg-accent hover:text-accent-foreground',
                    'focus:bg-accent focus:text-accent-foreground',
                    value === option.value && 'bg-accent'
                  )}
                >
                  {value === option.value && (
                    <Check className="h-4 w-4 shrink-0" />
                  )}
                  <UserOptionDetailed
                    user={option.user}
                    workload={option.workload}
                    showWorkloadDetails={showWorkloadDetails}
                    isCompact={!value || value !== option.value}
                  />
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}

/**
 * UserOptionCompact - 紧凑型用户显示（用于按钮）
 * 可导出复用于其他组件
 */
export interface UserOptionCompactProps {
  user: User
}

export const UserOptionCompact = React.memo(function UserOptionCompact({
  user,
}: UserOptionCompactProps) {
  return (
    <div className="flex items-center gap-2 min-w-0 flex-1">
      <Avatar className="h-6 w-6">
        <AvatarImage src={user.avatar} alt={user.name} />
        <AvatarFallback>{user.name.slice(0, 2)}</AvatarFallback>
      </Avatar>
      <span className="truncate">{user.name}</span>
    </div>
  )
})

/**
 * UserOptionDetailed - 详细用户选项显示
 * 可导出复用于其他组件
 */
export interface UserOptionDetailedProps {
  user: User
  workload?: MemberSelectOption['workload']
  showWorkloadDetails?: boolean
  isCompact?: boolean
}

export const UserOptionDetailed = React.memo(function UserOptionDetailed({
  user,
  workload,
  showWorkloadDetails = true,
  isCompact = false,
}: UserOptionDetailedProps) {
  const workloadConfig = workload ? WORKLOAD_STATUS_CONFIG[workload.availability] : null

  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2">
        <Avatar className="h-8 w-8">
          <AvatarImage src={user.avatar} alt={user.name} />
          <AvatarFallback>{user.name.slice(0, 2)}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">{user.name}</span>
            {user.department && (
              <span className="text-xs text-muted-foreground truncate">
                {user.department}
              </span>
            )}
          </div>
          {!isCompact && user.position && (
            <p className="text-xs text-muted-foreground truncate">
              {user.position}
            </p>
          )}
        </div>
        {workloadConfig && (
          <Badge
            variant={workloadConfig.badgeVariant}
            className={cn('text-xs shrink-0', workloadConfig.badgeClassName)}
          >
            {workloadConfig.label}
          </Badge>
        )}
      </div>

      {/* 工作负载详细信息 */}
      {!isCompact && showWorkloadDetails && workload && (
        <div className="mt-2 ml-10 space-y-1">
          <WorkloadIndicator workload={workload} />
        </div>
      )}
    </div>
  )
})

/**
 * WorkloadIndicator - 工作负载指示器
 * 可导出复用于其他组件
 */
export interface WorkloadIndicatorProps {
  workload: NonNullable<MemberSelectOption['workload']>
}

export const WorkloadIndicator = React.memo(function WorkloadIndicator({
  workload,
}: WorkloadIndicatorProps) {
  if (!workload) return null

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">工作负载</span>
        <span className="font-medium">{workload.workload_percentage}%</span>
      </div>
      <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
        <div
          className={cn(
            'h-full transition-all',
            workload.availability === 'available' && 'bg-green-500',
            workload.availability === 'busy' && 'bg-yellow-500',
            workload.availability === 'overloaded' && 'bg-red-500'
          )}
          style={{ width: `${Math.min(workload.workload_percentage, 100)}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{workload.total_allocated_hours}h 已分配</span>
        <span>{workload.task_count} 个任务</span>
      </div>
    </div>
  )
})
