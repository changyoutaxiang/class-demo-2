/**
 * 统一的加载骨架屏组件
 * 为不同页面提供一致的加载体验
 */

export function KanbanLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* 页面标题骨架 */}
      <div>
        <div className="h-8 bg-gray-700 rounded w-48 mb-2"></div>
        <div className="h-4 bg-gray-600 rounded w-64"></div>
      </div>

      {/* 筛选栏骨架 */}
      <div className="flex gap-4">
        <div className="h-10 bg-gray-700 rounded flex-1 max-w-md"></div>
        <div className="h-10 bg-gray-700 rounded w-48"></div>
        <div className="h-10 bg-gray-700 rounded w-64"></div>
        <div className="h-10 bg-gray-700 rounded w-32"></div>
      </div>

      {/* 看板列骨架 */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="min-w-[320px] space-y-3">
            <div className="h-12 bg-gray-700 rounded flex items-center px-4">
              <div className="w-4 h-4 bg-gray-600 rounded mr-2"></div>
              <div className="h-4 bg-gray-600 rounded w-20"></div>
            </div>
            {Array.from({ length: 3 }).map((_, j) => (
              <div key={j} className="bg-gray-600 rounded p-4 space-y-2">
                <div className="h-4 bg-gray-500 rounded w-3/4"></div>
                <div className="h-3 bg-gray-500 rounded w-1/2"></div>
                <div className="flex gap-2 mt-3">
                  <div className="h-6 bg-gray-500 rounded w-16"></div>
                  <div className="h-6 bg-gray-500 rounded w-12"></div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* 统计信息骨架 */}
      <div className="h-16 bg-gray-700 rounded p-4 flex justify-between items-center">
        <div className="h-4 bg-gray-600 rounded w-32"></div>
        <div className="flex gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-4 bg-gray-600 rounded w-16"></div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProjectsLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* 页面标题骨架 */}
      <div className="flex justify-between items-center">
        <div>
          <div className="h-8 bg-gray-700 rounded w-40 mb-2"></div>
          <div className="h-4 bg-gray-600 rounded w-64"></div>
        </div>
        <div className="h-10 bg-gray-700 rounded w-32"></div>
      </div>

      {/* 筛选栏骨架 */}
      <div className="flex gap-4">
        <div className="h-10 bg-gray-700 rounded flex-1 max-w-md"></div>
        <div className="h-10 bg-gray-700 rounded w-48"></div>
      </div>

      {/* 项目卡片网格骨架 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-gray-700 rounded-lg p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="space-y-2 flex-1">
                <div className="h-6 bg-gray-600 rounded w-3/4"></div>
                <div className="h-4 bg-gray-600 rounded w-1/2"></div>
              </div>
              <div className="h-8 bg-gray-600 rounded w-16"></div>
            </div>

            <div className="space-y-2">
              <div className="h-3 bg-gray-600 rounded w-full"></div>
              <div className="h-3 bg-gray-600 rounded w-2/3"></div>
            </div>

            <div className="flex justify-between items-center">
              <div className="h-4 bg-gray-600 rounded w-20"></div>
              <div className="h-4 bg-gray-600 rounded w-24"></div>
            </div>

            <div className="flex gap-2">
              <div className="h-8 bg-gray-600 rounded w-20"></div>
              <div className="h-8 bg-gray-600 rounded w-16"></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GanttLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* 页面标题骨架 */}
      <div className="flex justify-between items-center">
        <div>
          <div className="h-8 bg-gray-700 rounded w-48 mb-2"></div>
          <div className="h-4 bg-gray-600 rounded w-72"></div>
        </div>
        <div className="flex gap-2">
          <div className="h-10 bg-gray-700 rounded w-32"></div>
          <div className="h-10 bg-gray-700 rounded w-24"></div>
        </div>
      </div>

      {/* 控制面板骨架 */}
      <div className="bg-gray-700 rounded p-4 flex gap-4">
        <div className="h-10 bg-gray-600 rounded w-48"></div>
        <div className="h-10 bg-gray-600 rounded w-32"></div>
        <div className="h-10 bg-gray-600 rounded w-40"></div>
      </div>

      {/* 甘特图骨架 */}
      <div className="bg-gray-700 rounded overflow-hidden">
        {/* 甘特图头部 */}
        <div className="h-12 bg-gray-600 border-b border-gray-500"></div>

        {/* 甘特图内容 */}
        <div className="p-4 space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 h-10">
              <div className="h-6 bg-gray-600 rounded w-48"></div>
              <div className="flex-1 bg-gray-600 rounded h-6"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AILoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* 页面标题骨架 */}
      <div>
        <div className="h-8 bg-gray-700 rounded w-56 mb-2"></div>
        <div className="h-4 bg-gray-600 rounded w-80"></div>
      </div>

      {/* AI功能卡片骨架 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-gray-700 rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gray-600 rounded"></div>
              <div className="space-y-2">
                <div className="h-5 bg-gray-600 rounded w-32"></div>
                <div className="h-3 bg-gray-600 rounded w-24"></div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="h-3 bg-gray-600 rounded w-full"></div>
              <div className="h-3 bg-gray-600 rounded w-3/4"></div>
              <div className="h-3 bg-gray-600 rounded w-1/2"></div>
            </div>

            <div className="flex justify-between items-center">
              <div className="h-6 bg-gray-600 rounded w-20"></div>
              <div className="h-8 bg-gray-600 rounded w-24"></div>
            </div>
          </div>
        ))}
      </div>

      {/* AI聊天界面骨架 */}
      <div className="bg-gray-700 rounded-lg p-6 space-y-4">
        <div className="h-6 bg-gray-600 rounded w-48"></div>

        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-3">
              <div className="w-8 h-8 bg-gray-600 rounded-full"></div>
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-600 rounded w-3/4"></div>
                <div className="h-4 bg-gray-600 rounded w-1/2"></div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <div className="flex-1 h-10 bg-gray-600 rounded"></div>
          <div className="h-10 bg-gray-600 rounded w-20"></div>
        </div>
      </div>
    </div>
  );
}

export function ReportsLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* 页面标题骨架 */}
      <div className="flex justify-between items-center">
        <div>
          <div className="h-8 bg-gray-700 rounded w-40 mb-2"></div>
          <div className="h-4 bg-gray-600 rounded w-64"></div>
        </div>
        <div className="flex gap-2">
          <div className="h-10 bg-gray-700 rounded w-32"></div>
          <div className="h-10 bg-gray-700 rounded w-24"></div>
        </div>
      </div>

      {/* 统计卡片骨架 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-gray-700 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-4 bg-gray-600 rounded w-20"></div>
              <div className="w-8 h-8 bg-gray-600 rounded"></div>
            </div>
            <div className="h-8 bg-gray-600 rounded w-16"></div>
            <div className="h-3 bg-gray-600 rounded w-24"></div>
          </div>
        ))}
      </div>

      {/* 图表区域骨架 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gray-700 rounded-lg p-6">
          <div className="h-6 bg-gray-600 rounded w-48 mb-4"></div>
          <div className="h-64 bg-gray-600 rounded"></div>
        </div>
        <div className="bg-gray-700 rounded-lg p-6">
          <div className="h-6 bg-gray-600 rounded w-40 mb-4"></div>
          <div className="h-64 bg-gray-600 rounded"></div>
        </div>
      </div>
    </div>
  );
}