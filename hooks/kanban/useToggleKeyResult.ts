import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ProjectDashboardData } from './useProjectDashboard';

interface ToggleKeyResultParams {
  projectId: string;
  krId: string;
  isAchieved: boolean;
}

interface ToggleKeyResultResponse {
  success: boolean;
  message: string;
  data: {
    projectId: string;
    krId: string;
    isAchieved: boolean;
  };
}

interface MutationContext {
  previousData?: ProjectDashboardData;
}

/**
 * 切换关键结果达成状态的 mutation hook
 * 实现乐观更新以提升用户体验
 */
export function useToggleKeyResult() {
  const queryClient = useQueryClient();

  return useMutation<
    ToggleKeyResultResponse,
    Error,
    ToggleKeyResultParams,
    MutationContext
  >({
    mutationFn: async ({ projectId, krId, isAchieved }) => {
      const response = await fetch(`/api/projects/${projectId}/key-results/${krId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAchieved }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '更新失败');
      }

      return response.json();
    },

    // 🚀 乐观更新：立即更新 UI
    onMutate: async ({ projectId, krId, isAchieved }) => {
      // 取消所有正在进行的查询（防止覆盖乐观更新）
      await queryClient.cancelQueries({ queryKey: ['project-dashboard', projectId] });

      // 保存当前数据快照（用于回滚）
      const previousData = queryClient.getQueryData<ProjectDashboardData>([
        'project-dashboard',
        projectId,
      ]);

      // 立即更新缓存数据
      if (previousData) {
        queryClient.setQueryData<ProjectDashboardData>(
          ['project-dashboard', projectId],
          {
            ...previousData,
            okr: {
              ...previousData.okr,
              keyResults: previousData.okr.keyResults.map(kr =>
                kr.id === krId ? { ...kr, isAchieved } : kr
              ),
            },
          }
        );

        // 显示乐观更新的即时反馈
        toast.success(
          isAchieved ? '🏆 已标记为达成！' : '已取消达成标记',
          { duration: 1500 }
        );
      }

      // 返回上下文对象（用于回滚）
      return { previousData };
    },

    // ❌ 错误处理：回滚到之前的状态
    onError: (error, { projectId }, context) => {
      // 回滚数据
      if (context?.previousData) {
        queryClient.setQueryData(['project-dashboard', projectId], context.previousData);
      }

      // 显示错误提示
      toast.error('更新失败', {
        description: error.message || '请稍后重试',
        duration: 3000,
      });
    },

    // ✅ 完成后刷新数据（确保数据一致性）
    // ⚠️ 移除 onSettled 以避免 React error #185
    // 乐观更新已经足够，不需要额外的数据刷新
    // 如果需要完全同步，可以手动调用 invalidateQueries
    // onSettled: (data, error, { projectId }) => {
    //   // 延迟刷新，避免在渲染期间更新状态
    //   queryClient.invalidateQueries({ queryKey: ['project-dashboard', projectId] });
    // },
  });
}
