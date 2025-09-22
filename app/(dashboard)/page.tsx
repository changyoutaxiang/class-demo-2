"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FolderOpen,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingUp,
  Activity
} from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { supabase } from "@/lib/supabase/client";
import { format, subDays } from "date-fns";
import { zhCN } from "date-fns/locale";

// 仪表盘页面 - PRD 3.3.1设计
export default function DashboardPage() {
  const [stats, setStats] = useState({
    totalProjects: 0,
    completedTasks: 0,
    inProgressTasks: 0,
    blockedTasks: 0,
    completionRate: 0,
    thisWeekCompleted: 0,
  });

  const [projectProgress, setProjectProgress] = useState<any[]>([]);
  const [timeDistribution, setTimeDistribution] = useState<any[]>([]);
  const [recentTasks, setRecentTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchStats(),
        fetchProjectProgress(),
        fetchTimeDistribution(),
        fetchRecentTasks(),
      ]);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      // 获取项目总数
      const { count: projectCount } = await supabase
        .from("projects")
        .select("*", { count: "exact", head: true })
        .neq("status", "archived");

      // 获取任务统计
      const { data: tasks } = await supabase.from("tasks").select("status");

      const taskStats = tasks?.reduce(
        (acc, task) => {
          if (task.status === "done") acc.completedTasks++;
          else if (task.status === "in_progress") acc.inProgressTasks++;
          else if (task.status === "blocked") acc.blockedTasks++;
          return acc;
        },
        { completedTasks: 0, inProgressTasks: 0, blockedTasks: 0 }
      ) || { completedTasks: 0, inProgressTasks: 0, blockedTasks: 0 };

      // 获取本周完成的任务
      const weekAgo = subDays(new Date(), 7);
      const { count: weekCompleted } = await supabase
        .from("tasks")
        .select("*", { count: "exact", head: true })
        .eq("status", "done")
        .gte("updated_at", weekAgo.toISOString());

      // 计算完成率
      const totalTasks = tasks?.length || 0;
      const completionRate = totalTasks > 0
        ? Math.round((taskStats.completedTasks / totalTasks) * 100)
        : 0;

      setStats({
        totalProjects: projectCount || 0,
        completedTasks: taskStats.completedTasks,
        inProgressTasks: taskStats.inProgressTasks,
        blockedTasks: taskStats.blockedTasks,
        completionRate,
        thisWeekCompleted: weekCompleted || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const fetchProjectProgress = async () => {
    try {
      const { data: projects } = await supabase
        .from("projects")
        .select(`
          id,
          name,
          progress_percentage,
          project_group:project_groups(name)
        `)
        .neq("status", "archived")
        .order("progress_percentage", { ascending: false })
        .limit(5);

      if (projects) {
        const chartData = projects.map((project) => ({
          name: project.name.length > 15
            ? project.name.substring(0, 15) + "..."
            : project.name,
          进度: project.progress_percentage || 0,
          项目组: project.project_group?.name || "未分组",
        }));
        setProjectProgress(chartData);
      }
    } catch (error) {
      console.error("Error fetching project progress:", error);
    }
  };

  const fetchTimeDistribution = async () => {
    try {
      // 获取最近7天的时间分布
      const days = Array.from({ length: 7 }, (_, i) => {
        const date = subDays(new Date(), 6 - i);
        return {
          date: format(date, "MM-dd"),
          day: format(date, "EEE", { locale: zhCN }),
        };
      });

      const { data: timeLogs } = await supabase
        .from("time_entries")
        .select("*")
        .gte("created_at", subDays(new Date(), 7).toISOString());

      const timeByDay = days.map((day) => {
        const dayLogs = timeLogs?.filter((log) => {
          const logDate = format(new Date(log.created_at), "MM-dd");
          return logDate === day.date;
        }) || [];

        const totalMinutes = dayLogs.reduce((sum, log) => {
          return sum + (log.duration_minutes || 0);
        }, 0);

        return {
          日期: day.day,
          工时: Math.round(totalMinutes / 60 * 10) / 10,
        };
      });

      setTimeDistribution(timeByDay);
    } catch (error) {
      console.error("Error fetching time distribution:", error);
    }
  };

  const fetchRecentTasks = async () => {
    try {
      const { data: tasks } = await supabase
        .from("tasks")
        .select(`
          id,
          name,
          status,
          priority,
          updated_at,
          project:projects(name)
        `)
        .order("updated_at", { ascending: false })
        .limit(5);

      setRecentTasks(tasks || []);
    } catch (error) {
      console.error("Error fetching recent tasks:", error);
    }
  };

  const statusMap: Record<string, string> = {
    todo: "待办",
    in_progress: "进行中",
    done: "已完成",
    blocked: "阻塞中",
  };

  const priorityColors: Record<string, string> = {
    low: "bg-[#10b981]",
    medium: "bg-[#f59e0b]",
    high: "bg-[#ef4444]",
    urgent: "bg-[#dc2626]",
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
            {loading ? (
              <div className="h-[300px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : projectProgress.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={projectProgress}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                  <XAxis
                    dataKey="name"
                    stroke="#94a3b8"
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                    domain={[0, 100]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1e293b",
                      border: "1px solid #475569",
                      borderRadius: "6px",
                    }}
                    labelStyle={{ color: "#e2e8f0" }}
                  />
                  <Bar dataKey="进度" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-400">
                暂无项目数据
              </div>
            )}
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
            {loading ? (
              <div className="h-[300px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : timeDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={timeDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                  <XAxis
                    dataKey="日期"
                    stroke="#94a3b8"
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: "#94a3b8", fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1e293b",
                      border: "1px solid #475569",
                      borderRadius: "6px",
                    }}
                    labelStyle={{ color: "#e2e8f0" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="工时"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={{ fill: "#10b981", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-400">
                暂无时间记录
              </div>
            )}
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
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : recentTasks.length > 0 ? (
              recentTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-3 bg-[#0f172a] rounded-lg hover:bg-[#475569]/20 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        priorityColors[task.priority] || "bg-gray-400"
                      }`}
                    />
                    <div>
                      <p className="text-white text-sm font-medium">{task.name}</p>
                      <p className="text-gray-400 text-xs">
                        {task.project?.name || "未分配项目"} • {
                          task.updated_at
                            ? format(new Date(task.updated_at), "MM-dd HH:mm")
                            : "未知时间"
                        }
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-gray-400">
                    {statusMap[task.status] || task.status}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-gray-400">
                暂无任务记录
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}