'use client'

import React, { useCallback, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ActiveUsersIndicator, EditingWarning } from './active-users-indicator'
import { useUserActivity, useEditingActivity } from '@/hooks/use-user-activity'
import { useIsUserEditing } from '@/store/collaboration-store'
import { cn } from '@/lib/utils'
import { AlertTriangle, Edit, Lock } from 'lucide-react'

interface CollaborativeTaskCardProps {
  task: {
    id: string
    name: string
    status: string
    priority: string
    [key: string]: any
  }
  children: React.ReactNode
  className?: string
  onEdit?: () => void
  onView?: () => void
  disabled?: boolean
}

export function CollaborativeTaskCard({
  task,
  children,
  className,
  onEdit,
  onView,
  disabled = false
}: CollaborativeTaskCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  const isOtherUserEditing = useIsUserEditing(task.id, true)

  // 追踪查看活动
  useUserActivity({
    resourceType: 'task',
    resourceId: task.id,
    activityType: 'viewing',
    autoStart: true
  })

  // 编辑活动管理
  const { startEditing, stopEditing } = useEditingActivity('task', task.id)

  const handleCardClick = useCallback(() => {
    if (disabled || isOtherUserEditing) {
      return
    }

    if (onView) {
      onView()
    }
  }, [disabled, isOtherUserEditing, onView])

  const handleEditClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()

    if (disabled || isOtherUserEditing) {
      return
    }

    startEditing()
    if (onEdit) {
      onEdit()
    }
  }, [disabled, isOtherUserEditing, startEditing, onEdit])

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true)
  }, [])

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false)
    stopEditing()
  }, [stopEditing])

  const cardClassName = cn(
    'relative transition-all duration-200 cursor-pointer',
    {
      // 正常状态
      'hover:shadow-md hover:scale-[1.02]': !disabled && !isOtherUserEditing,

      // 其他用户正在编辑时的状态
      'ring-2 ring-orange-300 bg-orange-50/50': isOtherUserEditing,

      // 禁用状态
      'opacity-50 cursor-not-allowed': disabled,

      // 悬停状态增强
      'shadow-lg scale-[1.02]': isHovered && !disabled && !isOtherUserEditing,
    },
    className
  )

  return (
    <Card
      className={cardClassName}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleCardClick}
    >
      {/* 协作状态指示器 */}
      <div className="absolute top-2 right-2 z-10">
        <ActiveUsersIndicator
          resourceId={task.id}
          size="sm"
          showActivity={true}
          maxUsers={2}
        />
      </div>

      {/* 编辑锁定指示器 */}
      {isOtherUserEditing && (
        <div className="absolute top-2 left-2 z-10">
          <Badge variant="secondary" className="bg-orange-100 text-orange-800 text-xs">
            <Lock className="h-3 w-3 mr-1" />
            编辑中
          </Badge>
        </div>
      )}

      <CardContent className="p-4">
        {/* 编辑警告 */}
        {isOtherUserEditing && (
          <EditingWarning resourceId={task.id} className="mb-3" />
        )}

        {/* 任务内容 */}
        <div className={cn(
          'transition-opacity duration-200',
          { 'opacity-75': isOtherUserEditing }
        )}>
          {children}
        </div>

        {/* 底部操作栏 */}
        <div className={cn(
          'flex items-center justify-between mt-4 pt-3 border-t border-gray-100 opacity-0 transition-opacity duration-200',
          { 'opacity-100': isHovered && !isOtherUserEditing }
        )}>
          <div className="flex items-center space-x-2">
            <Badge
              variant={task.priority === 'high' ? 'destructive' : 'secondary'}
              className="text-xs"
            >
              {task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}
            </Badge>
            <Badge variant="outline" className="text-xs">
              {task.status}
            </Badge>
          </div>

          {!isOtherUserEditing && (
            <button
              onClick={handleEditClick}
              className="flex items-center space-x-1 px-2 py-1 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
            >
              <Edit className="h-3 w-3" />
              <span>编辑</span>
            </button>
          )}
        </div>

        {/* 冲突提示 */}
        {isOtherUserEditing && isHovered && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/90 rounded-lg">
            <div className="text-center p-4">
              <AlertTriangle className="h-8 w-8 text-orange-500 mx-auto mb-2" />
              <p className="text-sm text-gray-600">其他用户正在编辑此任务</p>
              <p className="text-xs text-gray-500 mt-1">请稍后再试</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// 简化版本，仅显示协作状态
export function CollaborativeTaskIndicator({
  taskId,
  className
}: {
  taskId: string
  className?: string
}) {
  const isOtherUserEditing = useIsUserEditing(taskId, true)

  return (
    <div className={cn('flex items-center space-x-2', className)}>
      <ActiveUsersIndicator
        resourceId={taskId}
        size="sm"
        showActivity={true}
        maxUsers={3}
      />

      {isOtherUserEditing && (
        <Badge variant="secondary" className="bg-orange-100 text-orange-800 text-xs">
          <Edit className="h-3 w-3 mr-1" />
          编辑中
        </Badge>
      )}
    </div>
  )
}