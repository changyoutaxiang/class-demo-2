"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Clock,
  TrendingUp,
  TrendingDown,
  Activity,
  Calendar,
  Target,
} from "lucide-react";
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth } from "date-fns";
import { supabase } from "@/lib/supabase/client";
import { Progress } from "@/components/ui/progress";

interface TimeStatsProps {
  taskId?: string;
  projectId?: string;
  className?: string;
}

interface TimeData {
  estimated_hours: number;
  actual_hours: number;
  today_hours: number;
  week_hours: number;
  month_hours: number;
  efficiency: number;
}

export function TimeStats({ taskId, projectId, className }: TimeStatsProps) {
  const [timeData, setTimeData] = useState<TimeData>({
    estimated_hours: 0,
    actual_hours: 0,
    today_hours: 0,
    week_hours: 0,
    month_hours: 0,
    efficiency: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTimeStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, projectId]);

  const fetchTimeStats = async () => {
    setLoading(true);
    try {
      const now = new Date();
      const todayStart = new Date(now.setHours(0, 0, 0, 0));
      const weekStart = startOfWeek(now, { weekStartsOn: 1 });
      const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
      const monthStart = startOfMonth(now);
      const monthEnd = endOfMonth(now);

      // 获取时间记录
      let timeEntries: any[] = [];

      if (taskId) {
        const { data, error } = await supabase
          .from("time_entries")
          .select("duration_minutes, start_time")
          .or(`task_id.eq.${taskId},subtask_id.in.(select id from subtasks where task_id='${taskId}')`);

        if (error) {
          console.error("Error fetching time entries:", error);
          throw error;
        }
        timeEntries = data || [];
      } else if (projectId) {
        // 首先获取项目的所有任务ID
        const { data: tasks, error: tasksError } = await (supabase
          .from("tasks") as any)
          .select("id")
          .eq("project_id", projectId);

        if (tasksError) {
          console.error("Error fetching tasks:", tasksError);
          throw tasksError;
        }

        const taskIds = tasks?.map((t: any) => t.id) || [];

        if (taskIds.length > 0) {
          // 然后获取这些任务的时间记录
          const { data, error } = await (supabase
            .from("time_entries") as any)
            .select("duration_minutes, start_time")
            .in("task_id", taskIds);

          if (error) {
            console.error("Error fetching time entries:", error);
            throw error;
          }
          timeEntries = data || [];
        }
      } else {
        // 获取所有时间记录
        const { data, error } = await supabase
          .from("time_entries")
          .select("duration_minutes, start_time");

        if (error) {
          console.error("Error fetching time entries:", error);
          throw error;
        }
        timeEntries = data || [];
      }

      // 计算各时间段的工时
      let todayHours = 0;
      let weekHours = 0;
      let monthHours = 0;
      let totalHours = 0;

      timeEntries.forEach((entry: any) => {
        const hours = (entry.duration_minutes || 0) / 60;
        const entryDate = new Date(entry.start_time);

        totalHours += hours;

        if (entryDate >= todayStart) {
          todayHours += hours;
        }
        if (entryDate >= weekStart && entryDate <= weekEnd) {
          weekHours += hours;
        }
        if (entryDate >= monthStart && entryDate <= monthEnd) {
          monthHours += hours;
        }
      });

      // 获取预估时间
      let estimatedHours = 0;
      if (taskId) {
        const { data: taskData } = await (supabase
          .from("tasks") as any)
          .select("estimated_hours")
          .eq("id", taskId)
          .single();

        estimatedHours = (taskData as any)?.estimated_hours || 0;

        // 获取子任务的预估时间
        const { data: subtasks } = await (supabase
          .from("subtasks") as any)
          .select("estimated_hours")
          .eq("task_id", taskId);

        subtasks?.forEach((subtask: any) => {
          estimatedHours += subtask.estimated_hours || 0;
        });
      } else if (projectId) {
        const { data: tasks } = await (supabase
          .from("tasks") as any)
          .select("estimated_hours")
          .eq("project_id", projectId);

        tasks?.forEach((task: any) => {
          estimatedHours += task.estimated_hours || 0;
        });
      }

      // 计算效率
      const efficiency = estimatedHours > 0 && totalHours > 0
        ? Math.round((estimatedHours / totalHours) * 100)
        : 0;

      setTimeData({
        estimated_hours: estimatedHours,
        actual_hours: totalHours,
        today_hours: todayHours,
        week_hours: weekHours,
        month_hours: monthHours,
        efficiency,
      });
    } catch (error) {
      console.error("获取时间统计失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatHours = (hours: number) => {
    if (hours === 0) return "0h";
    if (hours < 1) return `${Math.round(hours * 60)}m`;
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  const getEfficiencyColor = (efficiency: number) => {
    if (efficiency >= 90 && efficiency <= 110) return "text-green-400";
    if (efficiency >= 75 && efficiency <= 125) return "text-yellow-400";
    return "text-red-400";
  };

  const getEfficiencyIcon = (efficiency: number) => {
    if (efficiency >= 100) return <TrendingUp className="h-4 w-4" />;
    return <TrendingDown className="h-4 w-4" />;
  };

  if (loading) {
    return (
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardContent className="p-6">
          <div className="animate-pulse space-y-3">
            <div className="h-4 bg-gray-700 rounded w-3/4"></div>
            <div className="h-4 bg-gray-700 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`bg-[#1e293b] border-[#475569] ${className}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="h-4 w-4" />
          时间统计
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 预估 vs 实际 */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">预估时间</span>
            <span className="text-white font-medium">
              {formatHours(timeData.estimated_hours)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">实际时间</span>
            <span className="text-white font-medium">
              {formatHours(timeData.actual_hours)}
            </span>
          </div>
          {timeData.estimated_hours > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">完成效率</span>
                <span className={`font-medium flex items-center gap-1 ${getEfficiencyColor(timeData.efficiency)}`}>
                  {getEfficiencyIcon(timeData.efficiency)}
                  {timeData.efficiency}%
                </span>
              </div>
              <Progress
                value={Math.min(timeData.efficiency, 150)}
                className="h-2 bg-gray-700"
              />
            </div>
          )}
        </div>

        {/* 时间分布 */}
        <div className="pt-3 border-t border-[#475569] space-y-2">
          <h4 className="text-sm font-medium text-gray-300 mb-2">时间分布</h4>

          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-gray-400">
              <Clock className="h-3 w-3" />
              <span>今日</span>
            </div>
            <span className="text-white font-medium">
              {formatHours(timeData.today_hours)}
            </span>
          </div>

          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-gray-400">
              <Calendar className="h-3 w-3" />
              <span>本周</span>
            </div>
            <span className="text-white font-medium">
              {formatHours(timeData.week_hours)}
            </span>
          </div>

          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-gray-400">
              <Target className="h-3 w-3" />
              <span>本月</span>
            </div>
            <span className="text-white font-medium">
              {formatHours(timeData.month_hours)}
            </span>
          </div>
        </div>

        {/* 效率提示 */}
        {timeData.efficiency > 0 && (
          <div className="pt-3 border-t border-[#475569]">
            <p className="text-xs text-gray-500">
              {timeData.efficiency > 110
                ? "⚡ 效率很高，可能是低估了工作量"
                : timeData.efficiency < 75
                ? "⚠️ 效率较低，考虑优化工作方法"
                : "✅ 时间估算较为准确"}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}