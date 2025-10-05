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

  return (
    <section
      className="bg-[#1e293b] border border-[#475569] rounded-lg p-6"
      aria-labelledby="task-matrix-title"
    >
      {/* 模块标题 */}
      <div className="mb-6">
        <h2
          id="task-matrix-title"
          className="text-xl font-semibold text-white flex items-center gap-2"
        >
          📊 艾森豪威尔矩阵
          <span className="text-sm text-gray-400 font-normal">
            (未来7天 · {totalTasks} 个任务)
          </span>
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          基于重要性和紧急性管理任务优先级
        </p>
      </div>

      {/* 四象限网格 - 待实现 */}
      <div className="grid grid-cols-2 gap-4">
        {/* 第一象限: 重要且紧急 */}
        <div className="border border-red-500/50 bg-red-500/10 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-red-400 mb-2">
            🔥 重要且紧急
            <span className="ml-2 text-xs text-gray-400">
              ({initialData['do-first'].length})
            </span>
          </h3>
          <p className="text-xs text-gray-500 mb-3">立即处理</p>
          {/* 任务卡片列表 - 待实现 */}
          <div className="space-y-2 text-sm text-gray-400">
            {initialData['do-first'].length === 0 ? (
              <p className="text-center py-4">暂无任务</p>
            ) : (
              initialData['do-first'].map((task) => (
                <div key={task.id} className="p-2 bg-gray-800/50 rounded">
                  {task.name}
                </div>
              ))
            )}
          </div>
        </div>

        {/* 第二象限: 重要不紧急 */}
        <div className="border border-blue-500/50 bg-blue-500/10 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-blue-400 mb-2">
            📅 重要不紧急
            <span className="ml-2 text-xs text-gray-400">
              ({initialData.schedule.length})
            </span>
          </h3>
          <p className="text-xs text-gray-500 mb-3">安排时间</p>
          <div className="space-y-2 text-sm text-gray-400">
            {initialData.schedule.length === 0 ? (
              <p className="text-center py-4">暂无任务</p>
            ) : (
              initialData.schedule.map((task) => (
                <div key={task.id} className="p-2 bg-gray-800/50 rounded">
                  {task.name}
                </div>
              ))
            )}
          </div>
        </div>

        {/* 第三象限: 不重要但紧急 */}
        <div className="border border-yellow-500/50 bg-yellow-500/10 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-yellow-400 mb-2">
            ⚡ 不重要但紧急
            <span className="ml-2 text-xs text-gray-400">
              ({initialData.delegate.length})
            </span>
          </h3>
          <p className="text-xs text-gray-500 mb-3">考虑委托</p>
          <div className="space-y-2 text-sm text-gray-400">
            {initialData.delegate.length === 0 ? (
              <p className="text-center py-4">暂无任务</p>
            ) : (
              initialData.delegate.map((task) => (
                <div key={task.id} className="p-2 bg-gray-800/50 rounded">
                  {task.name}
                </div>
              ))
            )}
          </div>
        </div>

        {/* 第四象限: 不重要不紧急 */}
        <div className="border border-gray-500/50 bg-gray-500/10 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-gray-400 mb-2">
            📋 不重要不紧急
            <span className="ml-2 text-xs text-gray-400">
              ({initialData.eliminate.length})
            </span>
          </h3>
          <p className="text-xs text-gray-500 mb-3">考虑取消</p>
          <div className="space-y-2 text-sm text-gray-400">
            {initialData.eliminate.length === 0 ? (
              <p className="text-center py-4">暂无任务</p>
            ) : (
              initialData.eliminate.map((task) => (
                <div key={task.id} className="p-2 bg-gray-800/50 rounded">
                  {task.name}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
