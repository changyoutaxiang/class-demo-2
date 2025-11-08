'use client'

import { useMemo } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Badge } from '@/components/ui/badge'
import { useActiveUsers } from '@/store/collaboration-store'
import { cn } from '@/lib/utils'
import { Eye, Edit, Plus } from 'lucide-react'
import { useTimezone } from '@/lib/hooks/useTimezone'

interface ActiveUsersIndicatorProps {
  resourceId: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
  showActivity?: boolean
  maxUsers?: number
}

export function ActiveUsersIndicator({
  resourceId,
  className,
  size = 'sm',
  showActivity = true,
  maxUsers = 3
}: ActiveUsersIndicatorProps) {
  const { formatters } = useTimezone()
  const activeUsers = useActiveUsers(resourceId)

  const { editingUsers, viewingUsers, creatingUsers } = useMemo(() => {
    const editing = activeUsers.filter(user => user.activity_type === 'editing')
    const viewing = activeUsers.filter(user => user.activity_type === 'viewing')
    const creating = activeUsers.filter(user => user.activity_type === 'creating')

    return {
      editingUsers: editing,
      viewingUsers: viewing,
      creatingUsers: creating
    }
  }, [activeUsers])

  const totalUsers = activeUsers.length
  const visibleUsers = activeUsers.slice(0, maxUsers)
  const hiddenCount = Math.max(0, totalUsers - maxUsers)

  const sizeClasses = {
    sm: 'h-6 w-6 text-xs',
    md: 'h-8 w-8 text-sm',
    lg: 'h-10 w-10 text-base'
  }

  const getActivityIcon = (activityType: string) => {
    switch (activityType) {
      case 'editing':
        return <Edit className="h-3 w-3" />
      case 'creating':
        return <Plus className="h-3 w-3" />
      default:
        return <Eye className="h-3 w-3" />
    }
  }

  const getActivityColor = (activityType: string) => {
    switch (activityType) {
      case 'editing':
        return 'bg-orange-500 text-white'
      case 'creating':
        return 'bg-green-500 text-white'
      default:
        return 'bg-blue-500 text-white'
    }
  }

  const getActivityText = (activityType: string) => {
    switch (activityType) {
      case 'editing':
        return '正在编辑'
      case 'creating':
        return '正在创建'
      default:
        return '正在查看'
    }
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  if (totalUsers === 0) {
    return null
  }

  return (
    <TooltipProvider>
      <div className={cn('flex items-center space-x-1', className)}>
        {/* 用户头像 */}
        <div className="flex -space-x-1">
          {visibleUsers.map((user: any) => (
            <Tooltip key={user.user_id}>
              <TooltipTrigger asChild>
                <div className="relative">
                  <Avatar className={cn(sizeClasses[size], 'border-2 border-white ring-2 ring-gray-200')}>
                    <AvatarImage src={""} alt={user.user_name} />
                    <AvatarFallback className={cn(
                      'font-semibold text-white',
                      getActivityColor(user.activity_type)
                    )}>
                      {getInitials(user.user_name)}
                    </AvatarFallback>
                  </Avatar>

                  {/* 活动状态指示器 */}
                  {showActivity && (
                    <div className={cn(
                      'absolute -bottom-1 -right-1 rounded-full p-0.5',
                      getActivityColor(user.activity_type),
                      'border border-white'
                    )}>
                      {getActivityIcon(user.activity_type)}
                    </div>
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <div className="text-sm">
                  <div className="font-medium">{user.user_name}</div>
                  <div className="text-gray-500">{getActivityText(user.activity_type)}</div>
                  <div className="text-xs text-gray-400">
                    {formatters.formatTime(user.last_seen)}
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          ))}

          {/* 隐藏用户数量指示器 */}
          {hiddenCount > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className={cn(
                  'flex items-center justify-center rounded-full bg-gray-200 border-2 border-white',
                  sizeClasses[size]
                )}>
                  <span className="text-gray-600 font-medium">+{hiddenCount}</span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <div className="text-sm">
                  还有 {hiddenCount} 个用户在活动
                </div>
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* 活动状态摘要 */}
        {showActivity && totalUsers > 0 && (
          <div className="flex space-x-1">
            {editingUsers.length > 0 && (
              <Badge variant="secondary" className="bg-orange-100 text-orange-800 text-xs">
                <Edit className="h-3 w-3 mr-1" />
                {editingUsers.length}人编辑
              </Badge>
            )}
            {creatingUsers.length > 0 && (
              <Badge variant="secondary" className="bg-green-100 text-green-800 text-xs">
                <Plus className="h-3 w-3 mr-1" />
                {creatingUsers.length}人创建
              </Badge>
            )}
            {viewingUsers.length > 0 && editingUsers.length === 0 && creatingUsers.length === 0 && (
              <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-xs">
                <Eye className="h-3 w-3 mr-1" />
                {viewingUsers.length}人查看
              </Badge>
            )}
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}

// 专门用于编辑警告的组件
export function EditingWarning({
  resourceId,
  className
}: {
  resourceId: string
  className?: string
}) {
  const activeUsers = useActiveUsers(resourceId)
  const editingUsers = useMemo(() => {
    return activeUsers.filter(user => user.activity_type === 'editing')
  }, [activeUsers])

  if (editingUsers.length === 0) {
    return null
  }

  return (
    <div className={cn(
      'flex items-center space-x-2 px-3 py-2 bg-orange-50 border border-orange-200 rounded-md',
      className
    )}>
      <Edit className="h-4 w-4 text-orange-600" />
      <span className="text-sm text-orange-800">
        {editingUsers.length === 1 ? (
          <>{editingUsers[0].user_name} 正在编辑此项目</>
        ) : (
          <>{editingUsers.length} 个用户正在编辑此项目</>
        )}
      </span>
    </div>
  )
}