'use client'

import * as React from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  MoreVertical,
  Mail,
  UserCog,
  UserX,
  Clock,
  TrendingUp,
  Briefcase,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { ProjectMemberWithUser, MemberWorkload } from '@/types/personnel'

// 角色显示配置
const ROLE_CONFIG = {
  owner: {
    label: '项目所有者',
    variant: 'default' as const,
    className: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  },
  admin: {
    label: '管理员',
    variant: 'default' as const,
    className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  },
  member: {
    label: '成员',
    variant: 'secondary' as const,
    className: 'bg-gray-100 text-gray-800 dark:bg-gray-800/30 dark:text-gray-400',
  },
  viewer: {
    label: '观察者',
    variant: 'outline' as const,
    className: '',
  },
} as const

// 工作负载状态配置
const WORKLOAD_CONFIG = {
  available: {
    label: '空闲',
    color: 'bg-green-500',
    textColor: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-50 dark:bg-green-950/30',
  },
  busy: {
    label: '繁忙',
    color: 'bg-yellow-500',
    textColor: 'text-yellow-700 dark:text-yellow-400',
    bgColor: 'bg-yellow-50 dark:bg-yellow-950/30',
  },
  overloaded: {
    label: '超负荷',
    color: 'bg-red-500',
    textColor: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-50 dark:bg-red-950/30',
  },
} as const

interface MemberCardProps {
  member: ProjectMemberWithUser
  workload?: MemberWorkload
  onEditRole?: (member: ProjectMemberWithUser) => void
  onRemove?: (member: ProjectMemberWithUser) => void
  onEditWorkload?: (member: ProjectMemberWithUser) => void
  className?: string
  variant?: 'default' | 'compact'
}

/**
 * 格式化日期为中文格式
 */
const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

/**
 * 处理邮件点击
 */
const handleEmailClick = (email: string | undefined) => {
  if (email) {
    window.open(`mailto:${email}`, '_self')
  }
}

/**
 * MemberCard 组件 - 成员信息卡片
 *
 * 功能：
 * - 显示成员基本信息（头像、姓名、职位、部门）
 * - 显示成员在项目中的角色
 * - 显示工作负载信息和可视化进度条
 * - 显示成员技能标签
 * - 提供操作菜单（编辑角色、编辑工时、移除成员）
 */
export const MemberCard = React.memo(function MemberCard({
  member,
  workload,
  onEditRole,
  onRemove,
  onEditWorkload,
  className,
  variant = 'default',
}: MemberCardProps) {
  const user = member.user

  if (!user) {
    return null
  }

  // 获取角色配置
  const roleConfig = ROLE_CONFIG[member.role as keyof typeof ROLE_CONFIG]

  // 获取工作负载配置(根据利用率计算状态)
  const getWorkloadStatus = (rate: number): keyof typeof WORKLOAD_CONFIG => {
    if (rate >= 90) return 'overloaded'
    if (rate >= 70) return 'busy'
    return 'available'
  }

  const workloadConfig = workload
    ? WORKLOAD_CONFIG[getWorkloadStatus(workload.utilizationRate)]
    : null

  // 紧凑模式
  if (variant === 'compact') {
    return (
      <Card className={cn('overflow-hidden', className)}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-4">
            {/* 左侧：头像和基本信息 */}
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Avatar className="h-10 w-10 flex-shrink-0">
                <AvatarImage src={user.avatar || undefined} alt={user.name} />
                <AvatarFallback>{user.name.slice(0, 2)}</AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-sm truncate">{user.name}</h4>
                  <Badge
                    variant={roleConfig.variant}
                    className={cn('text-xs', roleConfig.className)}
                  >
                    {roleConfig.label}
                  </Badge>
                </div>

                <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                  {user.position && (
                    <span className="truncate">{user.position}</span>
                  )}
                  {user.department && (
                    <>
                      <span>•</span>
                      <span className="truncate">{user.department}</span>
                    </>
                  )}
                </div>

                {/* 工作负载 */}
                {workload && workloadConfig && (
                  <div className="mt-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={workloadConfig.textColor}>
                        {workloadConfig.label}
                      </span>
                      <span className="text-muted-foreground">
                        {Math.round(workload.utilizationRate)}%
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 右侧：操作菜单 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0"
                  aria-label="成员操作菜单"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.preventDefault()
                    handleEmailClick(user.email)
                  }}
                  disabled={!user.email}
                >
                  <Mail className="mr-2 h-4 w-4" />
                  发送邮件
                </DropdownMenuItem>
                {onEditRole && (
                  <DropdownMenuItem onClick={() => onEditRole(member)}>
                    <UserCog className="mr-2 h-4 w-4" />
                    编辑角色
                  </DropdownMenuItem>
                )}
                {onEditWorkload && (
                  <DropdownMenuItem onClick={() => onEditWorkload(member)}>
                    <Clock className="mr-2 h-4 w-4" />
                    编辑工时
                  </DropdownMenuItem>
                )}
                {onRemove && member.role !== 'owner' && (
                  <DropdownMenuItem
                    onClick={() => onRemove(member)}
                    className="text-destructive focus:text-destructive"
                  >
                    <UserX className="mr-2 h-4 w-4" />
                    移除成员
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>
      </Card>
    )
  }

  // 默认完整模式
  return (
    <Card className={cn('overflow-hidden transition-shadow hover:shadow-md', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          {/* 头像和基本信息 */}
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <Avatar className="h-12 w-12 flex-shrink-0">
              <AvatarImage src={user.avatar || undefined} alt={user.name} />
              <AvatarFallback>{user.name.slice(0, 2)}</AvatarFallback>
            </Avatar>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold text-base truncate">{user.name}</h3>
              </div>

              <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                {user.position && (
                  <div className="flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 flex-shrink-0" />
                    <span className="truncate">{user.position}</span>
                  </div>
                )}
                {user.department && (
                  <span className="truncate">{user.department}</span>
                )}
                {user.email && (
                  <a
                    href={`mailto:${user.email}`}
                    className="flex items-center gap-1.5 text-primary hover:underline truncate"
                  >
                    <Mail className="h-3.5 w-3.5 flex-shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* 操作菜单 */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                aria-label="成员操作菜单"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={(e) => {
                  e.preventDefault()
                  handleEmailClick(user.email)
                }}
                disabled={!user.email}
              >
                <Mail className="mr-2 h-4 w-4" />
                发送邮件
              </DropdownMenuItem>
              {onEditRole && (
                <DropdownMenuItem onClick={() => onEditRole(member)}>
                  <UserCog className="mr-2 h-4 w-4" />
                  编辑角色
                </DropdownMenuItem>
              )}
              {onEditWorkload && (
                <DropdownMenuItem onClick={() => onEditWorkload(member)}>
                  <Clock className="mr-2 h-4 w-4" />
                  编辑工时
                </DropdownMenuItem>
              )}
              {onRemove && member.role !== 'owner' && (
                <DropdownMenuItem
                  onClick={() => onRemove(member)}
                  className="text-destructive focus:text-destructive"
                >
                  <UserX className="mr-2 h-4 w-4" />
                  移除成员
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 角色标签 */}
        <div className="flex items-center gap-2">
          <Badge
            variant={roleConfig.variant}
            className={cn('text-xs', roleConfig.className)}
          >
            {roleConfig.label}
          </Badge>
          {user.status === 'on_leave' && (
            <Badge variant="outline" className="text-xs">
              请假中
            </Badge>
          )}
        </div>

        {/* 工作负载信息 */}
        {workload && workloadConfig && (
          <div className={cn(
            'p-3 rounded-lg space-y-3',
            workloadConfig.bgColor
          )}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className={cn('h-4 w-4', workloadConfig.textColor)} />
                <span className={cn('text-sm font-medium', workloadConfig.textColor)}>
                  {workloadConfig.label}
                </span>
              </div>
              <span className={cn('text-sm font-semibold', workloadConfig.textColor)}>
                {Math.round(workload.utilizationRate)}%
              </span>
            </div>

            {/* 工作负载进度条 */}
            <Progress
              value={workload.utilizationRate}
              className="h-2"
              indicatorClassName={workloadConfig.color}
            />

            {/* 工时统计 */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-muted-foreground mb-0.5">分配工时</div>
                <div className="font-medium">
                  {workload.totalAllocatedHours}h
                </div>
              </div>
              <div>
                <div className="text-muted-foreground mb-0.5">实际工时</div>
                <div className="font-medium">
                  {workload.totalActualHours}h
                </div>
              </div>
              <div>
                <div className="text-muted-foreground mb-0.5">每周上限</div>
                <div className="font-medium">
                  {workload.maxWeeklyHours}h / 周
                </div>
              </div>
              <div>
                <div className="text-muted-foreground mb-0.5">项目数量</div>
                <div className="font-medium">
                  {workload.projects.length} 个
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 技能标签 */}
        {user.skills && Array.isArray(user.skills) && user.skills.length > 0 && (
          <div>
            <div className="text-xs text-muted-foreground mb-2">技能</div>
            <div className="flex flex-wrap gap-1.5">
              {user.skills.map((skill: any, index: number) => (
                <Badge
                  key={index}
                  variant="outline"
                  className="text-xs font-normal"
                >
                  {skill.name}
                  {skill.level === 'expert' && ' ⭐'}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* 加入时间 */}
        {member.joined_at && (
          <div className="text-xs text-muted-foreground pt-2 border-t">
            加入时间: {formatDate(member.joined_at)}
          </div>
        )}
      </CardContent>
    </Card>
  )
})

/**
 * MemberCardSkeleton - 成员卡片骨架屏
 */
export function MemberCardSkeleton({ variant = 'default' }: { variant?: 'default' | 'compact' }) {
  if (variant === 'compact') {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-24 bg-muted rounded animate-pulse" />
              <div className="h-3 w-32 bg-muted rounded animate-pulse" />
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="h-12 w-12 rounded-full bg-muted animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-32 bg-muted rounded animate-pulse" />
            <div className="h-3 w-40 bg-muted rounded animate-pulse" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-6 w-20 bg-muted rounded animate-pulse" />
        <div className="p-3 space-y-3 bg-muted/50 rounded-lg">
          <div className="h-4 w-full bg-muted rounded animate-pulse" />
          <div className="h-2 w-full bg-muted rounded animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-8 bg-muted rounded animate-pulse" />
            <div className="h-8 bg-muted rounded animate-pulse" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
