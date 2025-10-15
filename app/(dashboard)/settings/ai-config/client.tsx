/**
 * AI 配置客户端组件
 * 使用 React Query 管理数据缓存和更新
 */

'use client';

import { useState, useMemo } from 'react';
import type {
  AIFeatureConfigWithModels,
  AIConfigStats,
  AIAvailableModel
} from '@/types/ai-config';
import { useFeatures, useStats } from '@/lib/ai-config/query-hooks';
import { QueryErrorDisplay, EmptyState, LoadingSkeleton } from '@/components/ai-config/error-boundary';
import { FeatureBrowser } from '@/components/ai-config/feature-browser';
import { ConfigWorkbench } from '@/components/ai-config/config-workbench';
import { EnhancedStatsPanel } from './components/stats-panel';

interface AIConfigClientProps {
  initialFeatures: AIFeatureConfigWithModels[];
  initialStats: AIConfigStats;
  initialModels: AIAvailableModel[];
}

/**
 * AI 配置客户端组件
 * 接收服务器预取的数据,并通过 React Query 管理
 */
export function AIConfigClient({
  initialFeatures,
  initialStats,
  initialModels,
}: AIConfigClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<AIFeatureConfigWithModels | null>(
    initialFeatures[0] || null
  );

  // 使用 React Query hooks,初始数据已通过 RSC 预取
  const {
    data: features = initialFeatures,
    isLoading: featuresLoading,
    error: featuresError,
    refetch: refetchFeatures,
  } = useFeatures({ category: categoryFilter || undefined });

  const {
    data: stats = initialStats,
    isLoading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useStats();

  // 过滤功能列表
  const filteredFeatures = useMemo(() => {
    return features.filter(f =>
      f.feature_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.feature_key.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [features, searchQuery]);

  // 处理功能选择
  const handleFeatureSelect = (feature: AIFeatureConfigWithModels) => {
    setSelectedFeature(feature);
  };

  // 处理功能更新(由子组件触发)
  const handleFeatureUpdate = (updatedFeature: AIFeatureConfigWithModels) => {
    // React Query 会自动更新缓存,这里只需要更新本地状态
    setSelectedFeature(updatedFeature);
  };

  // 错误处理
  if (featuresError) {
    return (
      <div className="flex items-center justify-center min-h-screen p-6">
        <QueryErrorDisplay
          error={featuresError}
          title="功能列表加载失败"
          onRetry={() => refetchFeatures()}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-950">
      {/* 页面标题 */}
      <div className="flex-shrink-0 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              🤖 AI配置管理
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              统一管理所有AI功能的模型选择和提示词配置
            </p>
          </div>
        </div>
      </div>

      {/* 统计面板 */}
      {stats && (
        <div className="flex-shrink-0">
          {statsLoading ? (
            <div className="px-6 py-4">
              <LoadingSkeleton count={1} height="h-24" />
            </div>
          ) : statsError ? (
            <div className="px-6 py-4">
              <QueryErrorDisplay
                error={statsError}
                title="统计数据加载失败"
                onRetry={() => refetchStats()}
              />
            </div>
          ) : (
            <EnhancedStatsPanel stats={stats} onStatsUpdate={() => refetchStats()} />
          )}
        </div>
      )}

      {/* 主内容区域:左侧功能浏览器 + 右侧配置工作台 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左侧:功能浏览器 */}
        <div className="w-80 flex-shrink-0 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          {featuresLoading ? (
            <div className="p-4">
              <LoadingSkeleton count={5} height="h-24" />
            </div>
          ) : (
            <FeatureBrowser
              features={filteredFeatures}
              selectedFeature={selectedFeature}
              onFeatureSelect={handleFeatureSelect}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
            />
          )}
        </div>

        {/* 右侧:配置工作台 */}
        <div className="flex-1 bg-gray-50 dark:bg-gray-950">
          {selectedFeature ? (
            <ConfigWorkbench
              feature={selectedFeature}
              models={initialModels}
              onUpdate={handleFeatureUpdate}
            />
          ) : (
            <EmptyState
              title="请选择一个AI功能"
              description="从左侧列表中选择一个功能来查看和编辑配置"
            />
          )}
        </div>
      </div>
    </div>
  );
}

