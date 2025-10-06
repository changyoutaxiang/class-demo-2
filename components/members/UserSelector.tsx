'use client'

import * as React from 'react'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { User, MemberSelectOption } from '@/types/user'
import {
  getAvailableUsersForProject,
  useMembersStore,
} from '@/lib/stores/members-store'

// 工作负载状态显示配置
const WORKLOAD_CONFIG = {
  available: {
    label: '空闲',
    variant: 'secondary' as const,
    className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  },
  busy: {
    label: '繁忙',
    variant: 'secondary' as const,
    className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  },
  overloaded: {
    label: '超负荷',
    variant: 'destructive' as const,
    className: '',
  },
} as const

interface UserSelectorProps {
  value?: string
  onValueChange?: (value: string) => void
  projectId?: string
  excludeMembers?: boolean
  placeholder?: string
  disabled?: boolean
  className?: string
  size?: 'sm' | 'default'
}

/**
 * UserSelector 组件 - 用户选择器
 *
 * 功能：
 * - 显示用户列表供选择
 * - 显示用户头像、名称、部门
 * - 显示工作负载状态（available/busy/overloaded）
 * - 支持项目上下文过滤
 * - 可选择排除已有成员
 */
export function UserSelector({
  value,
  onValueChange,
  projectId,
  excludeMembers = false,
  placeholder = '选择用户',
  disabled = false,
  className,
  size = 'default',
}: UserSelectorProps) {
  const [users, setUsers] = React.useState<MemberSelectOption[]>([])

  // 加载用户数据的回调（使用useCallback优化性能）
  const loadUsers = React.useCallback(() => {
    // 确保store已初始化
    const store = useMembersStore.getState()
    if (!store.initialized) {
      store.initialize()
    }

    if (projectId) {
      // 如果提供了项目ID，获取可用于该项目的用户（包含工作负载信息）
      const availableUsers = getAvailableUsersForProject(projectId, {
        excludeMembers,
        statusFilter: ['active'],
      })
      setUsers(availableUsers)
    } else {
      // 否则获取所有活跃用户
      const activeUsers = store.getActiveUsers()
      const userOptions: MemberSelectOption[] = activeUsers.map(user => ({
        value: user.id,
        label: user.name,
        user,
      }))
      setUsers(userOptions)
    }
  }, [projectId, excludeMembers])

  React.useEffect(() => {
    loadUsers()
  }, [loadUsers])

  // 获取选中的用户（使用 useMemo 优化性能）
  const selectedUser = React.useMemo(
    () => users.find(u => u.value === value),
    [users, value]
  )

  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger className={cn('w-full', size === 'sm' && 'h-8 text-sm', className)}>
        <SelectValue placeholder={placeholder}>
          {selectedUser ? (
            <UserOption user={selectedUser.user} workload={selectedUser.workload} />
          ) : value ? (
            // 如果有value但找不到用户，直接从store查询显示
            <UserOptionFallback userId={value} />
          ) : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>选择用户</SelectLabel>
          {users.map(option => (
            <SelectItem key={option.value} value={option.value}>
              <UserOption user={option.user} workload={option.workload} />
            </SelectItem>
          ))}
          {users.length === 0 && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              暂无可用用户
            </div>
          )}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

/**
 * UserOption 组件 - 用户选项显示
 * 使用 React.memo 优化性能，避免不必要的重渲染
 */
interface UserOptionProps {
  user: User
  workload?: MemberSelectOption['workload']
  showWorkload?: boolean
}

const UserOption = React.memo(function UserOption({
  user,
  workload,
  showWorkload = true
}: UserOptionProps) {
  // 获取工作负载状态的显示配置
  const workloadConfig = workload ? WORKLOAD_CONFIG[workload.availability] : null

  return (
    <div className="flex items-center gap-2 w-full">
      <Avatar className="h-6 w-6">
        <AvatarImage src={user.avatar} alt={user.name} />
        <AvatarFallback>
          {user.name.slice(0, 2)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">{user.name}</span>
          {user.department && (
            <span className="text-xs text-muted-foreground truncate">
              {user.department}
            </span>
          )}
        </div>
      </div>
      {showWorkload && workload && workloadConfig && (
        <Badge
          variant={workloadConfig.variant}
          className={cn('text-xs', workloadConfig.className)}
        >
          {workloadConfig.label}
        </Badge>
      )}
    </div>
  )
})

/**
 * UserOptionFallback - 用户选项fallback显示
 * 当在users列表中找不到用户时，直接从store查询显示
 */
const UserOptionFallback = React.memo(function UserOptionFallback({ userId }: { userId: string }) {
  const user = useMembersStore.getState().getUserById(userId)

  if (!user) {
    return <span className="text-sm text-muted-foreground">用户ID: {userId}</span>
  }

  return (
    <div className="flex items-center gap-2 w-full">
      <Avatar className="h-6 w-6">
        <AvatarImage src={user.avatar} alt={user.name} />
        <AvatarFallback>
          {user.name.slice(0, 2)}
        </AvatarFallback>
      </Avatar>
      <span className="text-sm font-medium truncate">{user.name}</span>
    </div>
  )
})

/**
 * 用户头像显示组件（用于其他场景）
 * 使用 React.memo 优化性能
 */
interface UserAvatarProps {
  user: User
  size?: 'xs' | 'sm' | 'default' | 'lg'
  className?: string
}

const SIZE_CLASSES = {
  xs: 'h-6 w-6',
  sm: 'h-8 w-8',
  default: 'h-10 w-10',
  lg: 'h-12 w-12',
} as const

export const UserAvatar = React.memo(function UserAvatar({
  user,
  size = 'default',
  className,
}: UserAvatarProps) {
  return (
    <Avatar className={cn(SIZE_CLASSES[size], className)}>
      <AvatarImage src={user.avatar} alt={user.name} />
      <AvatarFallback>
        {user.name.slice(0, 2)}
      </AvatarFallback>
    </Avatar>
  )
})

/**
 * 用户显示组件（头像 + 名称）
 * 根据 userId 获取并显示用户信息
 * 使用 React.memo 优化性能，避免不必要的重渲染
 */
interface UserDisplayProps {
  userId: string
  showDepartment?: boolean
  showAvatar?: boolean
  avatarSize?: 'xs' | 'sm' | 'default' | 'lg'
  className?: string
  onError?: (error: Error) => void
}

export const UserDisplay = React.memo(function UserDisplay({
  userId,
  showDepartment = false,
  showAvatar = true,
  avatarSize = 'sm',
  className,
  onError,
}: UserDisplayProps) {
  const [user, setUser] = React.useState<User | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)

  React.useEffect(() => {
    // 添加取消标志避免内存泄漏
    let isCancelled = false

    try {
      // 直接从store获取用户数据，避免hook依赖导致的重复渲染
      const userData = useMembersStore.getState().getUserById(userId)

      if (!isCancelled) {
        setUser(userData || null)
        setIsLoading(false)

        // 如果用户不存在且提供了错误回调
        if (!userData && onError) {
          onError(new Error(`User not found: ${userId}`))
        }
      }
    } catch (error) {
      if (!isCancelled && onError) {
        onError(error as Error)
      }
      if (!isCancelled) {
        setIsLoading(false)
      }
    }

    // 清理函数：避免组件卸载后的状态更新
    return () => {
      isCancelled = true
    }
  }, [userId, onError]) // 只依赖userId和onError，不依赖getUserById函数

  // 加载状态
  if (isLoading || !user) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        {showAvatar && (
          <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
        )}
        <div className="flex flex-col gap-1">
          <div className="h-4 w-20 bg-muted rounded animate-pulse" />
          {showDepartment && (
            <div className="h-3 w-16 bg-muted rounded animate-pulse" />
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {showAvatar && <UserAvatar user={user} size={avatarSize} />}
      <div className="flex flex-col">
        <span className="text-sm font-medium">{user.name}</span>
        {showDepartment && user.department && (
          <span className="text-xs text-muted-foreground">{user.department}</span>
        )}
      </div>
    </div>
  )
}, (prevProps, nextProps) => {
  // 自定义比较函数，避免不必要的重渲染
  return (
    prevProps.userId === nextProps.userId &&
    prevProps.showDepartment === nextProps.showDepartment &&
    prevProps.showAvatar === nextProps.showAvatar &&
    prevProps.avatarSize === nextProps.avatarSize &&
    prevProps.className === nextProps.className &&
    prevProps.onError === nextProps.onError
  )
})
