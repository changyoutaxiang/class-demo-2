"use client";
import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Gantt, Task as GanttTask, ViewMode } from "gantt-task-react";
import "gantt-task-react/dist/index.css";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format, startOfDay, endOfDay, addDays, subDays } from "date-fns";
import { zhCN } from "date-fns/locale";
import { useGanttData } from "@/hooks/use-gantt";
import { GanttToolbar, FilterOptions } from "@/components/gantt/gantt-toolbar";
import { GanttExporter, ExportOptions } from "@/components/gantt/gantt-export";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { BarChart3, ChevronRight, Route, Users, Calendar, TrendingUp } from "lucide-react";
import { ResourceView } from "@/components/gantt/resource-view";
import { BaselineView } from "@/components/gantt/baseline-view";
import { calculateCriticalPath, isTaskCritical } from "@/lib/gantt/critical-path";
import { generateGanttCalendarMarkers, isNonWorkingDay } from "@/lib/gantt/calendar-config";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// 内部组件
interface GanttContentProps {
  projectId: string | null;
}

function GanttContent({ projectId }: GanttContentProps) {
  const ganttRef = useRef<HTMLDivElement>(null);

  const [view, setView] = useState<ViewMode>(ViewMode.Day);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<GanttTask | null>(null);
  const [dateRange, setDateRange] = useState({
    start: subDays(new Date(), 30),
    end: addDays(new Date(), 60),
  });
  const [columnWidth, setColumnWidth] = useState(65);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: "excel",
    includeSubtasks: true,
    includeDependencies: true,
  });
  const [filteredTasks, setFilteredTasks] = useState<GanttTask[]>([]);
  const [activeTab, setActiveTab] = useState<string>("gantt");
  const [showCriticalPath, setShowCriticalPath] = useState(false);
  const [showWeekends, setShowWeekends] = useState(true);

  const { tasks, loading, error, updateTaskDates, deleteTask } = useGanttData(projectId);

  // 计算关键路径
  const criticalPathData = useMemo(() => {
    if (!tasks.length) return null;

    // 模拟子任务和依赖关系（实际项目中应从API获取）
    const subtasks: any[] = [];
    const dependencies: any[] = [];

    return calculateCriticalPath(tasks as any, subtasks, dependencies);
  }, [tasks]);

  // 生成日历标记
  const calendarMarkers = useMemo(() => {
    return generateGanttCalendarMarkers(dateRange.start, dateRange.end);
  }, [dateRange]);

  // 初始化过滤后的任务
  useEffect(() => {
    setFilteredTasks(tasks);
  }, [tasks]);

  const handleViewModeChange = (viewMode: ViewMode) => {
    setView(viewMode);
    // 根据视图模式调整列宽
    switch (viewMode) {
      case ViewMode.Year:
        setColumnWidth(350);
        break;
      case ViewMode.Month:
        setColumnWidth(300);
        break;
      case ViewMode.Week:
        setColumnWidth(250);
        break;
      case ViewMode.Day:
        setColumnWidth(65);
        break;
      case ViewMode.HalfDay:
        setColumnWidth(65);
        break;
      case ViewMode.QuarterDay:
        setColumnWidth(65);
        break;
      default:
        setColumnWidth(65);
    }
  };

  const handleDateRangeChange = (start: Date, end: Date) => {
    setDateRange({ start, end });
  };

  const handleFilterChange = (filters: FilterOptions) => {
    let filtered = [...tasks];

    if (filters.status && filters.status.length > 0) {
      filtered = filtered.filter((task) => {
        // 根据进度判断状态
        const status = task.progress === 100 ? "done" :
                       task.progress > 0 ? "in_progress" :
                       task.isDisabled ? "blocked" : "todo";
        return filters.status?.includes(status);
      });
    }

    if (filters.priority && filters.priority.length > 0) {
      filtered = filtered.filter((task) => {
        // 根据任务类型判断优先级
        const priority = task.type === "project" ? "urgent" : "medium";
        return filters.priority?.includes(priority);
      });
    }

    setFilteredTasks(filtered);
    toast.success("过滤器已应用");
  };

  const handleExport = () => {
    setExportDialogOpen(true);
  };

  const performExport = async () => {
    try {
      switch (exportOptions.format) {
        case "excel":
          await GanttExporter.exportToExcel(filteredTasks, exportOptions);
          toast.success("Excel文件已导出");
          break;
        case "pdf":
          if (ganttRef.current) {
            await GanttExporter.exportToPDF(ganttRef.current, filteredTasks);
            toast.success("PDF文件已导出");
          }
          break;
        case "image":
          if (ganttRef.current) {
            await GanttExporter.exportToImage(ganttRef.current);
            toast.success("图片已导出");
          }
          break;
      }
      setExportDialogOpen(false);
    } catch (error) {
      toast.error("导出失败，请重试");
    }
  };

  const handleTaskChange = useCallback(async (task: GanttTask) => {
    try {
      await updateTaskDates(task.id, task.start, task.end, task.progress);
      toast.success("任务时间已更新");
    } catch (error) {
      toast.error("更新失败，请重试");
    }
  }, [updateTaskDates]);

  const handleProgressChange = useCallback(async (task: GanttTask) => {
    try {
      await updateTaskDates(task.id, task.start, task.end, task.progress);
      toast.success("任务进度已更新");
    } catch (error) {
      toast.error("更新失败，请重试");
    }
  }, [updateTaskDates]);

  const handleTaskDelete = useCallback(async (task: GanttTask) => {
    try {
      await deleteTask(task.id);
      toast.success("任务已删除");
    } catch (error) {
      toast.error("删除失败，请重试");
    }
  }, [deleteTask]);

  const handleExpanderClick = useCallback((task: GanttTask) => {
    console.log("Task expanded:", task);
  }, []);

  const handleTaskClick = useCallback((task: GanttTask) => {
    setSelectedTask(task);
  }, []);

  const handleTaskDblClick = useCallback((task: GanttTask) => {
    toast.info(`双击了任务: ${task.name}`);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-60px)]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          <p className="text-gray-400">加载甘特图数据...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-60px)]">
        <Card className="w-[400px] bg-red-900/20 border-red-800">
          <CardHeader>
            <CardTitle className="text-red-400">加载失败</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-300">{error}</p>
            <Button
              className="mt-4"
              onClick={() => window.location.reload()}
              variant="outline"
            >
              重新加载
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div
      className={`${
        isFullscreen
          ? "fixed inset-0 z-50 bg-[#0f172a]"
          : "h-[calc(100vh-60px)]"
      } flex flex-col`}
    >
      {/* 工具栏 */}
      <GanttToolbar
        view={view}
        onViewChange={handleViewModeChange}
        onDateRangeChange={handleDateRangeChange}
        onExport={handleExport}
        onFullscreen={() => setIsFullscreen(!isFullscreen)}
        isFullscreen={isFullscreen}
        projectId={projectId}
        dateRange={dateRange}
        onFilterChange={handleFilterChange}
      />

      {/* 高级功能标签页 */}
      <div className="flex-1 p-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="gantt" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              甘特图
            </TabsTrigger>
            <TabsTrigger value="resources" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              资源分配
            </TabsTrigger>
            <TabsTrigger value="baseline" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              基线对比
            </TabsTrigger>
            <TabsTrigger value="critical" className="flex items-center gap-2">
              <Route className="h-4 w-4" />
              关键路径
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gantt" className="h-full mt-4">
            <Card className="h-full bg-[#1e293b] border-[#475569]">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-white">项目甘特图</CardTitle>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="show-critical"
                        checked={showCriticalPath}
                        onCheckedChange={(checked) => setShowCriticalPath(checked as boolean)}
                      />
                      <Label htmlFor="show-critical" className="text-gray-300 text-sm">
                        显示关键路径
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="show-weekends"
                        checked={showWeekends}
                        onCheckedChange={(checked) => setShowWeekends(checked as boolean)}
                      />
                      <Label htmlFor="show-weekends" className="text-gray-300 text-sm">
                        显示周末
                      </Label>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 h-[calc(100%-80px)]">
                {filteredTasks.length > 0 ? (
                  <div className="h-full overflow-hidden" ref={ganttRef}>
                    <div style={{ width: "100%", height: "100%" }}>
                      <Gantt
                        tasks={filteredTasks.map(task => ({
                          ...task,
                          styles: {
                            ...task.styles,
                            backgroundColor: showCriticalPath &&
                              criticalPathData?.criticalTasks.has(task.id)
                              ? "#ef4444" : task.styles?.backgroundColor,
                            progressColor: showCriticalPath &&
                              criticalPathData?.criticalTasks.has(task.id)
                              ? "#dc2626" : task.styles?.progressColor,
                          }
                        }))}
                        viewMode={view}
                        viewDate={dateRange.start}
                        onDateChange={handleTaskChange}
                        onProgressChange={handleProgressChange}
                        onDelete={handleTaskDelete}
                        onExpanderClick={handleExpanderClick}
                        onClick={handleTaskClick}
                        onDoubleClick={handleTaskDblClick}
                        listCellWidth="30%"
                        columnWidth={columnWidth}
                        ganttHeight={500}
                        rowHeight={50}
                        headerHeight={50}
                        barCornerRadius={3}
                        barFill={70}
                        barProgressColor="#10b981"
                        barProgressSelectedColor="#059669"
                        barBackgroundColor="#3b82f6"
                        barBackgroundSelectedColor="#2563eb"
                        projectProgressColor="#ef4444"
                        projectProgressSelectedColor="#dc2626"
                        projectBackgroundColor="#f59e0b"
                        projectBackgroundSelectedColor="#d97706"
                        milestoneBackgroundColor="#8b5cf6"
                        milestoneBackgroundSelectedColor="#7c3aed"
                        rtl={false}
                        locale="zh"
                        todayColor="rgba(252, 211, 77, 0.2)"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-400 mb-4">暂无任务数据</p>
                      <p className="text-sm text-gray-500">
                        请先在项目中创建任务并设置开始和结束时间
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="resources" className="h-full mt-4">
            <ResourceView tasks={tasks as any} subtasks={[]} />
          </TabsContent>

          <TabsContent value="baseline" className="h-full mt-4">
            <BaselineView
              projectId={projectId || 'default'}
              tasks={tasks as any}
              subtasks={[]}
            />
          </TabsContent>

          <TabsContent value="critical" className="h-full mt-4">
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Route className="h-5 w-5 text-red-600" />
                  关键路径分析
                </CardTitle>
              </CardHeader>
              <CardContent>
                {criticalPathData ? (
                  <div className="space-y-6">
                    {/* 关键路径概览 */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-medium">项目总工期</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-bold">
                            {criticalPathData.projectDuration}小时
                          </div>
                          <p className="text-xs text-muted-foreground">
                            约{Math.ceil(criticalPathData.projectDuration / 8)}个工作日
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-medium">关键任务数</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-bold text-red-600">
                            {criticalPathData.criticalTasks.size}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            占总任务的{((criticalPathData.criticalTasks.size / tasks.length) * 100).toFixed(1)}%
                          </p>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-medium">关键路径长度</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-bold">
                            {criticalPathData.criticalPath.length}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            个关键节点
                          </p>
                        </CardContent>
                      </Card>
                    </div>

                    {/* 关键路径详情 */}
                    <Card>
                      <CardHeader>
                        <CardTitle>关键路径详情</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {criticalPathData.criticalPath.length > 0 ? (
                          <div className="space-y-2">
                            {criticalPathData.criticalPath.map((taskId, index) => {
                              const task = tasks.find(t => t.id === taskId);
                              const node = criticalPathData.nodes.get(taskId);
                              return (
                                <div key={taskId} className="flex items-center p-3 bg-red-50 border border-red-200 rounded-lg">
                                  <div className="flex items-center gap-3 flex-1">
                                    <Badge variant="destructive" className="text-xs">
                                      {index + 1}
                                    </Badge>
                                    <div>
                                      <div className="font-medium">{task?.name || node?.name}</div>
                                      <div className="text-sm text-muted-foreground">
                                        工期: {node?.duration}小时 | 浮动时间: {node?.totalFloat}小时
                                      </div>
                                    </div>
                                  </div>
                                  {index < criticalPathData.criticalPath.length - 1 && (
                                    <ChevronRight className="h-4 w-4 text-red-600" />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-center text-muted-foreground py-8">
                            暂无关键路径数据
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Route className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">无法计算关键路径</h3>
                    <p className="text-muted-foreground">
                      请确保任务有正确的开始和结束时间设置
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* 任务详情面板 */}
      {selectedTask && (
        <div className="absolute right-4 top-20 w-80 bg-[#1e293b] border border-[#475569] rounded-lg shadow-xl p-4 z-10">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-white">任务详情</h3>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setSelectedTask(null)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-sm text-gray-400">任务名称</p>
              <p className="text-white">{selectedTask.name}</p>
            </div>
            <div>
              <p className="text-sm text-gray-400">开始时间</p>
              <p className="text-white">
                {format(selectedTask.start, "yyyy-MM-dd HH:mm", {
                  locale: zhCN,
                })}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-400">结束时间</p>
              <p className="text-white">
                {format(selectedTask.end, "yyyy-MM-dd HH:mm", {
                  locale: zhCN,
                })}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-400">进度</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-gray-700 rounded-full h-2">
                  <div
                    className="bg-green-500 h-2 rounded-full"
                    style={{ width: `${selectedTask.progress}%` }}
                  />
                </div>
                <span className="text-white text-sm">
                  {selectedTask.progress}%
                </span>
              </div>
            </div>
            {selectedTask.dependencies && selectedTask.dependencies.length > 0 && (
              <div>
                <p className="text-sm text-gray-400">依赖任务</p>
                <p className="text-white">
                  {selectedTask.dependencies.join(", ")}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 导出对话框 */}
      <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
        <DialogContent className="bg-[#1e293b] border-[#475569]">
          <DialogHeader>
            <DialogTitle className="text-white">导出甘特图</DialogTitle>
            <DialogDescription className="text-gray-400">
              选择导出格式和选项
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-gray-300">导出格式</Label>
              <RadioGroup
                value={exportOptions.format}
                onValueChange={(value) =>
                  setExportOptions({ ...exportOptions, format: value as any })
                }
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="excel" id="excel" />
                  <Label htmlFor="excel" className="text-gray-300 font-normal">
                    Excel (.xlsx)
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="pdf" id="pdf" />
                  <Label htmlFor="pdf" className="text-gray-300 font-normal">
                    PDF 文档
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="image" id="image" />
                  <Label htmlFor="image" className="text-gray-300 font-normal">
                    PNG 图片
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label className="text-gray-300">导出选项</Label>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="subtasks"
                    checked={exportOptions.includeSubtasks}
                    onCheckedChange={(checked) =>
                      setExportOptions({
                        ...exportOptions,
                        includeSubtasks: checked as boolean,
                      })
                    }
                  />
                  <Label htmlFor="subtasks" className="text-gray-300 font-normal">
                    包含子任务
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="dependencies"
                    checked={exportOptions.includeDependencies}
                    onCheckedChange={(checked) =>
                      setExportOptions({
                        ...exportOptions,
                        includeDependencies: checked as boolean,
                      })
                    }
                  />
                  <Label htmlFor="dependencies" className="text-gray-300 font-normal">
                    包含依赖关系
                  </Label>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setExportDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={performExport} className="bg-[#3b82f6] hover:bg-[#2563eb]">
              导出
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// 使用useSearchParams的包装组件
function GanttPageWrapper() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");

  return <GanttContent projectId={projectId} />;
}

// 主页面组件
export default function GanttPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-[calc(100vh-60px)]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          <p className="text-gray-400">加载甘特图...</p>
        </div>
      </div>
    }>
      <GanttPageWrapper />
    </Suspense>
  );
}