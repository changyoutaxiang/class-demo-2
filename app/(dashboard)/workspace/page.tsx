import { Metadata } from 'next';
import { headers } from 'next/headers';
import { getFeaturedProjects, getWeekTasksForMatrix } from '@/lib/data/workspace';
import { FeaturedProjects } from './components/featured-projects';
import { WeekTaskMatrix } from './components/week-task-matrix';
import { formatFullDate } from '@/lib/utils/date';
import { WorkspaceFilter } from './components/workspace-filter';
import { Suspense } from 'react';

export const metadata: Metadata = {
  title: '工作台 - 项目管理系统',
  description: '快速查看重点项目和本周任务'
};

/**
 * 强制动态渲染
 *
 * 原因：
 * - 使用了 Supabase Server Client（内部调用 cookies() API）
 * - 工作台数据需要实时性，用户每天多次访问需要看到最新数据
 * - 不适合静态生成或ISR
 */
export const dynamic = 'force-dynamic';

/**
 * 工作台页面 - 服务器组件
 *
 * 核心职责：
 * - 行动中心：专注于"今天要做什么"
 * - 高频访问：每天多次查看
 * - 快速决策：任务矩阵可视化优先级
 *
 * 架构设计：
 * - 使用 Next.js 14 Server Components 在服务端获取数据
 * - 并行获取所有模块数据以优化性能
 * - loading.tsx 提供统一的加载骨架屏
 *
 * 模块组成：
 * 1. 重点项目 - 展示标记的重点项目（最多10个，支持多用户）
 * 2. 本周任务矩阵 - 艾森豪威尔矩阵可视化任务
 */
export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ filterByCreator?: string }>;
}) {
  // 解析 searchParams
  const params = await searchParams;
  const filterByCreator = params.filterByCreator === 'true';
  // 获取用户时区偏移量（从请求头中读取）
  // 时区偏移量由客户端通过 middleware 设置到 headers 中
  const headersList = await headers();
  const timezoneOffsetHeader = headersList.get('x-timezone-offset');
  const timezoneOffset = timezoneOffsetHeader ? parseInt(timezoneOffsetHeader, 10) : 0;

  // 并行获取数据以优化性能（传递时区偏移量和过滤状态）
  const [projectsResult, tasksResult] = await Promise.all([
    getFeaturedProjects({ filterByCreatedBy: filterByCreator }),
    getWeekTasksForMatrix(timezoneOffset),
  ]);

  // 检查是否有任何数据加载错误
  const hasError = projectsResult.error || tasksResult.error;

  // 如果有错误,显示错误状态
  if (hasError) {
    return (
      <div className="workspace-container space-y-6 p-6">
        {/* 页面标题 */}
        <header className="workspace-header">
          <h1 className="text-3xl font-bold text-white">工作台</h1>
          <p className="text-gray-400 mt-1">{formatFullDate()}</p>
        </header>

        {/* 错误状态 */}
        <div
          className="bg-[#1e293b] border border-red-500/50 rounded-lg p-8"
          role="alert"
          aria-live="assertive"
        >
          <div className="text-center">
            <div className="text-6xl mb-4" aria-hidden="true">⚠️</div>
            <h2 className="text-xl font-semibold text-white mb-2">
              数据加载失败
            </h2>
            <p className="text-gray-400 mb-6">
              {projectsResult.error && '重点项目加载失败。'}
              {tasksResult.error && '任务数据加载失败。'}
              请稍后重试或联系管理员。
            </p>
            {process.env.NODE_ENV === 'development' && (
              <div className="space-y-2 text-sm text-gray-500 mt-4">
                <p className="text-yellow-400 font-semibold mb-2">
                  🔧 开发环境调试信息：
                </p>
                {projectsResult.error && (
                  <p className="text-left bg-[#0f172a] p-2 rounded">
                    • 项目错误: {projectsResult.error.message}
                  </p>
                )}
                {tasksResult.error && (
                  <p className="text-left bg-[#0f172a] p-2 rounded">
                    • 任务错误: {tasksResult.error.message}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-container space-y-6 p-6">
      {/* 页面标题和过滤按钮 */}
      <header className="workspace-header flex justify-between items-start gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">工作台</h1>
          <p className="text-gray-400 mt-1">{formatFullDate()}</p>
        </div>
        {/* 用户过滤按钮 */}
        <Suspense fallback={<div className="h-9 w-28 bg-[#1e293b] animate-pulse rounded" />}>
          <WorkspaceFilter />
        </Suspense>
      </header>

      {/* 重点项目模块 */}
      <FeaturedProjects initialData={projectsResult.data} />

      {/* 艾森豪威尔矩阵 */}
      <WeekTaskMatrix initialData={tasksResult.data} />
    </div>
  );
}
