"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  BarChart3,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Calendar,
  Users,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { format, startOfWeek, endOfWeek, subDays, addDays } from "date-fns";
import { zhCN } from "date-fns/locale";
import { SmartReport } from "@/components/ai/smart-report";

interface ProjectStats {
  total: number;
  completed: number;
  inProgress: number;
  todo: number;
  completionRate: number;
}

interface TimeStats {
  totalEstimated: number;
  totalActual: number;
  efficiency: number;
  weeklyData: Array<{
    date: string;
    hours: number;
  }>;
}

interface TaskDistribution {
  name: string;
  value: number;
  color: string;
}

export default function ReportsPage() {
  const [projectStats, setProjectStats] = useState<ProjectStats>({
    total: 0,
    completed: 0,
    inProgress: 0,
    todo: 0,
    completionRate: 0,
  });

  const [timeStats, setTimeStats] = useState<TimeStats>({
    totalEstimated: 0,
    totalActual: 0,
    efficiency: 0,
    weeklyData: [],
  });

  const [taskDistribution, setTaskDistribution] = useState<TaskDistribution[]>([]);
  const [projectProgress, setProjectProgress] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState("week");

  useEffect(() => {
    fetchReportData();
  }, [timeRange]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchProjectStats(),
        fetchTimeStats(),
        fetchTaskDistribution(),
        fetchProjectProgress(),
      ]);
    } catch (error) {
      console.error("Error fetching report data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjectStats = async () => {
    const { data: projects, error } = await supabase
      .from("projects")
      .select("*, tasks(status)");

    if (error) {
      console.error("Error fetching project stats:", error);
      return;
    }

    if (projects) {
      const stats = {
        total: projects.length,
        completed: 0,
        inProgress: 0,
        todo: 0,
        completionRate: 0,
      };

      projects.forEach((project) => {
        const tasks = project.tasks || [];
        const completedTasks = tasks.filter((t: any) => t.status === "done").length;
        const totalTasks = tasks.length;

        if (totalTasks === 0) {
          stats.todo++;
        } else if (completedTasks === totalTasks) {
          stats.completed++;
        } else {
          stats.inProgress++;
        }
      });

      stats.completionRate = stats.total > 0
        ? Math.round((stats.completed / stats.total) * 100)
        : 0;

      setProjectStats(stats);
    }
  };

  const fetchTimeStats = async () => {
    const endDate = new Date();
    let startDate = new Date();

    switch (timeRange) {
      case "week":
        startDate = subDays(endDate, 7);
        break;
      case "month":
        startDate = subDays(endDate, 30);
        break;
      case "quarter":
        startDate = subDays(endDate, 90);
        break;
    }

    // 获取时间记录
    const { data: timeEntries, error: timeError } = await supabase
      .from("time_entries")
      .select("*")
      .gte("start_time", startDate.toISOString())
      .lte("start_time", endDate.toISOString());

    if (timeError) {
      console.error("Error fetching time entries:", timeError);
      return;
    }

    // 获取任务预估时间
    const { data: tasks, error: tasksError } = await supabase
      .from("tasks")
      .select("estimated_hours, actual_hours");

    if (tasksError) {
      console.error("Error fetching tasks:", tasksError);
      return;
    }

    // 计算统计数据
    let totalActual = 0;
    let totalEstimated = 0;
    const dailyData: { [key: string]: number } = {};

    timeEntries?.forEach((entry) => {
      const hours = (entry.duration_minutes || 0) / 60;
      totalActual += hours;

      const dateKey = format(new Date(entry.start_time), "MM-dd");
      dailyData[dateKey] = (dailyData[dateKey] || 0) + hours;
    });

    tasks?.forEach((task) => {
      totalEstimated += task.estimated_hours || 0;
    });

    // 准备图表数据
    const weeklyData = [];
    for (let i = 6; i >= 0; i--) {
      const date = subDays(endDate, i);
      const dateKey = format(date, "MM-dd");
      weeklyData.push({
        date: dateKey,
        hours: Math.round((dailyData[dateKey] || 0) * 10) / 10,
      });
    }

    const efficiency = totalEstimated > 0 && totalActual > 0
      ? Math.round((totalEstimated / totalActual) * 100)
      : 0;

    setTimeStats({
      totalEstimated,
      totalActual,
      efficiency,
      weeklyData,
    });
  };

  const fetchTaskDistribution = async () => {
    const { data: tasks, error } = await supabase
      .from("tasks")
      .select("status");

    if (error) {
      console.error("Error fetching task distribution:", error);
      return;
    }

    if (tasks) {
      const distribution: { [key: string]: number } = {
        todo: 0,
        in_progress: 0,
        done: 0,
        blocked: 0,
      };

      tasks.forEach((task) => {
        const status = task.status || "todo";
        distribution[status] = (distribution[status] || 0) + 1;
      });

      const colors: { [key: string]: string } = {
        todo: "#6b7280",
        in_progress: "#3b82f6",
        done: "#10b981",
        blocked: "#ef4444",
      };

      const labels: { [key: string]: string } = {
        todo: "待办",
        in_progress: "进行中",
        done: "已完成",
        blocked: "阻塞中",
      };

      const data = Object.entries(distribution)
        .filter(([_, value]) => value > 0)
        .map(([key, value]) => ({
          name: labels[key] || key,
          value,
          color: colors[key] || "#94a3b8",
        }));

      setTaskDistribution(data);
    }
  };

  const fetchProjectProgress = async () => {
    const { data: projects, error } = await supabase
      .from("projects")
      .select("name, tasks(status)")
      .limit(10);

    if (error) {
      console.error("Error fetching project progress:", error);
      return;
    }

    if (projects) {
      const progressData = projects.map((project) => {
        const tasks = project.tasks || [];
        const completedTasks = tasks.filter((t: any) => t.status === "done").length;
        const totalTasks = tasks.length;
        const progress = totalTasks > 0
          ? Math.round((completedTasks / totalTasks) * 100)
          : 0;

        return {
          name: project.name,
          progress,
          completed: completedTasks,
          total: totalTasks,
        };
      });

      setProjectProgress(progressData.sort((a, b) => b.progress - a.progress));
    }
  };

  const formatHours = (hours: number) => {
    if (hours === 0) return "0h";
    if (hours < 1) return `${Math.round(hours * 60)}m`;
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-60px)]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          <p className="text-gray-400">加载报表数据...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <BarChart3 className="h-6 w-6" />
          报表统计
        </h1>

        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectTrigger className="w-[120px] bg-[#1e293b] border-[#475569]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e293b] border-[#475569]">
            <SelectItem value="week">最近7天</SelectItem>
            <SelectItem value="month">最近30天</SelectItem>
            <SelectItem value="quarter">最近90天</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">
              项目总数
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-white">
                {projectStats.total}
              </span>
              <FileText className="h-4 w-4 text-gray-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">
              完成率
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-green-400">
                {projectStats.completionRate}%
              </span>
              <CheckCircle2 className="h-4 w-4 text-green-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">
              总工时
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-white">
                {formatHours(timeStats.totalActual)}
              </span>
              <Clock className="h-4 w-4 text-gray-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">
              时间效率
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <span className={`text-2xl font-bold ${
                timeStats.efficiency >= 90 && timeStats.efficiency <= 110
                  ? "text-green-400"
                  : timeStats.efficiency >= 75 && timeStats.efficiency <= 125
                  ? "text-yellow-400"
                  : "text-red-400"
              }`}>
                {timeStats.efficiency}%
              </span>
              <TrendingUp className="h-4 w-4 text-gray-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 图表区域 */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="bg-[#1e293b] border-[#475569]">
          <TabsTrigger value="overview">总览</TabsTrigger>
          <TabsTrigger value="progress">进度</TabsTrigger>
          <TabsTrigger value="time">时间</TabsTrigger>
          <TabsTrigger value="distribution">分布</TabsTrigger>
          <TabsTrigger value="ai-report">AI智能报告</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 项目进度 */}
            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-base">项目进度 Top 10</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={projectProgress}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                    <XAxis
                      dataKey="name"
                      stroke="#94a3b8"
                      angle={-45}
                      textAnchor="end"
                      height={80}
                    />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1e293b",
                        border: "1px solid #475569"
                      }}
                    />
                    <Bar dataKey="progress" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* 任务分布 */}
            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-base">任务状态分布</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={taskDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {taskDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1e293b",
                        border: "1px solid #475569"
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="progress">
          <Card className="bg-[#1e293b] border-[#475569]">
            <CardHeader>
              <CardTitle className="text-base">项目完成情况</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {projectProgress.map((project) => (
                  <div key={project.name} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-300">{project.name}</span>
                      <span className="text-gray-400">
                        {project.completed}/{project.total} 任务
                      </span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="time">
          <Card className="bg-[#1e293b] border-[#475569]">
            <CardHeader>
              <CardTitle className="text-base">工时趋势</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <AreaChart data={timeStats.weeklyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                  <XAxis dataKey="date" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1e293b",
                      border: "1px solid #475569"
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="hours"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.3}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="distribution">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-base">项目状态分布</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-green-500 rounded-full" />
                      <span className="text-sm text-gray-300">已完成</span>
                    </div>
                    <span className="text-sm font-medium text-white">
                      {projectStats.completed} 个
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-blue-500 rounded-full" />
                      <span className="text-sm text-gray-300">进行中</span>
                    </div>
                    <span className="text-sm font-medium text-white">
                      {projectStats.inProgress} 个
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-gray-500 rounded-full" />
                      <span className="text-sm text-gray-300">待开始</span>
                    </div>
                    <span className="text-sm font-medium text-white">
                      {projectStats.todo} 个
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-base">时间统计</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-300">预估总时间</span>
                    <span className="text-sm font-medium text-white">
                      {formatHours(timeStats.totalEstimated)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-300">实际总时间</span>
                    <span className="text-sm font-medium text-white">
                      {formatHours(timeStats.totalActual)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-300">时间差异</span>
                    <span className={`text-sm font-medium ${
                      timeStats.totalActual > timeStats.totalEstimated
                        ? "text-red-400"
                        : "text-green-400"
                    }`}>
                      {formatHours(Math.abs(timeStats.totalEstimated - timeStats.totalActual))}
                      {timeStats.totalActual > timeStats.totalEstimated ? " 超时" : " 节省"}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ai-report">
          <SmartReport />
        </TabsContent>
      </Tabs>
    </div>
  );
}