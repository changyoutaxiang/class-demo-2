/**
 * 后台应用通用加载骨架屏组件 - 性能优化版本
 *
 * 用途: 所有后台页面的通用加载状态
 * - 工作台、项目管理、看板视图、记事本等
 *
 * 优化目标:
 * - ✅ 减少CLS: 使用固定高度预留空间,与真实内容完全匹配
 * - ✅ 改善感知性能: 用户立即看到页面结构
 * - ✅ 无障碍支持: 添加ARIA标签,支持屏幕阅读器
 *
 * 设计原则:
 * - 所有条件渲染的模块(如超期警告)也预留空间
 * - 使用固定高度(h-[Xpx])而不是最小高度(min-h)
 * - 骨架屏数量基于历史平均值,不求完美匹配
 */
export default function DashboardLoading() {
  return (
    <div
      className="space-y-6"
      data-loading="page-skeleton"
      role="status"
      aria-label="页面加载中"
      aria-live="polite"
    >
      {/* 屏幕阅读器提示 */}
      <span className="sr-only absolute w-px h-px p-0 -m-px overflow-hidden whitespace-nowrap border-0">
        正在加载页面数据,请稍候...
      </span>

      {/* 页面标题骨架 */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-9 w-32 bg-slate-700 rounded animate-pulse" />
          <div className="h-5 w-48 bg-slate-700/70 rounded animate-pulse" />
        </div>
        <div className="h-5 w-36 bg-slate-700/70 rounded animate-pulse" />
      </div>

      {/* 统计摘要卡片 - 4个 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={`stat-${i}`}
            className="bg-[#1e293b] border border-[#475569] rounded-lg p-4 h-24"
          >
            <div className="flex items-center justify-between">
              <div className="space-y-2 flex-1">
                <div className="h-3 w-16 bg-slate-700 rounded animate-pulse" />
                <div className="h-8 w-12 bg-slate-700 rounded animate-pulse" />
              </div>
              <div className="h-8 w-8 bg-slate-600 rounded-full animate-pulse" />
            </div>
          </div>
        ))}
      </div>

      {/* ✅ P0修复：超期警告模块占位 - 即使没有超期任务也预留空间，防止CLS */}
      {/* 使用固定高度280px，与真实超期警告卡片高度匹配 */}
      <div className="bg-[#1e293b] border border-red-500/30 rounded-lg h-[280px]">
        <div className="p-6 border-b border-[#475569]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-5 w-5 bg-slate-700 rounded animate-pulse" />
              <div className="h-5 w-24 bg-slate-700 rounded animate-pulse" />
            </div>
            <div className="h-6 w-20 bg-slate-700 rounded-full animate-pulse" />
          </div>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {[...Array(3)].map((_, i) => (
              <div
                key={`overdue-${i}`}
                className="bg-[#0f172a] rounded-lg p-4 h-32"
              >
                <div className="space-y-2 animate-pulse">
                  <div className="h-4 w-3/4 bg-slate-700 rounded" />
                  <div className="h-3 w-1/2 bg-slate-700/70 rounded" />
                  <div className="h-3 w-2/3 bg-slate-700/70 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ✅ P0修复：本周任务模块 - 使用固定高度480px */}
      <div className="w-full">
        <div className="bg-[#1e293b] border border-[#475569] rounded-lg h-[480px]">
          {/* 卡片标题 */}
          <div className="p-6 border-b border-[#475569]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-5 w-5 bg-slate-700 rounded animate-pulse" />
                <div className="h-5 w-24 bg-slate-700 rounded animate-pulse" />
              </div>
              <div className="h-6 w-16 bg-slate-700 rounded-full animate-pulse" />
            </div>
          </div>

          {/* 任务列表骨架 */}
          <div className="p-6 space-y-6">
            {/* 今日任务组 - 平均4个 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 bg-slate-700 rounded animate-pulse" />
                <div className="h-4 w-20 bg-slate-700 rounded animate-pulse" />
                <div className="h-5 w-6 bg-slate-700 rounded-full animate-pulse" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {[...Array(4)].map((_, i) => (
                  <div
                    key={`task-${i}`}
                    className="bg-[#0f172a] rounded-lg p-4 h-32"
                  >
                    <div className="space-y-2 animate-pulse">
                      <div className="h-4 w-3/4 bg-slate-700 rounded" />
                      <div className="h-3 w-1/2 bg-slate-700/70 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 明日任务组 - 平均3个 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 bg-slate-700 rounded animate-pulse" />
                <div className="h-4 w-20 bg-slate-700 rounded animate-pulse" />
                <div className="h-5 w-6 bg-slate-700 rounded-full animate-pulse" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {[...Array(3)].map((_, i) => (
                  <div
                    key={`task-tomorrow-${i}`}
                    className="bg-[#0f172a] rounded-lg p-4 h-32"
                  >
                    <div className="space-y-2 animate-pulse">
                      <div className="h-4 w-3/4 bg-slate-700 rounded" />
                      <div className="h-3 w-1/2 bg-slate-700/70 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ✅ P0修复：项目完成情况模块 - 使用固定高度340px */}
      <div className="w-full">
        <div className="bg-[#1e293b] border border-[#475569] rounded-lg h-[340px]">
          <div className="p-6 border-b border-[#475569]">
            <div className="flex items-center gap-2">
              <div className="h-5 w-5 bg-slate-700 rounded animate-pulse" />
              <div className="h-5 w-32 bg-slate-700 rounded animate-pulse" />
            </div>
          </div>
          <div className="p-6 space-y-3 overflow-hidden">
            {[...Array(5)].map((_, i) => (
              <div
                key={`project-${i}`}
                className="flex items-center justify-between p-3 bg-[#0f172a] rounded"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="h-4 w-4 bg-slate-700 rounded animate-pulse shrink-0" />
                  <div className="h-4 w-48 max-w-full bg-slate-700 rounded animate-pulse" />
                </div>
                <div className="h-2 w-32 bg-slate-700 rounded-full animate-pulse shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ✅ P0修复：近期新增模块 - 使用固定高度320px */}
      <div className="w-full">
        <div className="bg-[#1e293b] border border-[#475569] rounded-lg h-[320px]">
          <div className="p-6 border-b border-[#475569]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-5 w-5 bg-slate-700 rounded animate-pulse" />
                <div className="h-5 w-24 bg-slate-700 rounded animate-pulse" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-6 w-20 bg-slate-700 rounded-full animate-pulse" />
                <div className="h-6 w-20 bg-slate-700 rounded-full animate-pulse" />
              </div>
            </div>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[...Array(6)].map((_, i) => (
                <div
                  key={`recent-${i}`}
                  className="bg-[#0f172a] rounded-lg p-3 h-24"
                >
                  <div className="space-y-2 animate-pulse">
                    <div className="h-4 w-2/3 bg-slate-700 rounded" />
                    <div className="h-3 w-1/2 bg-slate-700/70 rounded" />
                    <div className="h-3 w-3/4 bg-slate-700/70 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
