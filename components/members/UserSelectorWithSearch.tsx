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
import type { User } from '@/types/personnel'
import { toast } from 'sonner'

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

interface UserOption {
  value: string
  label: string
  user: User
}

/**
 * UserSelectorWithSearch 组件 - 带搜索功能的用户选择器
 *
 * 功能增强：
 * - 实时搜索用户（按名称或邮箱）
 * - 从真实数据库获取用户列表
 * - 支持活跃用户筛选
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
  const [allUsers, setAllUsers] = React.useState<UserOption[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  // 搜索防抖处理
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  // 加载用户数据
  React.useEffect(() => {
    const fetchUsers = async () => {
      setIsLoading(true)
      setError(null)

      try {
        if (projectId && excludeMembers) {
          // 如果指定了项目ID且需要排除已有成员，需要同时获取用户和项目成员
          const [usersRes, membersRes] = await Promise.all([
            fetch('/api/users?status=active'),
            fetch(`/api/project-members?project_id=${projectId}`)
          ])

          if (!usersRes.ok) {
            throw new Error('获取用户列表失败')
          }

          const usersData = await usersRes.json()
          const users: User[] = usersData.users || []

          // 如果获取项目成员成功，过滤掉已有成员
          if (membersRes.ok) {
            const membersData = await membersRes.json()
            const memberIds = new Set((membersData.members || []).map((m: any) => m.user_id))
            const filteredUsers = users.filter(u => !memberIds.has(u.id))

            const options: UserOption[] = filteredUsers.map(user => ({
              value: user.id,
              label: user.name,
              user,
            }))
            setAllUsers(options)
          } else {
            // 如果获取项目成员失败，仍然显示所有用户
            const options: UserOption[] = users.map(user => ({
              value: user.id,
              label: user.name,
              user,
            }))
            setAllUsers(options)
          }
        } else {
          // 只获取活跃用户
          const response = await fetch('/api/users?status=active')

          if (!response.ok) {
            throw new Error('获取用户列表失败')
          }

          const data = await response.json()
          const users: User[] = data.users || []

          const options: UserOption[] = users.map(user => ({
            value: user.id,
            label: user.name,
            user,
          }))

          setAllUsers(options)
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '加载用户失败'
        console.error('获取用户列表失败:', err)
        setError(errorMsg)
        toast.error(errorMsg)
      } finally {
        setIsLoading(false)
      }
    }

    fetchUsers()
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
            {error && (
              <div className="py-4 px-2 text-center text-sm text-red-400">
                {error}
              </div>
            )}
            {isLoading ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                加载中...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                {searchQuery ? '未找到匹配的用户' : '暂无可用用户'}
              </div>
            ) : (
              filteredUsers.map((option) => (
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
  isCompact?: boolean
}

export const UserOptionDetailed = React.memo(function UserOptionDetailed({
  user,
  isCompact = false,
}: UserOptionDetailedProps) {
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
          {!isCompact && user.email && (
            <p className="text-xs text-muted-foreground truncate">
              {user.email}
            </p>
          )}
        </div>
        {user.status !== 'active' && (
          <Badge variant="secondary" className="text-xs shrink-0">
            {user.status === 'inactive' ? '未激活' : '休假中'}
          </Badge>
        )}
      </div>
    </div>
  )
})
