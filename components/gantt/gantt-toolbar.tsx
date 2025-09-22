"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Badge } from "@/components/ui/badge";
import {
  Download,
  Filter,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  BarChart3,
} from "lucide-react";
import { ViewMode } from "gantt-task-react";
import { useState } from "react";
import { addDays, subDays } from "date-fns";

interface GanttToolbarProps {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  onDateRangeChange: (start: Date, end: Date) => void;
  onExport: () => void;
  onFullscreen: () => void;
  isFullscreen: boolean;
  projectId?: string | null;
  dateRange: { start: Date; end: Date };
  onFilterChange: (filters: FilterOptions) => void;
}

export interface FilterOptions {
  status?: string[];
  priority?: string[];
  assignee?: string[];
  dateRange?: { start: Date; end: Date };
}

export function GanttToolbar({
  view,
  onViewChange,
  onDateRangeChange,
  onExport,
  onFullscreen,
  isFullscreen,
  projectId,
  dateRange,
  onFilterChange,
}: GanttToolbarProps) {
  const [filters, setFilters] = useState<FilterOptions>({});

  const handleViewModeChange = (value: string) => {
    onViewChange(value as ViewMode);
  };

  const handlePrevious = () => {
    const days = view === ViewMode.Month ? 30 : 7;
    onDateRangeChange(
      subDays(dateRange.start, days),
      subDays(dateRange.end, days)
    );
  };

  const handleNext = () => {
    const days = view === ViewMode.Month ? 30 : 7;
    onDateRangeChange(
      addDays(dateRange.start, days),
      addDays(dateRange.end, days)
    );
  };

  const handleToday = () => {
    const today = new Date();
    onDateRangeChange(subDays(today, 30), addDays(today, 60));
  };

  const handleFilterApply = () => {
    onFilterChange(filters);
  };

  return (
    <div className="flex items-center justify-between p-4 bg-[#1e293b] border-b border-[#475569]">
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-semibold text-white flex items-center gap-2">
          <BarChart3 className="h-6 w-6" />
          甘特图
        </h1>

        {projectId && <Badge variant="secondary">项目视图</Badge>}
      </div>

      <div className="flex items-center gap-3">
        {/* 过滤器 */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              <Filter className="h-4 w-4 mr-2" />
              过滤器
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 bg-[#1e293b] border-[#475569]">
            <div className="space-y-4">
              <div>
                <label className="text-sm text-gray-400">任务状态</label>
                <Select
                  onValueChange={(value) =>
                    setFilters({ ...filters, status: [value] })
                  }
                >
                  <SelectTrigger className="w-full bg-[#0f172a] border-[#475569]">
                    <SelectValue placeholder="选择状态" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="todo">待办</SelectItem>
                    <SelectItem value="in_progress">进行中</SelectItem>
                    <SelectItem value="done">已完成</SelectItem>
                    <SelectItem value="blocked">阻塞中</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm text-gray-400">优先级</label>
                <Select
                  onValueChange={(value) =>
                    setFilters({ ...filters, priority: [value] })
                  }
                >
                  <SelectTrigger className="w-full bg-[#0f172a] border-[#475569]">
                    <SelectValue placeholder="选择优先级" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1e293b] border-[#475569]">
                    <SelectItem value="urgent">紧急</SelectItem>
                    <SelectItem value="high">高</SelectItem>
                    <SelectItem value="medium">中</SelectItem>
                    <SelectItem value="low">低</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                onClick={handleFilterApply}
                className="w-full bg-[#3b82f6] hover:bg-[#2563eb]"
              >
                应用过滤
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* 视图切换 */}
        <Select value={view} onValueChange={handleViewModeChange}>
          <SelectTrigger className="w-[120px] bg-[#0f172a] border-[#475569]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e293b] border-[#475569]">
            <SelectItem value={ViewMode.Hour}>小时</SelectItem>
            <SelectItem value={ViewMode.QuarterDay}>6小时</SelectItem>
            <SelectItem value={ViewMode.HalfDay}>12小时</SelectItem>
            <SelectItem value={ViewMode.Day}>日</SelectItem>
            <SelectItem value={ViewMode.Week}>周</SelectItem>
            <SelectItem value={ViewMode.Month}>月</SelectItem>
            <SelectItem value={ViewMode.Year}>年</SelectItem>
          </SelectContent>
        </Select>

        {/* 日期导航 */}
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={handlePrevious}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" onClick={handleToday}>
            今天
          </Button>
          <Button size="icon" variant="ghost" onClick={handleNext}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* 导出按钮 */}
        <Button variant="outline" size="sm" onClick={onExport}>
          <Download className="h-4 w-4 mr-2" />
          导出
        </Button>

        {/* 全屏按钮 */}
        <Button size="icon" variant="ghost" onClick={onFullscreen}>
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </Button>
      </div>
    </div>
  );
}