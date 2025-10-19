"use client";

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { X, Plus, UserPlus, Loader2 } from 'lucide-react';
import {
  useTaskAssignees,
  useAddTaskAssignee,
  useUpdateAssigneeRole,
  useRemoveTaskAssignee,
  type AssigneeRole,
} from '@/lib/queries/task-assignees';
import { cn } from '@/lib/utils';

interface TaskAssigneeSelectorProps {
  taskId: string;
  projectId: string;
  className?: string;
  onUpdate?: () => void;
}

interface ProjectMember {
  user_id: string;
  role: string;
  user: {
    id: string;
    email: string;
    name?: string;
    avatar_url?: string;
    raw_user_meta_data?: {
      name?: string;
      avatar_url?: string;
    };
  };
}

const roleNames: Record<AssigneeRole, string> = {
  assignee: '执行者',
  reviewer: '审核者',
  observer: '观察者',
};

const roleColors: Record<AssigneeRole, string> = {
  assignee: 'bg-blue-600 text-white',
  reviewer: 'bg-purple-600 text-white',
  observer: 'bg-gray-600 text-white',
};

// ============================================================================
// 骨架屏加载组件
// ============================================================================

function AssigneeListSkeleton() {
  return (
    <div className="space-y-2">
      {[1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between p-2 rounded-lg bg-[#0f172a] border border-[#475569]"
        >
          <div className="flex items-center gap-3 flex-1">
            <Skeleton className="h-8 w-8 rounded-full bg-[#475569]" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-24 bg-[#475569]" />
              <Skeleton className="h-3 w-32 bg-[#475569]" />
            </div>
            <Skeleton className="h-8 w-[110px] bg-[#475569]" />
            <Skeleton className="h-8 w-8 bg-[#475569]" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// 主组件
// ============================================================================

export function TaskAssigneeSelector({
  taskId,
  projectId,
  className,
  onUpdate,
}: TaskAssigneeSelectorProps) {
  // ========== TanStack Query Hooks ==========
  const {
    data: assignees = [],
    isLoading,
    error,
  } = useTaskAssignees(taskId);

  const addAssigneeMutation = useAddTaskAssignee();
  const updateRoleMutation = useUpdateAssigneeRole();
  const removeAssigneeMutation = useRemoveTaskAssignee();

  // ========== Local State ==========
  const [projectMembers, setProjectMembers] = useState<ProjectMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [addPopoverOpen, setAddPopoverOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<AssigneeRole>('assignee');

  // ========== 获取项目成员列表 ==========
  useEffect(() => {
    const fetchProjectMembers = async () => {
      setLoadingMembers(true);
      try {
        const response = await fetch(`/api/project-members?project_id=${projectId}`);
        if (!response.ok) {
          throw new Error('获取项目成员失败');
        }

        const data = await response.json();
        setProjectMembers(data.members || []);
      } catch (error) {
        console.error('获取项目成员失败:', error);
      } finally {
        setLoadingMembers(false);
      }
    };

    if (projectId) {
      fetchProjectMembers();
    }
  }, [projectId]);

  // ========== 过滤未分配成员 ==========
  const availableMembers = useMemo(
    () =>
      projectMembers.filter(
        (member) => !assignees.some((assignee) => assignee.user_id === member.user_id)
      ),
    [projectMembers, assignees]
  );

  // ========== 工具函数 ==========
  const getUserInitials = useCallback((name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }, []);

  // ========== 事件处理 ==========
  const handleAddAssignee = async () => {
    if (!selectedUserId) return;

    await addAssigneeMutation.mutateAsync(
      {
        task_id: taskId,
        user_id: selectedUserId,
        role: selectedRole,
      },
      {
        onSuccess: () => {
          setAddPopoverOpen(false);
          setSelectedUserId('');
          setSelectedRole('assignee');
          onUpdate?.();
        },
      }
    );
  };

  const handleUpdateRole = async (assigneeId: string, newRole: AssigneeRole) => {
    await updateRoleMutation.mutateAsync(
      { assigneeId, role: newRole },
      {
        onSuccess: () => {
          onUpdate?.();
        },
      }
    );
  };

  const handleRemoveAssignee = async (assigneeId: string) => {
    await removeAssigneeMutation.mutateAsync(assigneeId, {
      onSuccess: () => {
        onUpdate?.();
      },
    });
  };

  // ========== 渲染 ==========
  return (
    <div className={cn('space-y-3', className)}>
      {/* 错误提示 */}
      {error && (
        <div className="text-sm text-red-400 bg-red-950/20 border border-red-900 rounded-lg p-2">
          获取项目成员失败: {error instanceof Error ? error.message : String(error)}
        </div>
      )}

      {/* 责任人列表 */}
      <div className="space-y-2">
        {isLoading ? (
          <AssigneeListSkeleton />
        ) : assignees.length > 0 ? (
          assignees.map((assignee) => {
            const userName = assignee.user?.name || assignee.user?.email || '未知用户';
            const userAvatar = assignee.user?.avatar;

            return (
              <div
                key={assignee.id}
                className="flex items-center justify-between p-2 rounded-lg bg-[#0f172a] border border-[#475569] hover:bg-[#1e293b] transition-colors"
              >
                <div className="flex items-center gap-3 flex-1">
                  {/* 用户头像 */}
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={userAvatar} alt={userName} />
                    <AvatarFallback className="bg-[#3b82f6] text-white text-xs">
                      {getUserInitials(userName)}
                    </AvatarFallback>
                  </Avatar>

                  {/* 用户信息 */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{userName}</p>
                    {assignee.user?.email && (
                      <p className="text-xs text-gray-400 truncate">{assignee.user.email}</p>
                    )}
                  </div>

                  {/* 角色选择器 */}
                  <Select
                    value={assignee.role}
                    onValueChange={(value) => handleUpdateRole(assignee.id, value as AssigneeRole)}
                    disabled={updateRoleMutation.isPending}
                  >
                    <SelectTrigger className="w-[110px] h-8 bg-[#1e293b] border-[#475569]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1e293b] border-[#475569]">
                      <SelectItem value="assignee">
                        <Badge className={cn('text-xs', roleColors.assignee)}>
                          {roleNames.assignee}
                        </Badge>
                      </SelectItem>
                      <SelectItem value="reviewer">
                        <Badge className={cn('text-xs', roleColors.reviewer)}>
                          {roleNames.reviewer}
                        </Badge>
                      </SelectItem>
                      <SelectItem value="observer">
                        <Badge className={cn('text-xs', roleColors.observer)}>
                          {roleNames.observer}
                        </Badge>
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  {/* 移除按钮 */}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-gray-400 hover:text-red-400 hover:bg-red-950/20"
                    onClick={() => handleRemoveAssignee(assignee.id)}
                    disabled={removeAssigneeMutation.isPending}
                  >
                    {removeAssigneeMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-sm text-gray-400 py-4 text-center border border-dashed border-gray-700 rounded-lg">
            暂无责任人,点击下方按钮添加
          </div>
        )}
      </div>

      {/* 添加责任人按钮 */}
      <Popover open={addPopoverOpen} onOpenChange={setAddPopoverOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="w-full border-[#475569] text-gray-300 hover:bg-[#475569]"
            disabled={availableMembers.length === 0}
          >
            <UserPlus className="h-4 w-4 mr-2" />
            添加责任人
            {availableMembers.length === 0 && ' (无可用成员)'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 bg-[#1e293b] border-[#475569]" align="start">
          <div className="space-y-4">
            <h4 className="font-medium text-white">添加责任人</h4>

            {/* 成员选择 */}
            <div className="space-y-2">
              <label className="text-sm text-gray-300">选择成员</label>
              {loadingMembers ? (
                <Skeleton className="h-10 w-full bg-[#475569]" />
              ) : (
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                    <SelectValue placeholder="选择项目成员" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    {availableMembers.map((member) => {
                      const userName =
                        member.user?.name ||
                        member.user?.raw_user_meta_data?.name ||
                        member.user?.email?.split('@')[0] ||
                        '未知用户';
                      const userAvatar =
                        member.user?.avatar_url || member.user?.raw_user_meta_data?.avatar_url;

                      return (
                        <SelectItem key={member.user_id} value={member.user_id}>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={userAvatar} alt={userName} />
                              <AvatarFallback className="bg-[#3b82f6] text-white text-xs">
                                {getUserInitials(userName)}
                              </AvatarFallback>
                            </Avatar>
                            <span>{userName}</span>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* 角色选择 */}
            <div className="space-y-2">
              <label className="text-sm text-gray-300">选择角色</label>
              <Select
                value={selectedRole}
                onValueChange={(value) => setSelectedRole(value as AssigneeRole)}
              >
                <SelectTrigger className="bg-[#0f172a] border-[#475569]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1e293b] border-[#475569]">
                  <SelectItem value="assignee">
                    <div className="flex items-center gap-2">
                      <Badge className={cn('text-xs', roleColors.assignee)}>
                        {roleNames.assignee}
                      </Badge>
                      <span className="text-xs text-gray-400">- 负责执行任务</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="reviewer">
                    <div className="flex items-center gap-2">
                      <Badge className={cn('text-xs', roleColors.reviewer)}>
                        {roleNames.reviewer}
                      </Badge>
                      <span className="text-xs text-gray-400">- 审核任务结果</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="observer">
                    <div className="flex items-center gap-2">
                      <Badge className={cn('text-xs', roleColors.observer)}>
                        {roleNames.observer}
                      </Badge>
                      <span className="text-xs text-gray-400">- 关注任务进展</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 操作按钮 */}
            <div className="flex gap-2 pt-2">
              <Button
                size="sm"
                onClick={handleAddAssignee}
                disabled={!selectedUserId || addAssigneeMutation.isPending}
                className="flex-1 bg-[#3b82f6] hover:bg-[#2563eb]"
              >
                {addAssigneeMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    添加中...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-1" />
                    添加
                  </>
                )}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setAddPopoverOpen(false);
                  setSelectedUserId('');
                  setSelectedRole('assignee');
                }}
                className="flex-1"
              >
                取消
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
