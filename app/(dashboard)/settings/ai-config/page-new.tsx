/**
 * AI 配置管理页面 (Server Component)
 * 使用 Next.js RSC 预取数据,提升首屏性能
 */

import { getFeatures, getStats, getAvailableModels } from '@/lib/ai-config/service';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { AIConfigClient } from './client';
import { AIConfigErrorBoundary } from '@/components/ai-config/error-boundary';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * 加载中组件
 */
function LoadingFallback() {
  return (
    <div className="flex items-center justify-center h-screen">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <p className="text-sm text-muted-foreground">加载AI配置中...</p>
      </div>
    </div>
  );
}

/**
 * AI 配置页面 (Server Component)
 * 在服务器端预取数据,传递给客户端组件
 */
export default async function AIConfigPage() {
  try {
    // 并行获取初始数据
    const [features, stats, models] = await Promise.all([
      getFeatures({ includeModels: true }),
      getStats(),
      getAvailableModels({ activeOnly: true }),
    ]);

    return (
      <AIConfigErrorBoundary>
        <Suspense fallback={<LoadingFallback />}>
          <AIConfigClient
            initialFeatures={features}
            initialStats={stats}
            initialModels={models}
          />
        </Suspense>
      </AIConfigErrorBoundary>
    );
  } catch (error) {
    // 服务器端错误处理
    console.error('Failed to load AI config data:', error);

    // 返回错误页面,不抛出错误到 Next.js
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="max-w-md p-6 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg">
          <h2 className="text-lg font-semibold text-red-900 dark:text-red-100 mb-2">
            加载失败
          </h2>
          <p className="text-sm text-red-700 dark:text-red-300 mb-4">
            {error instanceof Error ? error.message : '未知错误'}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm transition-colors"
          >
            重新加载
          </button>
        </div>
      </div>
    );
  }
}
