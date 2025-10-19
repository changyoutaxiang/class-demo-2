/**
 * TanStack Query hooks for Task Assignees
 * 任务责任人数据查询和变更
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

// ============================================================================
// Types
// ============================================================================

export type AssigneeRole = 'assignee' | 'reviewer' | 'observer';

export interface TaskAssignee {
  id: string;
  task_id: string;
  user_id: string;
  role: AssigneeRole;
  assigned_at: string;
  created_at: string;
  // 用户详情 (从 API join 返回)
  user?: {
    id: string;
    name?: string;
    email?: string;
    avatar?: string;
    department?: string;
    position?: string;
  };
}

export interface AddAssigneeInput {
  task_id: string;
  user_id: string;
  role: AssigneeRole;
}

export interface UpdateAssigneeRoleInput {
  assigneeId: string;
  role: AssigneeRole;
}

// ============================================================================
// API Functions
// ============================================================================

async function fetchTaskAssignees(taskId: string): Promise<TaskAssignee[]> {
  const response = await fetch(`/api/task-assignees?task_id=${taskId}`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: '获取责任人列表失败' }));
    throw new Error(errorData.error || '获取责任人列表失败');
  }

  const data = await response.json();
  return data.assignees || [];
}

async function addTaskAssignee(input: AddAssigneeInput): Promise<TaskAssignee> {
  const response = await fetch('/api/task-assignees', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: '添加责任人失败' }));
    throw new Error(errorData.error || '添加责任人失败');
  }

  const data = await response.json();
  return data.assignee;
}

async function updateAssigneeRole(input: UpdateAssigneeRoleInput): Promise<TaskAssignee> {
  const { assigneeId, role } = input;

  const response = await fetch(`/api/task-assignees/${assigneeId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: '更新角色失败' }));
    throw new Error(errorData.error || '更新角色失败');
  }

  const data = await response.json();
  return data.assignee;
}

async function removeTaskAssignee(assigneeId: string): Promise<void> {
  const response = await fetch(`/api/task-assignees/${assigneeId}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: '移除责任人失败' }));
    throw new Error(errorData.error || '移除责任人失败');
  }
}

// ============================================================================
// Query Keys
// ============================================================================

export const taskAssigneeKeys = {
  all: ['task-assignees'] as const,
  byTask: (taskId: string) => ['task-assignees', taskId] as const,
};

// ============================================================================
// Hooks
// ============================================================================

/**
 * 获取任务责任人列表
 */
export function useTaskAssignees(taskId: string | null) {
  return useQuery({
    queryKey: taskAssigneeKeys.byTask(taskId || ''),
    queryFn: () => fetchTaskAssignees(taskId!),
    enabled: !!taskId, // 仅当 taskId 存在时才执行查询
    staleTime: 30 * 1000, // 30秒内认为数据是新鲜的
    gcTime: 5 * 60 * 1000, // 5分钟后清理缓存 (原 cacheTime)
    retry: (failureCount, error: any) => {
      // 403/401 错误不重试(权限问题)
      if (error?.message?.includes('403') || error?.message?.includes('401')) {
        return false
      }
      // 其他错误最多重试1次
      return failureCount < 1
    },
    refetchOnWindowFocus: false, // 防止窗口聚焦时触发重新请求
  });
}

/**
 * 添加任务责任人
 */
export function useAddTaskAssignee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addTaskAssignee,
    onMutate: async (input) => {
      // 取消正在进行的查询
      await queryClient.cancelQueries({
        queryKey: taskAssigneeKeys.byTask(input.task_id),
      });

      // 获取之前的数据用于回滚
      const previousAssignees = queryClient.getQueryData<TaskAssignee[]>(
        taskAssigneeKeys.byTask(input.task_id)
      );

      // 乐观更新: 立即添加到缓存
      queryClient.setQueryData<TaskAssignee[]>(
        taskAssigneeKeys.byTask(input.task_id),
        (old = []) => [
          ...old,
          {
            id: `temp-${Date.now()}`,
            task_id: input.task_id,
            user_id: input.user_id,
            role: input.role,
            assigned_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
          } as TaskAssignee,
        ]
      );

      return { previousAssignees };
    },
    onError: (error, input, context) => {
      // 回滚到之前的状态
      if (context?.previousAssignees) {
        queryClient.setQueryData(
          taskAssigneeKeys.byTask(input.task_id),
          context.previousAssignees
        );
      }

      const errorMessage = error instanceof Error ? error.message : '添加责任人失败';
      toast.error(errorMessage);
      console.error('添加责任人失败:', error);
    },
    onSuccess: (data, input) => {
      // 使用真实数据替换乐观更新的临时数据
      queryClient.setQueryData<TaskAssignee[]>(
        taskAssigneeKeys.byTask(input.task_id),
        (old = []) => old.map((a) => (a.id.startsWith('temp-') ? data : a))
      );

      toast.success('添加责任人成功');
    },
    onSettled: (_, __, input) => {
      // 无论成功失败,都重新获取数据确保一致性
      queryClient.invalidateQueries({
        queryKey: taskAssigneeKeys.byTask(input.task_id),
      });
    },
  });
}

/**
 * 更新责任人角色
 */
export function useUpdateAssigneeRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateAssigneeRole,
    onMutate: async (input) => {
      // 找到对应的 task_id (从缓存中查找)
      const allQueries = queryClient.getQueriesData<TaskAssignee[]>({
        queryKey: taskAssigneeKeys.all,
      });

      let taskId: string | null = null;
      let previousAssignees: TaskAssignee[] | undefined;

      for (const [queryKey, data] of allQueries) {
        const assignee = data?.find((a) => a.id === input.assigneeId);
        if (assignee) {
          taskId = assignee.task_id;
          previousAssignees = data;
          break;
        }
      }

      if (!taskId) return { previousAssignees: undefined };

      // 取消正在进行的查询
      await queryClient.cancelQueries({
        queryKey: taskAssigneeKeys.byTask(taskId),
      });

      // 乐观更新
      queryClient.setQueryData<TaskAssignee[]>(
        taskAssigneeKeys.byTask(taskId),
        (old = []) =>
          old.map((a) => (a.id === input.assigneeId ? { ...a, role: input.role } : a))
      );

      return { previousAssignees, taskId };
    },
    onError: (error, input, context) => {
      // 回滚
      if (context?.previousAssignees && context?.taskId) {
        queryClient.setQueryData(
          taskAssigneeKeys.byTask(context.taskId),
          context.previousAssignees
        );
      }

      const errorMessage = error instanceof Error ? error.message : '更新角色失败';
      toast.error(errorMessage);
      console.error('更新角色失败:', error);
    },
    onSuccess: () => {
      toast.success('更新角色成功');
    },
    onSettled: (_, __, ___, context) => {
      // 重新获取数据
      if (context?.taskId) {
        queryClient.invalidateQueries({
          queryKey: taskAssigneeKeys.byTask(context.taskId),
        });
      }
    },
  });
}

/**
 * 移除任务责任人
 */
export function useRemoveTaskAssignee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: removeTaskAssignee,
    onMutate: async (assigneeId) => {
      // 找到对应的 task_id
      const allQueries = queryClient.getQueriesData<TaskAssignee[]>({
        queryKey: taskAssigneeKeys.all,
      });

      let taskId: string | null = null;
      let previousAssignees: TaskAssignee[] | undefined;

      for (const [queryKey, data] of allQueries) {
        const assignee = data?.find((a) => a.id === assigneeId);
        if (assignee) {
          taskId = assignee.task_id;
          previousAssignees = data;
          break;
        }
      }

      if (!taskId) return { previousAssignees: undefined };

      // 取消正在进行的查询
      await queryClient.cancelQueries({
        queryKey: taskAssigneeKeys.byTask(taskId),
      });

      // 乐观更新: 移除
      queryClient.setQueryData<TaskAssignee[]>(
        taskAssigneeKeys.byTask(taskId),
        (old = []) => old.filter((a) => a.id !== assigneeId)
      );

      return { previousAssignees, taskId };
    },
    onError: (error, assigneeId, context) => {
      // 回滚
      if (context?.previousAssignees && context?.taskId) {
        queryClient.setQueryData(
          taskAssigneeKeys.byTask(context.taskId),
          context.previousAssignees
        );
      }

      const errorMessage = error instanceof Error ? error.message : '移除责任人失败';
      toast.error(errorMessage);
      console.error('移除责任人失败:', error);
    },
    onSuccess: () => {
      toast.success('移除责任人成功');
    },
    onSettled: (_, __, ___, context) => {
      // 重新获取数据
      if (context?.taskId) {
        queryClient.invalidateQueries({
          queryKey: taskAssigneeKeys.byTask(context.taskId),
        });
      }
    },
  });
}
