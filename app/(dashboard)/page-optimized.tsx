/**
 * 仪表盘页面 - 性能优化版
 *
 * 优化策略：
 * 1. 服务端组件获取初始数据
 * 2. 动态导入重型组件
 * 3. 减少客户端JavaScript
 * 4. 实施渐进式增强
 */

import { Suspense } from 'react';
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { Clock } from "lucide-react";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";

// 服务端获取数据
async function getDashboardData() {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/dashboard`,
      {
        // 重要：使用ISR缓存策略
        next: { revalidate: 300 }, // 5分钟重新验证
        headers: {
          'Content-Type': 'application/json',
        }
      }
    );

    if (!response.ok) {
      throw new Error('Failed to fetch dashboard data');
    }

    return response.json();
  } catch (error) {
    console.error('Dashboard data fetch error:', error);
    return null;
  }
}

// 客户端交互组件（动态导入）
import dynamic from 'next/dynamic';

const DashboardClient = dynamic(
  () => import('@/components/dashboard/dashboard-client'),
  {
    loading: () => <DashboardSkeleton />,
    ssr: false // 仅客户端渲染交互部分
  }
);

// 服务端组件（默认）
export default async function DashboardPage() {
  // 服务端获取初始数据
  const dashboardData = await getDashboardData();

  return (
    <div className="space-y-6">
      {/* 页面标题 - 服务端渲染 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white">仪表盘</h2>
          <p className="text-gray-400 mt-1">
            {format(new Date(), "yyyy年MM月dd日 EEEE", { locale: zhCN })}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Clock className="h-4 w-4" />
          <span>自动刷新：10分钟</span>
        </div>
      </div>

      {/* 客户端交互部分 - 懒加载 */}
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardClient initialData={dashboardData} />
      </Suspense>
    </div>
  );
}