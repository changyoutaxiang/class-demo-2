"use client";

import dynamic from 'next/dynamic';
import type { QuadrantTasks } from '@/types/workspace';

const DraggableMatrix = dynamic(
  () => import('./draggable-matrix').then(mod => mod.DraggableMatrix),
  {
    ssr: false,
    loading: () => (
      <section className="space-y-4">
        <div className="h-8 bg-white/5 rounded animate-pulse" />
        <div className="grid grid-cols-2 gap-4 min-h-[320px]">
          <div className="bg-white/5 rounded animate-pulse" />
          <div className="bg-white/5 rounded animate-pulse" />
          <div className="bg-white/5 rounded animate-pulse" />
          <div className="bg-white/5 rounded animate-pulse" />
        </div>
      </section>
    ),
  }
);

interface WeekTaskMatrixProps {
  initialData: QuadrantTasks;
}

export function WeekTaskMatrix({ initialData }: WeekTaskMatrixProps) {
  const totalTasks = Object.values(initialData).reduce(
    (sum, tasks) => sum + tasks.length,
    0
  );

  if (totalTasks === 0) {
    return (
      <section className="space-y-4" aria-labelledby="task-matrix-title">
        {/* 模块标题 */}
        <div className="flex items-center gap-3 pb-3 border-b border-white/5">
          <h2 className="text-lg font-semibold text-white">🎯 重要紧急矩阵</h2>
          <span className="text-xs text-gray-500">未来7天</span>
        </div>

        {/* 空状态内容 */}
        <div className="text-center py-12">
          <div className="text-6xl mb-4">🎯</div>
          <p className="text-gray-400 mb-2">未来7天没有待办任务</p>
          <p className="text-sm text-gray-500">
            设置任务的完成日期后,它们会自动出现在这里
          </p>
        </div>
      </section>
    );
  }

  return <DraggableMatrix initialData={initialData} />;
}
