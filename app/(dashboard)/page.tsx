import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FolderOpen,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingUp,
  Activity
} from "lucide-react";

// 仪表盘页面 - PRD 3.3.1设计
export default function DashboardPage() {
  // 模拟数据 - 实际应从数据库获取
  const stats = {
    totalProjects: 12,
    completedTasks: 45,
    inProgressTasks: 23,
    blockedTasks: 5,
    completionRate: 66,
    thisWeekCompleted: 8,
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div>
        <h2 className="text-3xl font-bold text-white">仪表盘</h2>
        <p className="text-gray-400 mt-1">项目管理概览</p>
      </div>

      {/* 统计卡片区域 - 4个卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-300">
              活跃项目
            </CardTitle>
            <FolderOpen className="h-4 w-4 text-[#3b82f6]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{stats.totalProjects}</div>
            <p className="text-xs text-gray-400 mt-1">
              5个项目组
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-300">
              已完成任务
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-[#10b981]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{stats.completedTasks}</div>
            <p className="text-xs text-gray-400 mt-1">
              本周完成 {stats.thisWeekCompleted} 个
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-300">
              进行中任务
            </CardTitle>
            <Clock className="h-4 w-4 text-[#f59e0b]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{stats.inProgressTasks}</div>
            <p className="text-xs text-gray-400 mt-1">
              {stats.blockedTasks} 个阻塞中
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-300">
              完成率
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#3b82f6]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{stats.completionRate}%</div>
            <div className="mt-2 h-2 bg-[#0f172a] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#3b82f6] transition-all"
                style={{ width: `${stats.completionRate}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 图表区域 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 项目进度图表 */}
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader>
            <CardTitle className="text-white flex items-center">
              <Activity className="h-5 w-5 mr-2" />
              项目进度
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] flex items-center justify-center text-gray-400">
              图表区域 - 待实现
            </div>
          </CardContent>
        </Card>

        {/* 时间分布图表 */}
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader>
            <CardTitle className="text-white flex items-center">
              <Clock className="h-5 w-5 mr-2" />
              时间分布
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] flex items-center justify-center text-gray-400">
              图表区域 - 待实现
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 最近任务列表 */}
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white">最近任务</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 bg-[#0f172a] rounded-lg hover:bg-[#475569]/20 transition-colors"
              >
                <div className="flex items-center space-x-3">
                  <div
                    className={`w-2 h-2 rounded-full ${
                      i % 3 === 0 ? "bg-[#10b981]" : i % 3 === 1 ? "bg-[#f59e0b]" : "bg-[#3b82f6]"
                    }`}
                  />
                  <div>
                    <p className="text-white text-sm font-medium">示例任务 {i}</p>
                    <p className="text-gray-400 text-xs">项目名称 • 2天前更新</p>
                  </div>
                </div>
                <span className="text-xs text-gray-400">进行中</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}