"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Clock, Calendar, Trash2} from "lucide-react";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { supabase } from "@/lib/supabase/client";
import { toast } from "sonner";

interface TimeEntry {
  id: string;
  task_id: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  description: string | null;
  created_at: string;
  task?: {
    name: string;
    project?: {
      name: string;
    };
  };
}

interface TimeEntriesListProps {
  taskId?: string;
  limit?: number;
}

export function TimeEntriesList({ taskId, limit = 10 }: TimeEntriesListProps) {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalMinutes, setTotalMinutes] = useState(0);

  useEffect(() => {
    fetchTimeEntries();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  const fetchTimeEntries = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("time_entries")
        .select(`
          *,
          task:tasks(
            name,
            project:projects(name)
          )
        `)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (taskId) {
        query = query.eq("task_id", taskId);
      }

      const { data, error } = await query;

      if (error) throw error;

      setEntries((data || []) as any);

      // 计算总时间
      const total = (data || []).reduce((sum: number, entry: any) => sum + entry.duration_minutes, 0);
      setTotalMinutes(total);
    } catch (error) {
      console.error("Error fetching time entries:", error);
      toast.error("加载时间记录失败");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from("time_entries")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast.success("时间记录已删除");
      fetchTimeEntries();
    } catch (error) {
      console.error("Error deleting time entry:", error);
      toast.error("删除失败");
    }
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}小时${mins > 0 ? ` ${mins}分钟` : ""}`;
    }
    return `${mins}分钟`;
  };

  const formatTotalTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  if (loading) {
    return (
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1e293b] border-[#475569]">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-white flex items-center gap-2">
          <Clock className="h-5 w-5" />
          时间记录
        </CardTitle>
        <Badge variant="secondary" className="text-lg px-3 py-1">
          总计: {formatTotalTime(totalMinutes)}
        </Badge>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            暂无时间记录
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-[#475569]">
                <TableHead className="text-gray-300">任务</TableHead>
                <TableHead className="text-gray-300">开始时间</TableHead>
                <TableHead className="text-gray-300">时长</TableHead>
                <TableHead className="text-gray-300">描述</TableHead>
                <TableHead className="text-gray-300 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry: any) => (
                <TableRow key={entry.id} className="border-[#475569]">
                  <TableCell>
                    <div>
                      <p className="text-white font-medium">
                        {entry.task?.name || "未知任务"}
                      </p>
                      {entry.task?.project && (
                        <p className="text-xs text-gray-400">
                          {entry.task.project.name}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-gray-300">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {format(new Date(entry.start_time), "MM-dd HH:mm", {
                        locale: zhCN,
                      })}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-[#0f172a]">
                      {formatDuration(entry.duration_minutes)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-gray-300">
                    <p className="max-w-xs truncate">
                      {entry.description || "-"}
                    </p>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(entry.id)}
                      className="text-red-400 hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}