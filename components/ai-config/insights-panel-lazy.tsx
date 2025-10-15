'use client';

/**
 * InsightsPanelLazy - 懒加载的InsightsPanel包装器
 *
 * 功能:
 * - 使用React.lazy()实现动态导入
 * - Suspense边界处理加载状态
 * - 性能优化,仅在需要时加载组件
 *
 * M4.2: 懒加载优化实现
 */

import { Suspense, lazy } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';
import type { AIConfigStats } from '@/types/ai-config';

// 懒加载InsightsPanel组件
const InsightsPanel = lazy(() => import('./insights-panel'));

interface InsightsPanelLazyProps {
  /** 初始化的配置统计数据 */
  initialStats?: AIConfigStats;
  /** 刷新回调 */
  onRefresh?: () => void;
}

/**
 * 加载骨架屏 - 优化的Suspense fallback
 */
function InsightsLoadingFallback() {
  return (
    <div className="space-y-6">
      {/* AI配置统计骨架屏 */}
      <Card className="border-gray-200">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-9 w-24" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="rounded-lg border border-gray-200 bg-gray-50 p-4"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-9 w-16" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="h-10 w-10 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* AI使用统计骨架屏 */}
      <Card className="border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-64" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-36" />
              <Skeleton className="h-9 w-9" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="rounded-lg border border-gray-200 bg-white p-4"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-9 w-20" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                  <Skeleton className="h-10 w-10 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 加载指示器 */}
      <div className="flex items-center justify-center py-4">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600 mr-2" />
        <span className="text-sm text-gray-600">加载洞察面板...</span>
      </div>
    </div>
  );
}

/**
 * 懒加载包装器组件
 */
export function InsightsPanelLazy(props: InsightsPanelLazyProps) {
  return (
    <Suspense fallback={<InsightsLoadingFallback />}>
      <InsightsPanel {...props} />
    </Suspense>
  );
}

export default InsightsPanelLazy;
