/**
 * 艾森豪威尔矩阵组件 (Week Task Matrix)
 *
 * 功能:
 * - 显示今天+未来7天的任务(滚动时间窗口)
 * - 根据紧急性和重要性自动分配到4个象限
 * - 支持象限间拖拽移动任务
 * - 自动更新任务的优先级和紧急性设置
 *
 * 象限说明:
 * - do-first (重要且紧急): 立即处理
 * - schedule (重要不紧急): 安排时间
 * - delegate (不重要但紧急): 考虑委托
 * - eliminate (不重要不紧急): 考虑取消
 */

import type { QuadrantTasks } from '@/types/workspace';
import { DraggableMatrix } from './draggable-matrix';

interface WeekTaskMatrixProps {
  initialData: QuadrantTasks;
}

export function WeekTaskMatrix({ initialData }: WeekTaskMatrixProps) {
  // 空状态处理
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
        <h2
          id="task-matrix-title"
          className="text-xl font-semibold text-white mb-4 flex items-center gap-2"
        >
          📊 本周任务矩阵
        </h2>

        <div className="text-center py-12">
          <div className="text-6xl mb-4">🎯</div>
          <p className="text-gray-400 mb-2">未来7天没有待办任务</p>
          <p className="text-sm text-gray-500">
            设置任务的截止时间后,它们会自动出现在这里
          </p>
        </div>
      </section>
    );
  }

  return <DraggableMatrix initialData={initialData} />;
}
