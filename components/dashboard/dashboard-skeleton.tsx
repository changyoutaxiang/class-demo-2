import { Card, CardContent, CardHeader } from "@/components/ui/card";

/**
 * Dashboard骨架屏组件
 * 用于解决CLS（累积布局偏移）问题
 *
 * 设计原则：
 * 1. 固定高度，预留空间
 * 2. 匹配实际内容布局
 * 3. 优雅的动画效果
 */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* 页面标题骨架 */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-32 bg-gray-700 rounded" />
          <div className="h-4 w-48 bg-gray-700 rounded" />
        </div>
        <div className="h-10 w-40 bg-gray-700 rounded" />
      </div>

      {/* 重点项目骨架 - 固定高度防止CLS */}
      <Card className="bg-[#1e293b] border-[#475569] h-[320px]">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 bg-gray-700 rounded" />
              <div className="h-6 w-24 bg-gray-700 rounded" />
            </div>
            <div className="h-6 w-12 bg-gray-700 rounded" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="p-4 rounded-lg border border-[#475569] bg-[#0f172a]/50"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <div className="flex-1 space-y-1">
                      <div className="h-5 w-full bg-gray-700 rounded" />
                      <div className="h-3 w-24 bg-gray-700 rounded" />
                    </div>
                    <div className="h-6 w-8 bg-gray-700 rounded ml-2" />
                  </div>
                  <div className="space-y-1">
                    <div className="h-3 w-16 bg-gray-700 rounded" />
                    <div className="h-2 bg-gray-700 rounded" />
                  </div>
                  <div className="flex justify-between">
                    <div className="h-3 w-20 bg-gray-700 rounded" />
                    <div className="h-3 w-16 bg-gray-700 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 重点文档骨架 - 固定高度 */}
      <Card className="bg-[#1e293b] border-[#475569] h-[280px]">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 bg-gray-700 rounded" />
              <div className="h-6 w-24 bg-gray-700 rounded" />
            </div>
            <div className="h-6 w-12 bg-gray-700 rounded" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-3 rounded-lg border border-[#475569] bg-[#0f172a]/50">
                <div className="space-y-2">
                  <div className="h-5 w-full bg-gray-700 rounded" />
                  <div className="h-3 w-32 bg-gray-700 rounded" />
                  <div className="h-3 w-24 bg-gray-700 rounded" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 本周任务骨架 */}
        <Card className="bg-[#1e293b] border-[#475569] h-[400px]">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-5 w-5 bg-gray-700 rounded" />
                <div className="h-6 w-24 bg-gray-700 rounded" />
              </div>
              <div className="h-6 w-12 bg-gray-700 rounded" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="p-3 rounded-lg border border-[#475569] bg-[#0f172a]/50">
                  <div className="space-y-2">
                    <div className="h-4 w-full bg-gray-700 rounded" />
                    <div className="flex justify-between">
                      <div className="h-3 w-32 bg-gray-700 rounded" />
                      <div className="h-3 w-16 bg-gray-700 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 项目完成情况骨架 */}
        <Card className="bg-[#1e293b] border-[#475569] h-[400px]">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <div className="h-5 w-5 bg-gray-700 rounded" />
              <div className="h-6 w-32 bg-gray-700 rounded" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-2 rounded">
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-32 bg-gray-700 rounded" />
                    <div className="h-3 w-12 bg-gray-700 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 近期新增骨架 */}
      <Card className="bg-[#1e293b] border-[#475569] h-[320px]">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 bg-gray-700 rounded" />
            <div className="h-6 w-24 bg-gray-700 rounded" />
            <div className="h-4 w-16 bg-gray-700 rounded" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-3 rounded-lg border border-[#475569] bg-[#0f172a]/50">
                <div className="space-y-2">
                  <div className="h-4 w-full bg-gray-700 rounded" />
                  <div className="h-3 w-48 bg-gray-700 rounded" />
                  <div className="flex justify-between">
                    <div className="h-3 w-20 bg-gray-700 rounded" />
                    <div className="h-3 w-16 bg-gray-700 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}