"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Calendar,
  Target,
  BarChart3,
  Plus,
  ArrowRight,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import {
  format,
  startOfWeek,
  endOfWeek,
  differenceInDays,
  differenceInHours,
  isToday,
  isTomorrow,
  parseISO,
  subDays
} from "date-fns";
import { zhCN } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { TaskDetailDialog } from "@/components/task/task-detail-dialog";
import { TaskCard } from "@/components/dashboard/task-card";
import { toast } from "sonner";

// 仪表盘页面 - 重构版本
export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [projectGroups, setProjectGroups] = useState<any[]>([]);
  const [weekTasks, setWeekTasks] = useState<any[]>([]);
  const [overdueTasks, setOverdueTasks] = useState<any[]>([]);
  const [riskTasks, setRiskTasks] = useState<any[]>([]);
  const [upcomingTasks, setUpcomingTasks] = useState<any[]>([]);
  const [recentAdditions, setRecentAdditions] = useState<any[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // 任务详情对话框状态
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  // 获取本周的起止日期
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 }); // 周一开始
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 }); // 周日结束

  // ✅ 使用 useCallback 优化所有数据加载函数，避免闭包陷阱
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchProjectsWithProgress(),
        fetchCurrentWeekTasks(),
        fetchOverdueAndRiskTasks(),
        fetchRecentAdditions(),
      ]);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  }, []); // 依赖为空，因为内部的 fetch 函数都在外部定义

  useEffect(() => {
    // 获取当前用户
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
      }
    };

    getCurrentUser();
    fetchDashboardData();

    // 设置自动刷新
    const interval = setInterval(fetchDashboardData, 6 * 60 * 60 * 1000); // 6小时刷新一次
    return () => clearInterval(interval);
  }, [fetchDashboardData]); // ✅ 添加 fetchDashboardData 到依赖数组

  // ✅ 使用 useCallback 优化回调函数，避免子组件不必要的重渲染
  const handleTaskClick = useCallback((taskId: string, e?: React.MouseEvent) => {
    e?.stopPropagation(); // 阻止冒泡到项目卡片
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
  }, []);

  // 刷新仪表盘数据（供子组件调用）
  const refreshDashboard = useCallback(() => {
    fetchDashboardData();
  }, [fetchDashboardData]); // ✅ 修复：添加正确的依赖

  // 处理任务编辑，直接打开编辑对话框
  const handleTaskEdit = useCallback((taskId: string) => {
    setDetailTaskId(taskId);
    setIsDetailDialogOpen(true);
    // 通过URL参数标识为编辑模式
    const url = new URL(window.location.href);
    url.searchParams.set('editMode', 'true');
    window.history.pushState({}, '', url.toString());
  }, []);

  // ✅ 优化：使用并行查询替代深度嵌套查询
  const fetchProjectsWithProgress = async () => {
    try {
      // ✅ 使用 Promise.allSettled 进行错误隔离，避免单个查询失败导致全部数据丢失
      const results = await Promise.allSettled([
        supabase
          .from("project_groups")
          .select("id, name, description, display_order")
          .order("display_order"),
        supabase
          .from("projects")
          .select("id, name, status, progress_percentage, estimated_end_date, project_group_id"),
        supabase
          .from("tasks")
          .select("id, status, project_id")
      ]);

      // 提取成功的结果，记录失败的查询
      const groupsResult = results[0].status === 'fulfilled' ? results[0].value : null;
      const projectsResult = results[1].status === 'fulfilled' ? results[1].value : null;
      const tasksResult = results[2].status === 'fulfilled' ? results[2].value : null;

      // ✅ 记录错误并通知用户
      if (results[0].status === 'rejected') {
        console.error('获取项目组失败:', results[0].reason);
        toast.error('获取项目组失败，部分数据可能无法显示');
      }
      if (results[1].status === 'rejected') {
        console.error('获取项目列表失败:', results[1].reason);
        toast.error('获取项目列表失败，部分数据可能无法显示');
      }
      if (results[2].status === 'rejected') {
        console.error('获取任务列表失败:', results[2].reason);
        toast.error('获取任务列表失败，部分数据可能无法显示');
      }

      if (groupsResult?.data && projectsResult?.data && tasksResult?.data) {
        // 在客户端手动组装数据关系
        const tasksByProject = tasksResult.data.reduce((acc, task) => {
          if (!acc[task.project_id]) acc[task.project_id] = [];
          acc[task.project_id].push(task);
          return acc;
        }, {} as Record<string, any[]>);

        const projectsByGroup = projectsResult.data.reduce((acc, project) => {
          if (!acc[project.project_group_id]) acc[project.project_group_id] = [];
          acc[project.project_group_id].push(project);
          return acc;
        }, {} as Record<string, any[]>);

        // 计算每个项目的健康状态和实际进度
        const processedGroups = groupsResult.data.map(group => ({
          ...group,
          projects: (projectsByGroup[group.id] || []).map((project: any) => {
            const projectTasks = tasksByProject[project.id] || [];
            const totalTasks = projectTasks.length;
            const completedTasks = projectTasks.filter((t: any) => t.status === 'done').length;
            const blockedTasks = projectTasks.filter((t: any) => t.status === 'blocked').length;
            const planningTasks = projectTasks.filter((t: any) => t.status === 'planning').length;
            const pendingTasks = projectTasks.filter((t: any) => t.status === 'pending').length;

            // 动态计算实际进度百分比
            const actualTasks = totalTasks - planningTasks - pendingTasks;
            const calculatedProgress = actualTasks > 0
              ? Math.round((completedTasks / actualTasks) * 100)
              : 0;

            // 计算健康状态
            let healthStatus = 'good';
            if (blockedTasks > totalTasks * 0.3) {
              healthStatus = 'danger';
            } else if (blockedTasks > 0 || calculatedProgress < 50) {
              healthStatus = 'warning';
            }

            return {
              ...project,
              totalTasks,
              actualTasks,
              completedTasks,
              blockedTasks,
              healthStatus,
              progress_percentage: calculatedProgress
            };
          })
        }));

        setProjectGroups(processedGroups);
      }
    } catch (error) {
      console.error("Error fetching projects:", error);
    }
  };

  // 获取本周任务
  const fetchCurrentWeekTasks = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: tasks } = await supabase
        .from("tasks")
        .select(`
          id,
          name,
          status,
          priority,
          due_date,
          estimated_hours,
          project:projects (
            id,
            name,
            project_group:project_groups (
              name
            )
          )
        `)
        .in("status", ["todo", "in_progress"])
        .gte("due_date", today.toISOString())
        .lte("due_date", weekEnd.toISOString())
        .order("priority", { ascending: false })
        .order("due_date", { ascending: true });

      if (tasks) {
        // 再次过滤,确保没有超期任务
        const validTasks = tasks.filter(task => {
          if (!task.due_date) return false;
          const dueDate = parseISO(task.due_date);
          return dueDate >= today; // 只保留今天或未来的任务
        });

        const todayTasks = validTasks.filter(task =>
          task.due_date && isToday(parseISO(task.due_date))
        );
        const tomorrowTasks = validTasks.filter(task =>
          task.due_date && isTomorrow(parseISO(task.due_date))
        );
        const otherWeekTasks = validTasks.filter(task =>
          task.due_date &&
          !isToday(parseISO(task.due_date)) &&
          !isTomorrow(parseISO(task.due_date))
        );

        setWeekTasks([
          ...todayTasks.map(t => ({ ...t, category: 'today' })),
          ...tomorrowTasks.map(t => ({ ...t, category: 'tomorrow' })),
          ...otherWeekTasks.map(t => ({ ...t, category: 'this_week' }))
        ]);
      }
    } catch (error) {
      console.error("Error fetching week tasks:", error);
    }
  };

  // 获取最近3天新增的项目和任务
  const fetchRecentAdditions = async () => {
    try {
      const sevenDaysAgo = subDays(new Date(), 3);

      // 获取新增项目
      const { data: newProjects } = await supabase
        .from("projects")
        .select(`
          id,
          name,
          status,
          created_at,
          created_by,
          project_group:project_groups (
            id,
            name
          )
        `)
        .gte("created_at", sevenDaysAgo.toISOString())
        .order("created_at", { ascending: false });

      // 获取新增任务
      const { data: newTasks } = await supabase
        .from("tasks")
        .select(`
          id,
          name,
          status,
          priority,
          created_at,
          created_by,
          project:projects (
            id,
            name,
            project_group:project_groups (
              name
            )
          )
        `)
        .gte("created_at", sevenDaysAgo.toISOString())
        .order("created_at", { ascending: false });

      // 合并并按时间排序
      const allItems = [
        ...(newProjects || []).map(p => ({ ...p, type: 'project' })),
        ...(newTasks || []).map(t => ({ ...t, type: 'task' }))
      ].sort((a, b) => {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      // 限制最多显示10条
      setRecentAdditions(allItems.slice(0, 10));
    } catch (error) {
      console.error("Error fetching recent additions:", error);
    }
  };

  // 获取超期任务（只获取真正超期的）
  const fetchOverdueAndRiskTasks = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: allTasks } = await supabase
        .from("tasks")
        .select(`
          id,
          name,
          status,
          priority,
          due_date,
          estimated_hours,
          owner,
          project:projects (
            id,
            name,
            project_group:project_groups (
              name
            )
          )
        `)
        .not("status", "eq", "done")
        .not("due_date", "is", null)
        .order("due_date", { ascending: true });

      if (allTasks) {
        const overdue: any[] = [];

        allTasks.forEach(task => {
          if (task.due_date) {
            const dueDate = parseISO(task.due_date);
            const daysUntilDue = differenceInDays(dueDate, today);

            if (daysUntilDue < 0) {
              overdue.push({
                ...task,
                daysOverdue: Math.abs(daysUntilDue)
              });
            }
          }
        });

        overdue.sort((a, b) => b.daysOverdue - a.daysOverdue);

        setOverdueTasks(overdue);
        setRiskTasks([]);
        setUpcomingTasks([]);
      }
    } catch (error) {
      console.error("Error fetching overdue tasks:", error);
    }
  };

  // 获取相对时间显示
  const getRelativeTime = (createdAt: string) => {
    const date = parseISO(createdAt);
    const now = new Date();
    const hours = differenceInHours(now, date);

    if (hours < 1) return '刚刚';
    if (hours < 24) return `${hours}小时前`;
    if (hours < 48) return '昨天';
    return format(date, 'MM-dd');
  };

  // 处理导航到项目或任务
  const handleNavigateToItem = (item: any) => {
    if (item.type === 'project') {
      router.push(`/kanban?projectId=${item.id}`);
    } else {
      handleTaskClick(item.id);
    }
  };

  // 健康状态图标
  const getHealthIcon = (status: string) => {
    switch (status) {
      case 'good':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'warning':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'danger':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white">仪表盘</h2>
          <p className="text-gray-400 mt-1">
            {format(new Date(), "yyyy年MM月dd日 EEEE", { locale: zhCN })}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Clock className="h-4 w-4" />
          <span>自动刷新：6小时</span>
        </div>
      </div>

      {/* 统计摘要 - 移到顶部 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">活跃项目</p>
                <p className="text-2xl font-bold text-white">
                  {projectGroups.reduce((acc, g) => acc + g.projects.length, 0)}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-blue-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">本周任务</p>
                <p className="text-2xl font-bold text-white">{weekTasks.length}</p>
              </div>
              <Calendar className="h-8 w-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">超期任务</p>
                <p className="text-2xl font-bold text-red-500">{overdueTasks.length}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1e293b] border-[#475569]">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">今日待办</p>
                <p className="text-2xl font-bold text-yellow-500">
                  {weekTasks.filter(t => t.category === 'today').length}
                </p>
              </div>
              <Target className="h-8 w-8 text-yellow-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 超期警告 - 放在统计后面，只显示真正超期的 */}
      {overdueTasks.length > 0 && (
        <Card className="bg-[#1e293b] border-red-500/30">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                <span className="text-red-500">超期警告</span>
              </div>
              <Badge variant="destructive" className="font-normal">
                {overdueTasks.length} 项超期
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {overdueTasks.slice(0, 6).map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onTaskClick={handleTaskClick}
                  onTaskUpdate={refreshDashboard}
                  onTaskEdit={handleTaskEdit}
                />
              ))}
            </div>
            {overdueTasks.length > 6 && (
              <p className="text-sm text-gray-400 text-center mt-4">
                还有 {overdueTasks.length - 6} 项超期任务未显示
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* 模块1：本周任务清单 - 移到前面，因为使用频率更高 */}
      <div className="w-full">
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                本周任务
              </div>
              <Badge variant="secondary" className="font-normal">
                {weekTasks.length} 项
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : weekTasks.length > 0 ? (
              <div className="space-y-6">
                {/* 今日任务 */}
                {weekTasks.filter(t => t.category === 'today').length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-yellow-500 flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      今日待办
                      <Badge className="bg-yellow-500/20 text-yellow-500 border-0 text-xs">
                        {weekTasks.filter(t => t.category === 'today').length}
                      </Badge>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {weekTasks
                        .filter(t => t.category === 'today')
                        .map((task) => (
                          <TaskCard key={task.id} task={task} onTaskClick={handleTaskClick} onTaskUpdate={refreshDashboard} onTaskEdit={handleTaskEdit} />
                        ))}
                    </div>
                  </div>
                )}

                {/* 明日任务 */}
                {weekTasks.filter(t => t.category === 'tomorrow').length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-blue-500 flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      明日任务
                      <Badge className="bg-blue-500/20 text-blue-500 border-0 text-xs">
                        {weekTasks.filter(t => t.category === 'tomorrow').length}
                      </Badge>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {weekTasks
                        .filter(t => t.category === 'tomorrow')
                        .map((task) => (
                          <TaskCard key={task.id} task={task} onTaskClick={handleTaskClick} onTaskUpdate={refreshDashboard} onTaskEdit={handleTaskEdit} />
                        ))}
                    </div>
                  </div>
                )}

                {/* 本周其他 */}
                {weekTasks.filter(t => t.category === 'this_week').length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-gray-400 flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      本周其他
                      <Badge className="bg-gray-500/20 text-gray-400 border-0 text-xs">
                        {weekTasks.filter(t => t.category === 'this_week').length}
                      </Badge>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {weekTasks
                        .filter(t => t.category === 'this_week')
                        .map((task) => (
                          <TaskCard key={task.id} task={task} onTaskClick={handleTaskClick} onTaskUpdate={refreshDashboard} onTaskEdit={handleTaskEdit} />
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                <Calendar className="h-12 w-12 mb-4 opacity-50" />
                <p>本周暂无任务安排</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 近期新增模块 - 放在本周任务后面 */}
      <div className="w-full">
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                近期新增
                <span className="text-xs text-gray-400 font-normal">
                  过去3天
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="font-normal">
                  {recentAdditions.filter(item => item.type === 'project').length} 个项目
                </Badge>
                <Badge variant="secondary" className="font-normal">
                  {recentAdditions.filter(item => item.type === 'task').length} 个任务
                </Badge>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : recentAdditions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recentAdditions.map((item) => (
                  <div
                    key={`${item.type}-${item.id}`}
                    className="bg-[#0f172a] rounded-lg p-3 hover:bg-[#475569]/20 transition-colors cursor-pointer group"
                    onClick={() => handleNavigateToItem(item)}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        {item.type === 'project' ? (
                          <Badge className="bg-blue-500/20 text-blue-500 border-0 text-xs shrink-0">
                            项目
                          </Badge>
                        ) : (
                          <Badge className="bg-green-500/20 text-green-500 border-0 text-xs shrink-0">
                            任务
                          </Badge>
                        )}
                        <span className="text-white text-sm font-medium truncate">
                          {item.name}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0 shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNavigateToItem(item);
                        }}
                      >
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    </div>

                    <div className="text-xs text-gray-400 mb-2">
                      {item.type === 'project'
                        ? `项目组：${item.project_group?.name || '未分组'}`
                        : `项目：${item.project?.name || '未分配'} • ${item.project?.project_group?.name || '未分组'}`
                      }
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        {item.created_by && (
                          <span className={cn(
                            "text-xs",
                            item.created_by === currentUserId ? "text-blue-400" : "text-gray-500"
                          )}>
                            创建者：{item.created_by === currentUserId ? "我" : "其他"}
                          </span>
                        )}
                        {item.type === 'task' && item.priority && (
                          <Badge
                            variant="secondary"
                            className={cn(
                              "text-xs h-4 px-1",
                              item.priority === 'urgent' && "bg-red-500/20 text-red-500",
                              item.priority === 'high' && "bg-orange-500/20 text-orange-500",
                              item.priority === 'medium' && "bg-yellow-500/20 text-yellow-500",
                              item.priority === 'low' && "bg-green-500/20 text-green-500"
                            )}
                          >
                            {item.priority === 'urgent' && '紧急'}
                            {item.priority === 'high' && '高'}
                            {item.priority === 'medium' && '中'}
                            {item.priority === 'low' && '低'}
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-gray-500 shrink-0">
                        {getRelativeTime(item.created_at)}
                      </span>
                    </div>
                  </div>
                ))}

                {/* 查看更多提示 */}
                {recentAdditions.length >= 10 && (
                  <div className="text-center pt-2">
                    <p className="text-xs text-gray-500">
                      仅显示最近10条记录
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <Plus className="h-12 w-12 mb-4 opacity-50" />
                <p>过去3天暂无新增内容</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 模块2：项目进度总览 - 移到后面 */}
      <div className="w-full">
        <Card className="bg-[#1e293b] border-[#475569]">
          <CardHeader className="pb-4">
            <CardTitle className="text-white flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              项目进度总览
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#3b82f6]"></div>
              </div>
            ) : (
              <div className="space-y-4">
                {projectGroups.map((group) => (
                  <div key={group.id} className="space-y-2">
                    <h4 className="text-sm font-medium text-gray-300">{group.name}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {group.projects.length > 0 ? (
                        group.projects.map((project: any) => (
                          <div
                            key={project.id}
                            className="bg-[#0f172a] rounded-lg p-3 hover:bg-[#475569]/20 transition-colors cursor-pointer"
                            onClick={() => router.push(`/kanban?projectId=${project.id}`)}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex-1">
                                <h5 className="text-white text-sm font-medium truncate">
                                  {project.name}
                                </h5>
                                <p className="text-xs text-gray-400 mt-1">
                                  {project.completedTasks}/{project.actualTasks || project.totalTasks} 任务完成
                                </p>
                              </div>
                              {getHealthIcon(project.healthStatus)}
                            </div>
                            <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#1e293b]">
                              <div
                                className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-300"
                                style={{ width: `${project.progress_percentage || 0}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between mt-2">
                              <span className="text-xs text-gray-400">
                                进度 {project.progress_percentage || 0}%
                              </span>
                              {project.blockedTasks > 0 && (
                                <Badge variant="destructive" className="text-xs px-1 py-0">
                                  {project.blockedTasks} 阻塞
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-gray-400 text-sm col-span-full py-2">
                          暂无项目
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 任务详情对话框 */}
      {detailTaskId && (
        <TaskDetailDialog
          open={isDetailDialogOpen}
          onOpenChange={setIsDetailDialogOpen}
          taskId={detailTaskId}
          onUpdate={fetchDashboardData}
        />
      )}
    </div>
  );
}

