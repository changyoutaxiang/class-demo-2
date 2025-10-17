"use client";

import dynamic from 'next/dynamic';
import type { QuadrantTasks } from '@/types/workspace';

const DraggableMatrix = dynamic(
  () => import('./draggable-matrix').then(mod => mod.DraggableMatrix),
  {
    ssr: false,
    loading: () => (
      <section className="bg-[#1e293b] border border-[#475569] rounded-lg p-6 min-h-[320px] animate-pulse" />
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
      <section
        className="bg-[#1e293b] border border-[#475569] rounded-lg p-8"
        aria-labelledby="task-matrix-title"
      >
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
