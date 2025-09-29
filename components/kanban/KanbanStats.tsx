"use client";

import { Card, CardContent } from "@/components/ui/card";
import { TaskStatus } from "@/types";

interface KanbanStatsProps {
  kanbanData: Record<TaskStatus, any[]>;
  columns: Array<{
    id: TaskStatus;
    title: string;
    color: string;
    icon: any;
  }>;
  loading: boolean;
  error: string | null;
}

export function KanbanStats({ kanbanData, columns, loading, error }: KanbanStatsProps) {
  const totalTasks = Object.values(kanbanData).flat().length;

  return (
    <Card className="bg-[#1e293b] border-[#475569]">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-400">
            总计: {totalTasks} 个任务
            {loading && ' (加载中...)'}
            {error && ' (加载失败)'}
          </div>
          <div className="flex gap-4 text-sm">
            {columns.map((column) => {
              const Icon = column.icon;
              return (
                <div key={column.id} className="flex items-center gap-1">
                  <Icon className="h-3 w-3 text-gray-400" />
                  <span className="text-gray-400">{column.title}:</span>
                  <span className="text-white">{kanbanData[column.id]?.length || 0}</span>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}