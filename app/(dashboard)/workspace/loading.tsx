/**
 * 工作台加载骨架屏
 *
 * 在数据获取期间显示，提升用户体验
 */
export default function WorkspaceLoading() {
  return (
    <div
      className="workspace-container space-y-6 p-6"
      role="status"
      aria-label="加载中"
      aria-live="polite"
    >
      {/* 页面标题骨架 */}
      <header className="workspace-header">
        <div className="h-9 w-32 bg-gray-700 rounded mb-2 animate-pulse"></div>
        <div className="h-5 w-48 bg-gray-800 rounded animate-pulse"></div>
      </header>

      {/* 重点项目骨架 */}
      <div className="bg-[#1e293b] border border-[#475569] rounded-lg p-6">
        <div className="h-6 w-40 bg-gray-700 rounded mb-4 animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i: any) => (
            <div key={i} className="bg-[#0f172a] rounded-lg p-4 border border-[#475569]">
              <div className="h-5 w-3/4 bg-gray-700 rounded mb-3 animate-pulse"></div>
              <div className="h-4 w-1/2 bg-gray-800 rounded mb-3 animate-pulse"></div>
              <div className="h-2 w-full bg-gray-700 rounded mb-3 animate-pulse"></div>
              <div className="flex justify-between">
                <div className="h-4 w-20 bg-gray-800 rounded animate-pulse"></div>
                <div className="h-4 w-16 bg-gray-800 rounded animate-pulse"></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 任务矩阵骨架 */}
      <div className="bg-[#1e293b] border border-[#475569] rounded-lg p-6">
        <div className="h-6 w-48 bg-gray-700 rounded mb-4 animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i: any) => (
            <div key={i} className="bg-[#0f172a] rounded-lg p-4 border border-[#475569] min-h-[200px]">
              <div className="h-5 w-32 bg-gray-700 rounded mb-3 animate-pulse"></div>
              <div className="space-y-2">
                <div className="h-20 bg-gray-800 rounded animate-pulse"></div>
                <div className="h-20 bg-gray-800 rounded animate-pulse"></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 重点文档骨架 */}
      <div className="bg-[#1e293b] border border-[#475569] rounded-lg p-6">
        <div className="h-6 w-40 bg-gray-700 rounded mb-4 animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i: any) => (
            <div key={i} className="bg-[#0f172a] rounded-lg p-4 border border-[#475569]">
              <div className="h-5 w-3/4 bg-gray-700 rounded mb-2 animate-pulse"></div>
              <div className="h-4 w-1/2 bg-gray-800 rounded animate-pulse"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
