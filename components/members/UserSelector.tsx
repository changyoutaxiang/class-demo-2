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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useActiveUsers } from '@/hooks/use-personnel'
import type { User, UserSkill } from '@/types/personnel'
import { Search, Filter, X } from 'lucide-react'

// ============================================================================
// 类型守卫和工具函数
// ============================================================================

/**
 * 防抖 Hook
 */
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = React.useState<T>(value)

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    return () => {
      clearTimeout(handler)
    }
  }, [value, delay])

  return debouncedValue
}

/**
 * 解析用户技能数据
 * 处理数据库 Json 类型到 UserSkill[] 的转换
 * 增强类型验证,确保数据完整性
 */
function parseUserSkills(skills: unknown): UserSkill[] {
  if (!skills) return []

  try {
    let skillArray: unknown[] = []

    // 如果已经是数组,直接使用
    if (Array.isArray(skills)) {
      skillArray = skills
    }
    // 如果是 JSON 字符串,先解析
    else if (typeof skills === 'string') {
      const parsed = JSON.parse(skills)
      if (!Array.isArray(parsed)) {
        return []
      }
      skillArray = parsed
    } else {
      return []
    }

    // 更严格的类型守卫,检查所有必需字段
    return skillArray.filter(
      (skill): skill is UserSkill =>
        typeof skill === 'object' &&
        skill !== null &&
        'name' in skill &&
        typeof skill.name === 'string' &&
        skill.name.trim().length > 0 // 确保不是空字符串
    )
  } catch (error) {
    console.error('Failed to parse user skills:', error)
    return []
  }
}

// ============================================================================
// 类型定义
// ============================================================================

interface UserSelectorProps {
  value?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  size?: 'sm' | 'default'
  showFilters?: boolean // 是否显示筛选功能
}

interface FilterState {
  searchQuery: string
  departments: string[]
  skills: string[]
}

// ============================================================================
// UserSelector 组件
// ============================================================================

/**
 * UserSelector 组件 - 用户选择器
 *
 * 功能:
 * - 从真实 API 获取用户列表
 * - 显示用户头像、名称、部门
 * - 支持搜索筛选
 * - 可选技能/部门筛选
 */
export function UserSelector({
  value,
  onValueChange,
  placeholder = '选择用户',
  disabled = false,
  className,
  size = 'default',
  showFilters = false,
}: UserSelectorProps) {
  // 使用 TanStack Query 获取真实数据
  const { data: users = [], isLoading, error, refetch } = useActiveUsers()

  // 筛选状态 - 使用函数初始化避免重复创建对象
  const [filters, setFilters] = React.useState<FilterState>(() => ({
    searchQuery: '',
    departments: [],
    skills: [],
  }))

  // 防抖搜索查询 - 300ms 延迟
  const debouncedSearchQuery = useDebounce(filters.searchQuery, 300)

  // 筛选后的用户列表
  const filteredUsers = React.useMemo(() => {
    let result = users

    // 搜索筛选 - 使用防抖后的查询,明确处理 null 值
    if (debouncedSearchQuery) {
      const query = debouncedSearchQuery.toLowerCase()
      result = result.filter(
        user =>
          user.name.toLowerCase().includes(query) ||
          user.email.toLowerCase().includes(query) ||
          (user.department !== null && user.department !== undefined &&
           user.department.toLowerCase().includes(query))
      )
    }

    // 部门筛选
    if (filters.departments.length > 0) {
      result = result.filter(user => {
        // 支持"未分配部门"选项
        if (filters.departments.includes('未分配部门')) {
          return !user.department || filters.departments.includes(user.department)
        }
        return user.department && filters.departments.includes(user.department)
      })
    }

    // 技能筛选 - 使用类型守卫函数
    if (filters.skills.length > 0) {
      result = result.filter(user => {
        const userSkills = parseUserSkills(user.skills)
        return userSkills.some(skill =>
          filters.skills.includes(skill.name)
        )
      })
    }

    return result
  }, [users, debouncedSearchQuery, filters.departments, filters.skills])

  // 获取所有唯一的部门
  const allDepartments = React.useMemo(() => {
    const depts = new Set<string>()
    let hasNoDepartment = false

    users.forEach(user => {
      if (user.department) {
        depts.add(user.department)
      } else {
        hasNoDepartment = true
      }
    })

    const result = Array.from(depts).sort()
    // 如果有无部门用户,添加到列表开头
    if (hasNoDepartment) {
      result.unshift('未分配部门')
    }
    return result
  }, [users])

  // 获取所有唯一的技能
  const allSkills = React.useMemo(() => {
    const skillsSet = new Set<string>()
    users.forEach(user => {
      const userSkills = parseUserSkills(user.skills)
      userSkills.forEach(skill => skillsSet.add(skill.name))
    })
    return Array.from(skillsSet).sort()
  }, [users])

  // 获取选中的用户
  const selectedUser = React.useMemo(
    () => users.find(u => u.id === value),
    [users, value]
  )

  // 清除筛选 - 使用 useCallback 优化
  const clearFilters = React.useCallback(() => {
    setFilters({
      searchQuery: '',
      departments: [],
      skills: [],
    })
  }, [])

  const hasActiveFilters = React.useMemo(
    () =>
      Boolean(debouncedSearchQuery) ||
      filters.departments.length > 0 ||
      filters.skills.length > 0,
    [debouncedSearchQuery, filters.departments.length, filters.skills.length]
  )

  return (
    <div className="flex gap-2">
      <Select value={value} onValueChange={onValueChange} disabled={disabled || isLoading}>
        <SelectTrigger className={cn('w-full', size === 'sm' && 'h-8 text-sm', className)}>
          <SelectValue placeholder={isLoading ? '加载中...' : placeholder}>
            {selectedUser ? (
              <UserOption user={selectedUser} />
            ) : null}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {/* 搜索框 */}
          <div className="p-2 border-b">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="搜索用户..."
                value={filters.searchQuery}
                onChange={(e) => setFilters(prev => ({ ...prev, searchQuery: e.target.value }))}
                className="pl-8 h-9"
              />
            </div>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="w-full mt-2"
              >
                <X className="h-3 w-3 mr-1" />
                清除筛选
              </Button>
            )}
          </div>

          <SelectGroup>
            <SelectLabel>选择用户 ({filteredUsers.length})</SelectLabel>
            {filteredUsers.map(user => (
              <SelectItem key={user.id} value={user.id}>
                <UserOption user={user} showDepartment />
              </SelectItem>
            ))}
            {filteredUsers.length === 0 && !isLoading && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                {hasActiveFilters ? '没有符合条件的用户' : '暂无可用用户'}
              </div>
            )}
            {isLoading && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                加载中...
              </div>
            )}
            {error && (
              <div className="py-6 px-4 text-center">
                <p className="text-sm text-destructive mb-3">加载用户失败</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetch()}
                  className="w-full"
                >
                  重试
                </Button>
              </div>
            )}
          </SelectGroup>
        </SelectContent>
      </Select>

      {/* 高级筛选按钮 */}
      {showFilters && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size={size === 'sm' ? 'sm' : 'default'}
              className={cn(size === 'sm' && 'h-8')}
            >
              <Filter className="h-4 w-4" />
              {hasActiveFilters && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 rounded-full p-0 flex items-center justify-center">
                  {(filters.departments.length + filters.skills.length)}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80" align="end">
            <div className="space-y-4">
              <div>
                <h4 className="font-medium mb-2">筛选条件</h4>
              </div>

              {/* 部门筛选 */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">部门</Label>
                <div className="flex flex-wrap gap-2">
                  {allDepartments.map(dept => (
                    <Badge
                      key={dept}
                      variant={filters.departments.includes(dept) ? 'default' : 'outline'}
                      className="cursor-pointer"
                      onClick={() => {
                        setFilters(prev => ({
                          ...prev,
                          departments: prev.departments.includes(dept)
                            ? prev.departments.filter(d => d !== dept)
                            : [...prev.departments, dept]
                        }))
                      }}
                    >
                      {dept}
                    </Badge>
                  ))}
                  {allDepartments.length === 0 && (
                    <span className="text-sm text-muted-foreground">暂无部门</span>
                  )}
                </div>
              </div>

              {/* 技能筛选 */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">技能</Label>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {allSkills.slice(0, 20).map(skill => (
                    <Badge
                      key={skill}
                      variant={filters.skills.includes(skill) ? 'default' : 'outline'}
                      className="cursor-pointer"
                      onClick={() => {
                        setFilters(prev => ({
                          ...prev,
                          skills: prev.skills.includes(skill)
                            ? prev.skills.filter(s => s !== skill)
                            : [...prev.skills, skill]
                        }))
                      }}
                    >
                      {skill}
                    </Badge>
                  ))}
                  {allSkills.length === 0 && (
                    <span className="text-sm text-muted-foreground">暂无技能</span>
                  )}
                </div>
                {allSkills.length > 20 && (
                  <span className="text-xs text-muted-foreground">
                    显示前20个技能
                  </span>
                )}
              </div>

              {/* 操作按钮 */}
              <div className="flex gap-2 pt-2 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearFilters}
                  className="flex-1"
                  disabled={!hasActiveFilters}
                >
                  清除
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

// ============================================================================
// 子组件
// ============================================================================

/**
 * UserOption 组件 - 用户选项显示
 * 使用 React.memo 优化性能
 */
interface UserOptionProps {
  user: User
  showDepartment?: boolean
}

const UserOption = React.memo(function UserOption({
  user,
  showDepartment = false
}: UserOptionProps) {
  return (
    <div className="flex items-center gap-2 w-full">
      <Avatar className="h-6 w-6">
        <AvatarImage src={user.avatar || undefined} alt={user.name} />
        <AvatarFallback>
          {user.name.slice(0, 2)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">{user.name}</span>
          {showDepartment && user.department && (
            <span className="text-xs text-muted-foreground truncate">
              {user.department}
            </span>
          )}
        </div>
      </div>
    </div>
  )
})

/**
 * 用户头像显示组件(用于其他场景)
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
      <AvatarImage src={user.avatar || undefined} alt={user.name} />
      <AvatarFallback>
        {user.name.slice(0, 2)}
      </AvatarFallback>
    </Avatar>
  )
})

/**
 * 用户显示组件(头像 + 名称)
 * 根据 userId 获取并显示用户信息
 * 使用 React.memo 优化性能
 */
interface UserDisplayProps {
  userId: string
  showDepartment?: boolean
  showAvatar?: boolean
  avatarSize?: 'xs' | 'sm' | 'default' | 'lg'
  className?: string
}

export const UserDisplay = React.memo(function UserDisplay({
  userId,
  showDepartment = false,
  showAvatar = true,
  avatarSize = 'sm',
  className,
}: UserDisplayProps) {
  const { data: users = [] } = useActiveUsers()
  const user = users.find(u => u.id === userId)

  // 加载状态
  if (!user) {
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
})
