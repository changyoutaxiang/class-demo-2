/**
 * AI 配置 React Query Hooks
 * 统一管理数据获取、缓存和更新逻辑
 */

'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  AIFeatureConfigWithModels,
  AIConfigStats,
  AIAvailableModel,
  AIConfigHistoryRecord
} from '@/types/ai-config';
import { useToast } from '@/hooks/use-toast';

/**
 * Query Keys
 */
export const aiConfigKeys = {
  all: ['ai-config'] as const,
  features: () => [...aiConfigKeys.all, 'features'] as const,
  featuresList: (filters?: {
    category?: string;
    enabledOnly?: boolean;
  }) => [...aiConfigKeys.features(), filters] as const,
  feature: (key: string) => [...aiConfigKeys.features(), key] as const,
  stats: () => [...aiConfigKeys.all, 'stats'] as const,
  models: () => [...aiConfigKeys.all, 'models'] as const,
  modelsList: (filters?: {
    activeOnly?: boolean;
    category?: string;
  }) => [...aiConfigKeys.models(), filters] as const,
  history: (featureKey: string) => [...aiConfigKeys.all, 'history', featureKey] as const,
};

/**
 * 获取功能列表
 */
export function useFeatures(params?: {
  category?: string;
  enabledOnly?: boolean;
  includeModels?: boolean;
}) {
  const { category, enabledOnly = false, includeModels = true } = params || {};

  return useQuery({
    queryKey: aiConfigKeys.featuresList({ category, enabledOnly }),
    queryFn: async () => {
      const searchParams = new URLSearchParams({
        include_models: String(includeModels),
      });

      if (category) {
        searchParams.append('category', category);
      }

      if (enabledOnly) {
        searchParams.append('enabled_only', 'true');
      }

      const response = await fetch(`/api/ai-config/features?${searchParams}`);

      if (!response.ok) {
        throw new Error('Failed to fetch features');
      }

      const data = await response.json();
      return data.features as AIFeatureConfigWithModels[];
    },
    staleTime: 5 * 60 * 1000, // 5 分钟
    gcTime: 10 * 60 * 1000, // 10 分钟 (原 cacheTime)
  });
}

/**
 * 获取单个功能配置
 */
export function useFeature(featureKey: string | null) {
  return useQuery({
    queryKey: aiConfigKeys.feature(featureKey || ''),
    queryFn: async () => {
      if (!featureKey) return null;

      const response = await fetch(`/api/ai-config/features/${featureKey}`);

      if (!response.ok) {
        if (response.status === 404) {
          return null;
        }
        throw new Error(`Failed to fetch feature: ${featureKey}`);
      }

      const data = await response.json();
      return data.feature as AIFeatureConfigWithModels;
    },
    enabled: !!featureKey,
    staleTime: 3 * 60 * 1000, // 3 分钟
    retry: 2, // 失败后重试 2 次
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

/**
 * 获取统计数据
 */
export function useStats() {
  return useQuery({
    queryKey: aiConfigKeys.stats(),
    queryFn: async () => {
      const response = await fetch('/api/ai-config/features?stats=true');

      if (!response.ok) {
        throw new Error('Failed to fetch stats');
      }

      return response.json() as Promise<AIConfigStats>;
    },
    staleTime: 2 * 60 * 1000, // 2 分钟
    refetchInterval: 5 * 60 * 1000, // 每 5 分钟自动刷新
    refetchIntervalInBackground: false, // 页面不可见时停止刷新
  });
}

/**
 * 获取可用模型列表
 */
export function useModels(params?: {
  activeOnly?: boolean;
  category?: string;
}) {
  const { activeOnly = false, category } = params || {};

  return useQuery({
    queryKey: aiConfigKeys.modelsList({ activeOnly, category }),
    queryFn: async () => {
      const searchParams = new URLSearchParams();

      if (activeOnly) {
        searchParams.append('active_only', 'true');
      }

      if (category) {
        searchParams.append('category', category);
      }

      const response = await fetch(`/api/ai-config/models?${searchParams}`);

      if (!response.ok) {
        throw new Error('Failed to fetch models');
      }

      const data = await response.json();
      return data.models as AIAvailableModel[];
    },
    staleTime: 10 * 60 * 1000, // 10 分钟 (模型列表变化较少)
  });
}

/**
 * 获取配置历史
 */
export function useHistory(
  featureKey: string | null,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: aiConfigKeys.history(featureKey || ''),
    queryFn: async () => {
      if (!featureKey) return [];

      const response = await fetch(`/api/ai-config/features/${featureKey}/history`);

      if (!response.ok) {
        throw new Error(`Failed to fetch history for: ${featureKey}`);
      }

      const data = await response.json();
      return data.history as AIConfigHistoryRecord[];
    },
    enabled: options?.enabled !== undefined ? options.enabled : !!featureKey,
    staleTime: 1 * 60 * 1000, // 1 分钟
  });
}

/**
 * 更新功能配置
 */
export function useUpdateFeature() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      featureKey,
      updates,
      reason,
    }: {
      featureKey: string;
      updates: Partial<AIFeatureConfigWithModels>;
      reason?: string;
    }) => {
      const response = await fetch(`/api/ai-config/features/${featureKey}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...updates, reason }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update feature');
      }

      const data = await response.json();
      return data.feature as AIFeatureConfigWithModels;
    },
    onMutate: async ({ featureKey, updates }) => {
      // 取消正在进行的查询
      await queryClient.cancelQueries({ queryKey: aiConfigKeys.feature(featureKey) });

      // 获取当前数据作为快照
      const previousFeature = queryClient.getQueryData<AIFeatureConfigWithModels>(
        aiConfigKeys.feature(featureKey)
      );

      // 乐观更新
      if (previousFeature) {
        queryClient.setQueryData<AIFeatureConfigWithModels>(
          aiConfigKeys.feature(featureKey),
          { ...previousFeature, ...updates }
        );
      }

      return { previousFeature };
    },
    onError: (error, { featureKey }, context) => {
      // 回滚乐观更新
      if (context?.previousFeature) {
        queryClient.setQueryData(
          aiConfigKeys.feature(featureKey),
          context.previousFeature
        );
      }

      toast({
        variant: 'destructive',
        title: '保存失败',
        description: error instanceof Error ? error.message : '未知错误',
      });
    },
    onSuccess: (data, { featureKey }) => {
      // 更新缓存
      queryClient.setQueryData(aiConfigKeys.feature(featureKey), data);

      // 使相关查询失效
      queryClient.invalidateQueries({ queryKey: aiConfigKeys.features() });
      queryClient.invalidateQueries({ queryKey: aiConfigKeys.stats() });
      queryClient.invalidateQueries({ queryKey: aiConfigKeys.history(featureKey) });

      toast({
        title: '保存成功',
        description: '配置已更新',
      });
    },
  });
}

/**
 * 回滚配置
 */
export function useRollback() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      featureKey,
      versionNumber,
      reason,
    }: {
      featureKey: string;
      versionNumber: number;
      reason: string;
    }) => {
      const response = await fetch(`/api/ai-config/features/${featureKey}/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version_number: versionNumber, reason }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to rollback');
      }

      const data = await response.json();
      return data.feature as AIFeatureConfigWithModels;
    },
    onSuccess: (data, { featureKey }) => {
      // 更新缓存
      queryClient.setQueryData(aiConfigKeys.feature(featureKey), data);

      // 使相关查询失效
      queryClient.invalidateQueries({ queryKey: aiConfigKeys.features() });
      queryClient.invalidateQueries({ queryKey: aiConfigKeys.stats() });
      queryClient.invalidateQueries({ queryKey: aiConfigKeys.history(featureKey) });

      toast({
        title: '回滚成功',
        description: `已回滚至版本 ${data.version}`,
      });
    },
    onError: (error) => {
      toast({
        variant: 'destructive',
        title: '回滚失败',
        description: error instanceof Error ? error.message : '未知错误',
      });
    },
  });
}

/**
 * 测试配置
 */
export function useTestConfig() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      featureKey,
      input,
    }: {
      featureKey: string;
      input: unknown;
    }) => {
      const response = await fetch(`/api/ai-config/features/${featureKey}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Test failed');
      }

      return response.json();
    },
    onError: (error) => {
      toast({
        variant: 'destructive',
        title: '测试失败',
        description: error instanceof Error ? error.message : '未知错误',
      });
    },
  });
}
