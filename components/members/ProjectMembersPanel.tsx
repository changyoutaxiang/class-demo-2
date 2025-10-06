'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  UserPlus,
  Search,
  Grid3x3,
  List,
  Users,
  TrendingUp,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { MemberCard, MemberCardSkeleton } from './MemberCard'
import { UserSelector } from './UserSelector'
import { ProjectMember, MemberRole } from '@/types/user'
import { useMembersStore } from '@/lib/stores/members-store'

interface ProjectMembersPanelProps {
  projectId: string
  currentUserId?: string
  currentUserRole?: MemberRole
  className?: string
}

type ViewMode = 'grid' | 'list'

/**
 * ProjectMembersPanel 组件 - 项目成员管理面板
 *
 * 功能：
 * - 显示项目所有成员（网格/列表视图）
 * - 添加新成员到项目
 * - 编辑成员角色和工时
 * - 移除项目成员
 * - 搜索和过滤成员
 * - 显示团队工作负载统计
 */
export function ProjectMembersPanel({
  projectId,
  currentUserId,
  currentUserRole = 'viewer',
  className,
}: ProjectMembersPanelProps) {
  // 状态管理
  const [members, setMembers] = React.useState<ProjectMember[]>([])
  const [workloads, setWorkloads] = React.useState<ReturnType<typeof getProjectMembersWorkload>>([])
  const [loading, setLoading] = React.useState(true)
  const [searchQuery, setSearchQuery] = React.useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = React.useState('')
  const [roleFilter, setRoleFilter] = React.useState<MemberRole | 'all'>('all')
  const [viewMode, setViewMode] = React.useState<ViewMode>('grid')

  // 添加成员对话框状态
  const [addMemberOpen, setAddMemberOpen] = React.useState(false)
  const [selectedUserId, setSelectedUserId] = React.useState<string>('')
  const [selectedRole, setSelectedRole] = React.useState<MemberRole>('member')

  // 编辑角色对话框状态
  const [editRoleOpen, setEditRoleOpen] = React.useState(false)
  const [editingMember, setEditingMember] = React.useState<ProjectMember | null>(null)
  const [editRole, setEditRole] = React.useState<MemberRole>('member')

  // 编辑工时对话框状态
  const [editWorkloadOpen, setEditWorkloadOpen] = React.useState(false)
  const [editingWorkloadMember, setEditingWorkloadMember] = React.useState<ProjectMember | null>(null)
  const [allocatedHours, setAllocatedHours] = React.useState<string>('0')

  // 获取store方法和状态
  const {
    getProjectMembers,
    getProjectMembersWorkload,
    addProjectMember: addMember,
    removeProjectMember: removeMember,
    updateMemberRole: updateRole,
    updateMemberWorkload: updateWorkload,
    projectMembers: storeProjectMembers, // 订阅store中的projectMembers
  } = useMembersStore()

  // 检查当前用户是否有管理权限
  const canManageMembers = React.useMemo(() => {
    return currentUserRole === 'owner' || currentUserRole === 'admin'
  }, [currentUserRole])

  // 加载项目成员数据
  const loadMembers = React.useCallback(() => {
    setLoading(true)
    try {
      const projectMembers = getProjectMembers(projectId)
      const membersWorkload = getProjectMembersWorkload(projectId)
      setMembers(projectMembers)
      setWorkloads(membersWorkload)
    } catch (error) {
      console.error('加载成员数据失败:', error)
    } finally {
      setLoading(false)
    }
  }, [projectId, getProjectMembers, getProjectMembersWorkload])

  // 初始加载
  React.useEffect(() => {
    loadMembers()
  }, [loadMembers])

  // 监听store变化，自动更新数据
  React.useEffect(() => {
    // 当store中的projectMembers发生变化时，重新加载当前项目的成员
    loadMembers()
  }, [storeProjectMembers, loadMembers])

  // 搜索防抖
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  // 过滤成员
  const filteredMembers = React.useMemo(() => {
    return members.filter((member) => {
      const user = member.user
      if (!user) return false

      // 搜索过滤（使用防抖后的搜索词）
      const matchesSearch =
        debouncedSearchQuery === '' ||
        user.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        user.department?.toLowerCase().includes(debouncedSearchQuery.toLowerCase())

      // 角色过滤
      const matchesRole = roleFilter === 'all' || member.role === roleFilter

      return matchesSearch && matchesRole
    })
  }, [members, debouncedSearchQuery, roleFilter])

  // 计算团队统计
  const teamStats = React.useMemo(() => {
    const totalMembers = members.length
    const availableCount = workloads.filter(w => w.availability === 'available').length
    const busyCount = workloads.filter(w => w.availability === 'busy').length
    const overloadedCount = workloads.filter(w => w.availability === 'overloaded').length
    const avgWorkload = workloads.length > 0
      ? Math.round(workloads.reduce((sum, w) => sum + w.workload_percentage, 0) / workloads.length)
      : 0

    return { totalMembers, availableCount, busyCount, overloadedCount, avgWorkload }
  }, [members, workloads])

  // 添加成员
  const handleAddMember = React.useCallback(() => {
    if (!selectedUserId) return

    try {
      addMember(projectId, selectedUserId, selectedRole)
      loadMembers()
      setAddMemberOpen(false)
      setSelectedUserId('')
      setSelectedRole('member')
    } catch (error) {
      console.error('添加成员失败:', error)
    }
  }, [projectId, selectedUserId, selectedRole, loadMembers, addMember])

  // 移除成员
  const handleRemoveMember = React.useCallback((member: ProjectMember) => {
    if (!confirm(`确定要移除成员 ${member.user?.name} 吗？`)) return

    try {
      removeMember(projectId, member.user_id)
      loadMembers()
    } catch (error) {
      console.error('移除成员失败:', error)
    }
  }, [projectId, loadMembers, removeMember])

  // 编辑角色
  const handleEditRole = React.useCallback((member: ProjectMember) => {
    setEditingMember(member)
    setEditRole(member.role)
    setEditRoleOpen(true)
  }, [])

  const handleSaveRole = React.useCallback(() => {
    if (!editingMember) return

    try {
      updateRole(projectId, editingMember.user_id, editRole)
      loadMembers()
      setEditRoleOpen(false)
      setEditingMember(null)
    } catch (error) {
      console.error('更新角色失败:', error)
    }
  }, [projectId, editingMember, editRole, loadMembers, updateRole])

  // 编辑工时
  const handleEditWorkload = React.useCallback((member: ProjectMember) => {
    setEditingWorkloadMember(member)
    setAllocatedHours(String(member.allocated_hours || 0))
    setEditWorkloadOpen(true)
  }, [])

  const handleSaveWorkload = React.useCallback(() => {
    if (!editingWorkloadMember) return

    const hours = parseFloat(allocatedHours)

    // 验证工时合法性
    if (isNaN(hours) || hours < 0) {
      alert('请输入有效的工时数（不能为负数）')
      return
    }

    // 验证工时不超过物理限制（每周168小时）
    if (hours > 168) {
      alert('每周工时不能超过168小时')
      return
    }

    // 验证工时不超过用户的最大每周工时
    const userMaxHours = editingWorkloadMember.user?.max_weekly_hours || 40
    if (hours > userMaxHours) {
      if (!confirm(`分配的工时（${hours}h）超过了该用户的最大每周工时（${userMaxHours}h），是否继续？`)) {
        return
      }
    }

    try {
      updateWorkload(projectId, editingWorkloadMember.user_id, hours)
      loadMembers()
      setEditWorkloadOpen(false)
      setEditingWorkloadMember(null)
    } catch (error) {
      console.error('更新工时失败:', error)
      alert('更新工时失败，请检查输入的工时是否合理')
    }
  }, [projectId, editingWorkloadMember, allocatedHours, loadMembers, updateWorkload])

  return (
    <div className={cn('space-y-6', className)}>
      {/* 顶部工具栏 */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-semibold">项目成员</h2>
          <span className="text-sm text-muted-foreground">({members.length})</span>
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          {/* 搜索框 */}
          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索成员..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* 角色过滤 */}
          <Select value={roleFilter} onValueChange={(value) => setRoleFilter(value as MemberRole | 'all')}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="角色" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部角色</SelectItem>
              <SelectItem value="owner">所有者</SelectItem>
              <SelectItem value="admin">管理员</SelectItem>
              <SelectItem value="member">成员</SelectItem>
              <SelectItem value="viewer">观察者</SelectItem>
            </SelectContent>
          </Select>

          {/* 视图切换 */}
          <div className="flex items-center border rounded-md" role="group" aria-label="视图切换">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('grid')}
              className="rounded-r-none"
              aria-label="网格视图"
              aria-pressed={viewMode === 'grid'}
            >
              <Grid3x3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('list')}
              className="rounded-l-none"
              aria-label="列表视图"
              aria-pressed={viewMode === 'list'}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>

          {/* 添加成员按钮 */}
          {canManageMembers && (
            <Dialog open={addMemberOpen} onOpenChange={setAddMemberOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="mr-2 h-4 w-4" />
                  添加成员
                </Button>
              </DialogTrigger>
              <DialogContent aria-describedby="add-member-description">
                <DialogHeader>
                  <DialogTitle>添加项目成员</DialogTitle>
                  <DialogDescription id="add-member-description">
                    选择要添加到项目的用户并分配角色
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="user-select">选择用户</Label>
                    <UserSelector
                      value={selectedUserId}
                      onValueChange={setSelectedUserId}
                      projectId={projectId}
                      excludeMembers={true}
                      placeholder="选择用户"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="role-select">分配角色</Label>
                    <Select value={selectedRole} onValueChange={(value) => setSelectedRole(value as MemberRole)}>
                      <SelectTrigger id="role-select" aria-label="选择成员角色">
                        <SelectValue placeholder="选择角色" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">管理员</SelectItem>
                        <SelectItem value="member">成员</SelectItem>
                        <SelectItem value="viewer">观察者</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setAddMemberOpen(false)}>
                    取消
                  </Button>
                  <Button onClick={handleAddMember} disabled={!selectedUserId}>
                    添加
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* 团队统计卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 border rounded-lg">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">总成员</div>
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-2xl font-bold mt-2">{teamStats.totalMembers}</div>
        </div>

        <div className="p-4 border rounded-lg bg-green-50 dark:bg-green-950/30">
          <div className="flex items-center justify-between">
            <div className="text-sm text-green-700 dark:text-green-400">空闲</div>
            <TrendingUp className="h-4 w-4 text-green-700 dark:text-green-400" />
          </div>
          <div className="text-2xl font-bold mt-2 text-green-700 dark:text-green-400">
            {teamStats.availableCount}
          </div>
        </div>

        <div className="p-4 border rounded-lg bg-yellow-50 dark:bg-yellow-950/30">
          <div className="flex items-center justify-between">
            <div className="text-sm text-yellow-700 dark:text-yellow-400">繁忙</div>
            <TrendingUp className="h-4 w-4 text-yellow-700 dark:text-yellow-400" />
          </div>
          <div className="text-2xl font-bold mt-2 text-yellow-700 dark:text-yellow-400">
            {teamStats.busyCount}
          </div>
        </div>

        <div className="p-4 border rounded-lg bg-red-50 dark:bg-red-950/30">
          <div className="flex items-center justify-between">
            <div className="text-sm text-red-700 dark:text-red-400">超负荷</div>
            <TrendingUp className="h-4 w-4 text-red-700 dark:text-red-400" />
          </div>
          <div className="text-2xl font-bold mt-2 text-red-700 dark:text-red-400">
            {teamStats.overloadedCount}
          </div>
        </div>
      </div>

      {/* 成员列表 */}
      {loading ? (
        <div className={cn(
          'grid gap-4',
          viewMode === 'grid'
            ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
            : 'grid-cols-1'
        )}>
          {[...Array(6)].map((_, i) => (
            <MemberCardSkeleton key={i} variant={viewMode === 'list' ? 'compact' : 'default'} />
          ))}
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          {searchQuery || roleFilter !== 'all' ? '没有找到匹配的成员' : '暂无项目成员'}
        </div>
      ) : (
        <div className={cn(
          'grid gap-4',
          viewMode === 'grid'
            ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
            : 'grid-cols-1'
        )}>
          {filteredMembers.map((member) => {
            const workload = workloads.find(w => w.user_id === member.user_id)
            return (
              <MemberCard
                key={member.id}
                member={member}
                workload={workload}
                variant={viewMode === 'list' ? 'compact' : 'default'}
                onEditRole={canManageMembers ? handleEditRole : undefined}
                onRemove={canManageMembers ? handleRemoveMember : undefined}
                onEditWorkload={canManageMembers ? handleEditWorkload : undefined}
              />
            )
          })}
        </div>
      )}

      {/* 编辑角色对话框 */}
      <Dialog open={editRoleOpen} onOpenChange={setEditRoleOpen}>
        <DialogContent aria-describedby="edit-role-description">
          <DialogHeader>
            <DialogTitle>编辑成员角色</DialogTitle>
            <DialogDescription id="edit-role-description">
              修改 {editingMember?.user?.name} 在项目中的角色
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-role-select">选择角色</Label>
              <Select value={editRole} onValueChange={(value) => setEditRole(value as MemberRole)}>
                <SelectTrigger id="edit-role-select">
                  <SelectValue placeholder="选择角色" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">管理员</SelectItem>
                  <SelectItem value="member">成员</SelectItem>
                  <SelectItem value="viewer">观察者</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                注意：项目所有者角色不能通过此方式变更
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRoleOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSaveRole}>
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 编辑工时对话框 */}
      <Dialog open={editWorkloadOpen} onOpenChange={setEditWorkloadOpen}>
        <DialogContent aria-describedby="edit-workload-description">
          <DialogHeader>
            <DialogTitle>编辑工作时长</DialogTitle>
            <DialogDescription id="edit-workload-description">
              设置 {editingWorkloadMember?.user?.name} 在项目中的每周工时
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="allocated-hours">每周分配工时（小时）</Label>
              <Input
                id="allocated-hours"
                type="number"
                min="0"
                max="168"
                step="0.5"
                value={allocatedHours}
                onChange={(e) => setAllocatedHours(e.target.value)}
                placeholder="输入工时数"
                aria-label="每周分配工时"
                aria-describedby="allocated-hours-hint"
              />
              <p id="allocated-hours-hint" className="text-xs text-muted-foreground">
                用户最大每周工时: {editingWorkloadMember?.user?.max_weekly_hours || 40} 小时
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditWorkloadOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSaveWorkload}>
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
